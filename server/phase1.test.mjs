import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { openAuth } from "./auth.mjs";
import { loadLayout } from "./layout.mjs";
import { original } from "../src/layout.ts";
import { openBackups, restoreIntoEmpty } from "./backups.mjs";
import { createChat } from "./chat.mjs";

test("equipe, revogação, recuperação, retenção e cópias isoladas", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "bather-phase1-"));
  const auth = await openAuth();
  const { db } = auth;
  const server = createServer(auth.handle);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(async () => {
    server.close();
    await auth.close();
    await rm(root, { recursive: true, force: true });
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const client = () => {
    let cookie = "";
    return async (route, body, status = 200) => {
      const r = await fetch(origin + "/api/" + route, {
        headers: { cookie, origin, "content-type": "application/json" },
        method: body ? "POST" : "GET",
        body: JSON.stringify(body),
      });
      const data = await r.json();
      assert.equal(r.status, status, route + ":" + JSON.stringify(data.error));
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      return data;
    };
  };
  const a = client(),
    b = client(),
    c = client();
  const password = "teste-demo-135792";
  const admin = "ana@example.org",
    email = "bia@example.org",
    other = "caio@example.org";
  await a("register", {
    name: "Ana",
    email: admin,
    password,
    code: auth.bootstrap,
  });
  for (const [call, mail, name] of [
    [b, email, "Bia"],
    [c, other, "Caio"],
  ]) {
    const { code } = await a("invite", {
      email: mail,
      guest: mail === other ? "on" : undefined,
    });
    await call("register", { email: mail, name, password, code });
  }
  assert.equal((await c("me")).user.general, false);
  await b("team", { op: "list" }, 403);
  await a("team", { op: "disable", email: admin }, 403);
  await a("team", {
    op: "edit",
    email,
    role: "Administrador",
    general: true,
    department: "Geral",
  });
  await b("login", { email, password });
  assert.equal((await b("me")).user.admin, true);
  const edit = {
    op: "edit",
    department: "Comercial",
    email,
    role: "Gestor",
    general: true,
  };
  await a("team", edit);
  assert.equal((await b("me")).user, undefined);
  await b("login", { email, password });
  assert.equal((await b("team", { op: "list" })).users.length, 1);
  await b("team", { op: "disconnect", email: other }, 403);
  await b("team", { ...edit, email: other, role: "Administrador" }, 403);
  await a("team", { ...edit, email: other, role: "Visitante" });
  await c("login", { email: other, password });
  assert.equal((await c("me")).user.general, false);
  await b("team", { op: "disconnect", email: other });
  assert.equal((await c("me")).user, undefined);
  await a("team", { op: "disable", email });
  await b("login", { email, password }, 401);
  await a("team", { op: "enable", email });
  const { code } = await a("team", { op: "reset", email });
  const recovery = { email, code, password: password + "1" };
  await b("recover", recovery);
  await b("recover", recovery, 400);
  await b("login", recovery);
  const d = client();
  await d("login", recovery);
  const sessions = (await b("sessions", {})).sessions;
  assert.equal(sessions.length, 2);
  await b("sessions", { sid: sessions.find((s) => !s.active).sid });
  assert.equal((await d("me")).user, undefined);
  await b("password", { current: password + "1", password });
  assert.equal((await b("me")).user, undefined);
  await b("login", { email, password });
  await b("backup", { op: "list" }, 403);
  await db.query(
    "INSERT INTO messages(channel,author,name,body,sent) SELECT 'general',chatid,name,'antiga',now()-interval '40 days' FROM members WHERE email=$1",
    [email],
  );
  await a("team", { op: "retention", days: 30 });
  assert.equal((await db.query("SELECT * FROM messages")).rows.length, 0);
  await db.query(
    "INSERT INTO messages(channel,author,name,body) SELECT 'general',chatid,name,'texto privado' FROM members WHERE email=$1",
    [email],
  );
  await loadLayout(db);
  await db.query("INSERT INTO office_layout VALUES(true,$1)", [
    JSON.stringify({ ...original, floor: 2 }),
  ]);
  auth.services.backups = await openBackups(db, root);
  const { history } = await a("backup", { op: "create" });
  assert.equal(history.length, 2);
  const file = history.find((f) => f.file.includes("manual")).file;
  await a("backup", { op: "verify", file });
  const bytes = Buffer.from(
    (await a("backup", { op: "export", file })).bytes,
    "base64",
  );
  assert.ok(!bytes.includes("texto privado"));
  const path = join(root, "export.bkp");
  await writeFile(path, bytes);
  await assert.rejects(restoreIntoEmpty(db, root, path), /banco novo/);
  const fresh = await openAuth();
  try {
    await loadLayout(fresh.db);
    await restoreIntoEmpty(fresh.db, root, path);
    const query = async (sql) => (await fresh.db.query(sql)).rows;
    assert.equal(
      (await query("SELECT * FROM members WHERE department='Comercial'"))
        .length,
      2,
    );
    assert.equal(
      (await query("SELECT * FROM messages"))[0].body,
      "texto privado",
    );
    assert.equal(
      (await query("SELECT data FROM office_layout"))[0].data.floor,
      2,
    );
    assert.equal((await query("SELECT * FROM sessions")).length, 0);
    assert.equal((await query("SELECT * FROM policy"))[0].days, 30);
    bytes[50] ^= 1;
    await writeFile(join(root, "backups", file), bytes);
    await a("backup", { op: "verify", file }, 500);
  } finally {
    await fresh.close();
  }
});
test("visitante não recebe mensagens gerais nem acessa o histórico", async () => {
  const online = new Map();
  const user = (identity, general) => {
    const s = {
      identity,
      general,
      readyState: 1,
      player: { name: identity },
      events: [],
      send(raw) {
        this.events.push(JSON.parse(raw).chat);
      },
    };
    online.set(identity, s);
    return s;
  };
  const a = user("Ana", true),
    b = user("Bia", false);
  const chat = createChat(
    { query: async () => ({ rows: [] }) },
    online,
    () => undefined,
  );
  await chat.handle(a, { op: "send", key: "general", body: "oi" }, 100);
  assert.equal(b.events.length, 0);
  await chat.handle(b, { op: "history", key: "general" }, 200);
  assert.ok(b.events[0].error);
});
