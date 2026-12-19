import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { openAuth } from "./auth.mjs";
test("contas, permissões e sessões", async (t) => {
  const auth = await openAuth();
  const server = createServer(auth.handle);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    server.close();
    await auth.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  let cookie = "";
  async function call(route, data, status = 200) {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + route,
      {
        method: data ? "POST" : "GET",
        headers: { cookie, origin, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      },
    );
    const body = await r.json();
    assert.equal(r.status, status, JSON.stringify(body));
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return body;
  }
  const admin = {
    name: "Ana",
    email: "ana@example.org",
    password: "demo-123456789",
    code: auth.bootstrap,
  };
  const user = { ...admin, email: "b@example.org", name: "Bia" };
  await call("register", { ...admin, code: "" }, 400);
  await call("register", admin);
  assert.equal((await call("me")).user.admin, true);
  const first = cookie;
  await call("register", user, 400);
  user.code = (await call("invite", user)).code;
  await call("logout", {});
  await call("register", user);
  await call("register", user, 400);
  await call("invite", admin, 403);
  await call("profile", { name: "Bea", tone: "#123456" });
  const profile = { name: "Bea", tone: "#123456", look: "553222" };
  await call("profile", { ...profile, look: "999999" }, 400);
  await call("profile", profile);
  assert.equal((await auth.session(cookie)).look, profile.look);
  const second = cookie;
  await call("login", { ...user, password: "wrong-password" }, 401);
  await call("login", user);
  assert.equal((await call("me")).user.name, "Bea");
  assert.equal((await call("me")).user.look, profile.look);
  await call("logout-all", {});
  for (cookie of [first, second])
    assert.equal((await call("me")).user, undefined);
});
