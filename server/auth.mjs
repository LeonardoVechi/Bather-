import { validLook } from "../src/look.ts";
import { PGlite } from "@electric-sql/pglite";
import { argon2, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { trusted } from "./origin.mjs";
const token = () => randomBytes(32).toString("hex");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const derive = (message, salt) =>
  promisify(argon2)("argon2id", {
    message,
    nonce: Buffer.from(salt, "hex"),
    memory: 19456,
    passes: 2,
    parallelism: 1,
    tagLength: 32,
  });
const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
export async function openAuth(folder) {
  const db = new PGlite(folder);
  await db.exec(`CREATE TABLE IF NOT EXISTS members(
 email text PRIMARY KEY, name text NOT NULL, tone text DEFAULT '#36d9ba', admin boolean NOT NULL DEFAULT false,
 salt text NOT NULL, digest text NOT NULL);
 ALTER TABLE members ADD COLUMN IF NOT EXISTS look text NOT NULL DEFAULT '000000';
 ALTER TABLE members ADD COLUMN IF NOT EXISTS chatid uuid UNIQUE DEFAULT gen_random_uuid();
 CREATE TABLE IF NOT EXISTS messages(id serial PRIMARY KEY, channel text NOT NULL, author uuid NOT NULL, name text NOT NULL, body text NOT NULL, sent timestamptz DEFAULT now());
 CREATE INDEX IF NOT EXISTS message_history ON messages(channel,id);
 CREATE TABLE IF NOT EXISTS invites(email text PRIMARY KEY, code text UNIQUE NOT NULL, expires timestamptz NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(key text PRIMARY KEY, email text REFERENCES members(email), expires timestamptz NOT NULL);`);
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  let bootstrap = (await one("SELECT email FROM members LIMIT 1"))
    ? null
    : token();
  let tries = 0,
    reset = 0;
  async function handle(req, res) {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    const send = (data) => res.end(JSON.stringify(data));
    try {
      const url = req.url.split("?")[0],
        post = req.method === "POST";
      if (!trusted(req, post)) fail("Origem inválida", 403);
      if (post && req.headers["content-type"] !== "application/json")
        fail("Requisição inválida", 403);
      const key = hash(
        req.headers.cookie?.match(
          /(?:^|; *)bather=([a-f0-9]{64})(?:;|$)/,
        )?.[1] || "",
      );
      const user = await one(
        "SELECT m.email,name,tone,look,admin FROM members m JOIN sessions s USING(email) WHERE s.key=$1 AND expires>now()",
        [key],
      );
      if (req.method === "GET" && url === "/api/me")
        return send({ user, setup: !!bootstrap });
      if (!post) fail("Rota inválida", 404);
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) fail("Dados muito grandes");
      }
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        fail("Formato inválido");
      }
      const str = (k) => (typeof data?.[k] === "string" ? data[k] : "");
      const email = str("email").trim().toLowerCase(),
        name = str("name").trim(),
        password = str("password"),
        code = str("code").trim(),
        tone = str("tone");
      const validEmail =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
      if (url === "/api/login" || url === "/api/register") {
        if (Date.now() > reset) {
          tries = 0;
          reset = Date.now() + 60000;
        }
        if (++tries > 20) fail("Aguarde um minuto e tente novamente.", 429);
        if (!validEmail) fail("Informe um e-mail válido.");
        if (password.length < 12 || password.length > 128)
          fail("Use de 12 a 128 caracteres na senha.");
        if (url === "/api/register") {
          if (!name || name.length > 16) fail("Nome inválido.");
          const admin = !!bootstrap && bootstrap === code;
          const salt = token(),
            digest = (await derive(password, salt)).toString("hex");
          await db.transaction(async (tx) => {
            if (admin) {
              if (
                bootstrap !== code ||
                (await tx.query("SELECT email FROM members LIMIT 1")).rows
                  .length
              )
                fail("Código já utilizado.");
            } else if (
              !(
                await tx.query(
                  "DELETE FROM invites WHERE email=$1 AND code=$2 AND expires>now() RETURNING email",
                  [email, hash(code)],
                )
              ).rows.length
            )
              fail("Convite inválido, expirado ou de outro e-mail.");
            await tx.query(
              "INSERT INTO members(email,name,salt,digest,admin) VALUES($1,$2,$3,$4,$5)",
              [email, name, salt, digest, admin],
            );
          });
          if (admin) bootstrap = null;
        } else {
          const member = await one(
            "SELECT salt,digest FROM members WHERE email=$1",
            [email],
          );
          const result = await derive(password, member?.salt || token());
          if (
            !member ||
            !timingSafeEqual(result, Buffer.from(member.digest, "hex"))
          )
            fail("E-mail ou senha incorretos.", 401);
        }
        const session = token();
        await db.query("DELETE FROM sessions WHERE expires<=now() OR key=$1", [
          key,
        ]);
        await db.query(
          "INSERT INTO sessions VALUES($1,$2,now()+interval '8 hours')",
          [hash(session), email],
        );
        res.setHeader(
          "Set-Cookie",
          "bather=" +
            session +
            "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=28800" +
            (req.socket.encrypted ? "; Secure" : ""),
        );
        return send({ ok: true });
      }
      if (!user) fail("Entre novamente.", 401);
      if (url === "/api/logout" || url === "/api/logout-all") {
        await db.query(
          url === "/api/logout"
            ? "DELETE FROM sessions WHERE key=$1"
            : "DELETE FROM sessions WHERE email=$1",
          [url === "/api/logout" ? key : user.email],
        );
        res.setHeader(
          "Set-Cookie",
          "bather=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0" +
            (req.socket.encrypted ? "; Secure" : ""),
        );
      } else if (url === "/api/invite") {
        if (!user.admin) fail("Somente administradores podem convidar.", 403);
        if (!validEmail) fail("E-mail inválido.");
        if (await one("SELECT email FROM members WHERE email=$1", [email]))
          fail("Conta já cadastrada.");
        const invite = token();
        await db.query(
          "INSERT INTO invites VALUES($1,$2,now()+interval '24 hours') ON CONFLICT(email) DO UPDATE SET code=excluded.code,expires=excluded.expires",
          [email, hash(invite)],
        );
        return send({ code: invite });
      } else if (url === "/api/profile") {
        const look = data.look === undefined ? user.look : data.look;
        if (
          !validLook(look) ||
          !name ||
          name.length > 16 ||
          !/^#[0-9a-f]{6}$/i.test(tone)
        )
          fail("Verifique o nome e a cor.");
        await db.query(
          "UPDATE members SET name=$1,tone=$2,look=$4 WHERE email=$3",
          [name, tone, user.email, look],
        );
      } else fail("Rota inválida", 404);
      send({ ok: true });
    } catch (error) {
      res.statusCode = error.status || 500;
      send({
        error: error.status ? error.message : "Falha ao salvar os dados.",
      });
    }
  }
  const session = (cookie) =>
    one(
      "SELECT m.email,chatid,name,tone,look,admin FROM members m JOIN sessions s USING(email) WHERE s.key=$1 AND expires>now()",
      [hash(cookie?.match(/(?:^|; *)bather=([a-f0-9]{64})(?:;|$)/)?.[1] || "")],
    );
  const directory = async () =>
    (
      await db.query(
        "SELECT email,chatid,name,tone,look FROM members ORDER BY name",
      )
    ).rows;
  return { db, handle, session, directory, bootstrap, close: () => db.close() };
}
