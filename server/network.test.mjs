import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { request } from "node:https";
import { once } from "node:events";
import { WebSocket } from "ws";
import { openAuth } from "./auth.mjs";
import { network, wifi, localRange } from "./network.mjs";
import { attachOffice } from "./office.mjs";

test("restringe Wi-Fi ao segmento local e ignora VPN", () => {
  const ip = {
    address: "192.168.15.64",
    cidr: "192.168.15.64/24",
    family: "IPv4",
  };
  assert.equal(wifi({ "Radmin VPN": [ip] }), undefined);
  assert.equal(wifi({ "Wi-Fi": [ip] }), ip);
  const range = localRange(ip);
  assert(range.check("192.168.15.78"));
  assert(!range.check("192.168.14.78"));
});
test(
  "admin local abre HTTPS, convida, sincroniza WSS e desliga",
  { timeout: 20000 },
  async (t) => {
    const auth = await openAuth();
    const folder = await mkdtemp(join(tmpdir(), "bather-check-"));
    const server = createServer((req, res) =>
      req.url.startsWith("/api/network")
        ? lan.handle(req, res)
        : auth.handle(req, res),
    );
    const stop = attachOffice(server, auth.session, auth.directory);
    const lan = network(
      auth,
      stop.share,
      folder,
      () => ({ address: "127.0.0.1", cidr: "127.0.0.1/24" }),
      0,
    );
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(async () => {
      lan.close();
      stop();
      server.close();
      await auth.close();
    });
    const origin = "http://127.0.0.1:" + server.address().port;
    let cookie = "";
    async function post(path, data = {}, expected = 200) {
      const r = await fetch(origin + "/api/" + path, {
        method: "POST",
        headers: { cookie, origin, "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await r.json();
      assert.equal(r.status, expected, JSON.stringify(result));
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return result;
    }
    await post("network/start", {}, 403);
    const password = "Bather-Test-2026",
      email = "bia@example.org";
    await post("register", {
      email: "ana@example.org",
      password,
      name: "Ana",
      code: auth.bootstrap,
    });
    const { code } = await post("invite", { email });
    const { url } = await post("network/start");
    const ca = await readFile(join(folder, "127.0.0.1.crt"));
    function call(path, data, source = url) {
      return new Promise((resolve, reject) => {
        const r = request(
          url + path,
          {
            ca,
            method: data ? "POST" : "GET",
            headers: { origin: source, "content-type": "application/json" },
          },
          (res) => {
            res.resume();
            res.on("end", () => resolve(res));
          },
        );
        r.on("error", reject);
        r.end(JSON.stringify(data));
      });
    }
    assert.equal((await call("/")).statusCode, 200);
    assert.equal((await call("/api/network")).statusCode, 404);
    assert.equal((await call("/src/main.tsx")).statusCode, 404);
    assert.equal(
      (await call("/api/me", undefined, "http://example.org")).statusCode,
      403,
    );
    const result = await call("/api/register", {
      name: "Bia",
      email,
      password,
      code,
    });
    assert.equal(result.statusCode, 200);
    const remote = result.headers["set-cookie"][0];
    assert.match(remote, /; Secure/);
    const a = new WebSocket(origin.replace("http", "ws") + "/api/office", {
      origin,
      headers: { cookie },
    });
    await once(a, "open");
    const b = new WebSocket(url.replace("https", "wss") + "/api/office", {
      origin: url,
      ca,
      headers: { cookie: remote.split(";")[0] },
    });
    await once(b, "open");
    await new Promise((ok, fail) => {
      b.on("error", fail);
      b.on("message", (raw) => {
        if (JSON.parse(raw).players?.length === 2) ok();
      });
    });
    const disconnected = once(b, "close");
    await post("network/stop");
    await disconnected;
    assert.equal(a.readyState, WebSocket.OPEN);
    a.close();
  },
);
