import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { productionConfig, dataRoot } from "./config.mjs";
import { startProduction } from "./production.mjs";
import { trusted } from "./origin.mjs";

async function config(root) {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return productionConfig({ PORT: port, BATHER_DATA_DIR: root });
}
test("produção separa os dados e exige uma origem explícita válida", () => {
  const env = { LOCALAPPDATA: tmpdir() };
  assert.equal(productionConfig(env).port, 3000);
  assert.notEqual(dataRoot(false, env), dataRoot(true, env));
  for (const settings of [
    { PORT: 0 },
    { PORT: "30x" },
    { BATHER_ORIGIN: "http://example.org" },
    { BATHER_ORIGIN: "https://example.org/path" },
    { BATHER_DATA_DIR: dataRoot(false, env) },
  ])
    assert.throws(() => productionConfig({ ...env, ...settings }));
  const req = {
    publicOrigin: new URL("https://example.org"),
    headers: { host: "example.org", origin: "https://example.org" },
    socket: {},
  };
  assert.ok(trusted(req));
  req.headers.origin = "https://outro.example.org";
  assert.ok(!trusted(req));
});
test(
  "servidor compilado, sessão, WebSocket, bloqueio de segundo processo e persistência",
  { timeout: 35000 },
  async (t) => {
    const root = await mkdtemp(join(tmpdir(), "bather-prod-"));
    const conf = await config(root);
    let app;
    t.after(async () => {
      await app?.close();
      await rm(root, { recursive: true, force: true, maxRetries: 3 });
    });
    app = await startProduction(conf);
    const origin = conf.origin.origin;
    const url = (path) => origin + path;
    const me = async (cookie) =>
      (await fetch(url("/api/me"), { headers: { cookie } })).json();
    assert.deepEqual(await (await fetch(url("/health"))).json(), {
      status: "ok",
    });
    assert.equal(
      await (await fetch(url("/"))).text(),
      await readFile("dist/index.html", "utf8"),
    );
    for (const path of [
      "/.env.production",
      "/server/auth.mjs",
      "/pg",
      "/src/main.tsx",
    ])
      assert.equal((await fetch(url(path))).status, 404);
    assert.equal(
      (
        await fetch(url("/api/me"), {
          headers: { origin: "https://example.invalid" },
        })
      ).status,
      403,
    );
    const email = "teste@example.invalid";
    const result = await fetch(url("/api/register"), {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Teste",
        email,
        password: "somente-para-testes",
        code: app.bootstrap,
      }),
    });
    assert.equal(result.status, 200);
    const cookie = result.headers.get("set-cookie").split(";")[0];
    assert.match(cookie, /^bather_prod=/);
    assert.equal(
      (await me(cookie.replace("bather_prod", "bather"))).user,
      undefined,
    );
    assert.equal((await me(cookie)).user.localAdmin, true);
    const ws = new WebSocket(origin.replace("http", "ws") + "/api/office", {
      headers: { cookie },
      origin,
    });
    const [message] = await once(ws, "message");
    assert.equal(JSON.parse(message).self.name, "Teste");
    const duplicate = await config(root);
    await assert.rejects(startProduction(duplicate), /outra instância/);
    const closed = once(ws, "close");
    await app.close();
    await closed;
    app = await startProduction(conf);
    assert.equal(app.bootstrap, null);
    assert.equal((await me(cookie)).user.email, email);
  },
);
