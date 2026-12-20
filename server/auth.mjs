import { validLook } from "../src/look.ts";
import { PGlite } from "@electric-sql/pglite";
import { argon2, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { trusted } from "./origin.mjs";
import { schema, sessionSQL, audit, team, prune } from "./team.mjs";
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
export async function openAuth(folder, cookieName = "bather") {
  const pattern = new RegExp(
    "(?:^|; *)" + cookieName + "=([a-f0-9]{64})(?:;|$)",
  );
  const sessionKey = (cookie) => hash(cookie?.match(pattern)?.[1] || "");
  const db = new PGlite(folder);
  await db.exec(`CREATE TABLE IF NOT EXISTS members(
 email text PRIMARY KEY, name text NOT NULL, tone text DEFAULT '#36d9ba', admin boolean NOT NULL DEFAULT false,
 salt text NOT NULL, digest text NOT NULL);
 ALTER TABLE members ADD COLUMN IF NOT EXISTS look text NOT NULL DEFAULT '000000';
 ALTER TABLE members ADD COLUMN IF NOT EXISTS chatid uuid UNIQUE DEFAULT gen_random_uuid();
 CREATE TABLE IF NOT EXISTS messages(id serial PRIMARY KEY, channel text NOT NULL, author uuid NOT NULL, name text NOT NULL, body text NOT NULL, sent timestamptz DEFAULT now());
 CREATE INDEX IF NOT EXISTS message_history ON messages(channel,id);
 ALTER TABLE messages ADD COLUMN IF NOT EXISTS extra jsonb;
 ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachment text;
 CREATE TABLE IF NOT EXISTS invites(email text PRIMARY KEY, code text UNIQUE NOT NULL, expires timestamptz NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(key text PRIMARY KEY, email text REFERENCES members(email), expires timestamptz NOT NULL);`);
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  let bootstrap = (await one("SELECT email FROM members LIMIT 1"))
    ? null
    : token();
  await db.exec(schema);
  await prune(db);
  const attempts = new Map();
  const services = {};
  const maintenance = setInterval(() => {
    attempts.clear();
  }, 60000);
  const cleanup = setInterval(
    () => prune(db).catch(() => console.error("Falha na retenção")),
    3600000,
  );
  maintenance.unref();
  cleanup.unref();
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
      const key = sessionKey(req.headers.cookie);
      const secure =
        req.socket.encrypted || req.publicOrigin?.protocol === "https:";
      if (req.method === "GET" && url === "/api/me") {
        const user = await one(sessionSQL, [key]);
        if (user) user.localAdmin = !!req.localAdmin && !secure && user.admin;
        return send({ user, setup: !!bootstrap });
      }
      if (!post) fail("Rota inválida", 404);
      let raw = "";
      req.setEncoding("utf8");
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
      if (!data || typeof data !== "object" || Array.isArray(data))
        fail("Formato inválido");
      const user = await one(sessionSQL, [key]);
      const str = (k) => (typeof data?.[k] === "string" ? data[k] : "");
      const email = str("email").trim().toLowerCase(),
        name = str("name").trim(),
        password = str("password"),
        code = str("code").trim(),
        tone = str("tone");
      const validEmail =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
      if (
        [
          "/api/login",
          "/api/register",
          "/api/recover",
          "/api/password",
        ].includes(url)
      ) {
        const ip = req.socket.remoteAddress;
        attempts.set(ip, (attempts.get(ip) || 0) + 1);
        if (attempts.get(ip) > 20)
          fail("Aguarde um minuto e tente novamente.", 429);
        if (password.length < 12 || password.length > 128)
          fail("Use de 12 a 128 caracteres na senha.");
      }
      if (url === "/api/password" || url === "/api/recover") {
        const change = url === "/api/password";
        const target = change ? user?.email : email;
        if (!target) fail("Conta indisponível.", 401);
        const m = await one(
          "SELECT salt,digest FROM members WHERE email=$1 AND enabled",
          [target],
        );
        if (
          change &&
          (!m ||
            !timingSafeEqual(
              await derive(str("current"), m.salt),
              Buffer.from(m.digest, "hex"),
            ))
        )
          fail("Senha atual inválida.", 401);
        const salt = token(),
          digest = (await derive(password, salt)).toString("hex");
        await db.transaction(async (tx) => {
          if (change) {
            if (!(await tx.query(sessionSQL, [key])).rows.length)
              fail("Entre novamente.", 401);
          } else if (
            !(
              await tx.query(
                "DELETE FROM resets WHERE email=$1 AND code=$2 AND expires>now() RETURNING email",
                [target, hash(code)],
              )
            ).rows.length
          )
            fail("Código inválido ou expirado.");
          await tx.query(
            "UPDATE members SET salt=$2,digest=$3 WHERE email=$1 AND enabled",
            [target, salt, digest],
          );
          await tx.query("DELETE FROM sessions WHERE email=$1", [target]);
          await tx.query("DELETE FROM resets WHERE email=$1", [target]);
          await audit(
            tx,
            target,
            change ? "Senha alterada" : "Senha recuperada",
          );
        });
        services.office?.revoke(target);
        return send({ ok: true });
      }
      if (url === "/api/login" || url === "/api/register") {
        if (!validEmail) fail("Informe um e-mail válido.");
        let verified;
        if (url === "/api/register") {
          if (!name || name.length > 16) fail("Nome inválido.");
          const admin = !!bootstrap && bootstrap === code;
          const salt = token(),
            digest = (await derive(password, salt)).toString("hex");
          await db.transaction(async (tx) => {
            let invitation;
            if (admin) {
              if (
                bootstrap !== code ||
                (await tx.query("SELECT email FROM members LIMIT 1")).rows
                  .length
              )
                fail("Código já utilizado.");
            } else {
              invitation = (
                await tx.query(
                  "DELETE FROM invites WHERE email=$1 AND code=$2 AND expires>now() RETURNING guest,department",
                  [email, hash(code)],
                )
              ).rows[0];
              if (!invitation)
                fail("Convite inválido, expirado ou de outro e-mail.");
            }
            await tx.query(
              "INSERT INTO members(email,name,salt,digest,admin,department,position_name,general) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
              [
                email,
                name,
                salt,
                digest,
                admin,
                invitation?.department ?? "Geral",
                invitation?.guest ? "Visitante" : "Colaborador",
                !invitation?.guest,
              ],
            );
            await audit(tx, email, "Cadastro");
          });
          verified = digest;
          if (admin) {
            bootstrap = null;
            void services.backups?.automatic();
          }
        } else {
          const member = await one(
            "SELECT salt,digest FROM members WHERE email=$1 AND enabled",
            [email],
          );
          const result = await derive(password, member?.salt || token());
          if (
            !member ||
            !timingSafeEqual(result, Buffer.from(member.digest, "hex"))
          ) {
            await audit(db, email, "Falha de login");
            fail("E-mail ou senha incorretos.", 401);
          }
          verified = member.digest;
        }
        const session = token();
        await db.query("DELETE FROM sessions WHERE expires<=now() OR key=$1", [
          key,
        ]);
        await db.transaction(async (tx) => {
          if (
            !(
              await tx.query(
                "UPDATE members SET last_login=now() WHERE email=$1 AND enabled AND digest=$2 RETURNING email",
                [email, verified],
              )
            ).rows.length
          )
            fail("Entre novamente.", 401);
          await tx.query(
            "INSERT INTO sessions(key,email,expires) VALUES($1,$2,now()+interval '8 hours')",
            [hash(session), email],
          );
          await audit(tx, email, "Login");
        });
        res.setHeader(
          "Set-Cookie",
          cookieName +
            "=" +
            session +
            "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=28800" +
            (secure ? "; Secure" : ""),
        );
        return send({ ok: true });
      }
      if (!user) fail("Entre novamente.", 401);
      if (url === "/api/team")
        return send(
          await team({
            db,
            key,
            data,
            email,
            fail,
            token,
            hash,
            office: services.office,
          }),
        );
      if (url === "/api/backup") {
        if (!user.admin || secure || !services.backups)
          fail("Use a conta administrativa no servidor local.", 403);
        let result;
        try {
          result = await services.backups.run(data);
        } catch {
          fail(
            "Falha no backup. Verifique o arquivo, a chave e o espaço livre.",
            500,
          );
        }
        if (data.op !== "list")
          await audit(
            db,
            user.email,
            "Backup · " + data.op,
            data.file || "manual",
          );
        return send(result);
      }
      if (url === "/api/sessions") {
        if (str("sid")) {
          await db.query(
            "DELETE FROM sessions WHERE email=$1 AND sid::text=$2 AND key<>$3",
            [user.email, str("sid"), key],
          );
          await audit(db, user.email, "Sessão revogada");
        }
        return send({
          sessions: (
            await db.query(
              "SELECT sid,started,expires,key=$2 AS active FROM sessions WHERE email=$1 AND expires>now() ORDER BY started DESC",
              [user.email, key],
            )
          ).rows,
        });
      }
      if (url === "/api/logout" || url === "/api/logout-all") {
        await db.query(
          url === "/api/logout"
            ? "DELETE FROM sessions WHERE key=$1"
            : "DELETE FROM sessions WHERE email=$1",
          [url === "/api/logout" ? key : user.email],
        );
        res.setHeader(
          "Set-Cookie",
          cookieName +
            "=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0" +
            (secure ? "; Secure" : ""),
        );
      } else if (url === "/api/invite") {
        if (!user.admin) fail("Somente administradores podem convidar.", 403);
        if (!validEmail) fail("E-mail inválido.");
        if (await one("SELECT email FROM members WHERE email=$1", [email]))
          fail("Conta já cadastrada.");
        const invite = token();
        const department = str("department").trim() || "Geral";
        if (department.length > 40) fail("Departamento inválido.");
        await db.query(
          "INSERT INTO invites(email,code,expires,department,guest) VALUES($1,$2,now()+interval '24 hours',$3,$4) ON CONFLICT(email) DO UPDATE SET code=excluded.code,expires=excluded.expires,department=excluded.department,guest=excluded.guest",
          [email, hash(invite), department, data.guest === "on"],
        );
        await audit(db, user.email, "Convite", email);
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
  const session = (cookie) => one(sessionSQL, [sessionKey(cookie)]);
  const directory = async () =>
    (
      await db.query(
        "SELECT email,chatid,name,tone,look FROM members WHERE enabled ORDER BY name",
      )
    ).rows;
  return {
    db,
    handle,
    session,
    directory,
    bootstrap,
    services,
    close: async () => {
      clearInterval(maintenance);
      clearInterval(cleanup);
      await services.backups?.close();
      await db.close();
    },
  };
}
