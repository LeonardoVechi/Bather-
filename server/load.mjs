import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { openAuth } from "./auth.mjs";
import { attachOffice } from "./office.mjs";
import { free, locationAt } from "../src/map.ts";

const auth = await openAuth();
const http = createServer(auth.handle);
const stop = attachOffice(http, auth.session, auth.directory, auth.db);
http.listen(0, "127.0.0.1");
await once(http, "listening");
const origin = "http://127.0.0.1:" + http.address().port;
const clients = [];
const seconds = Number(process.env.BATHER_SOAK_SECONDS || 5);
const cookies = [];
let bytes = 0,
  updates = 0,
  full = 0;
async function until(condition, label) {
  const end = performance.now() + 5000;
  while (!condition()) {
    if (performance.now() > end) throw Error("Tempo excedido em " + label);
    await delay(25);
  }
}
async function connect(index) {
  const ws = new WebSocket(origin.replace("http", "ws") + "/api/office", {
    origin,
    headers: { cookie: cookies[index] },
  });
  const client = {
    ws,
    users: new Map(),
    pings: [],
    messages: 0,
    send: (data) => ws.send(JSON.stringify(data)),
  };
  ws.on("close", (code) => {
    client.code = code;
  });
  ws.on("message", (buffer) => {
    bytes += buffer.length;
    const m = JSON.parse(buffer);
    if (m.self) client.self = m.self;
    if (m.players) {
      client.users.clear();
      full++;
    }
    if (m.changes) updates++;
    for (const p of m.players || m.changes || [])
      client.users.set(p.uid, { ...client.users.get(p.uid), ...p });
    if (m.pong !== undefined) client.pings.push(performance.now() - m.pong);
    if (m.chat?.message) client.messages++;
  });
  await once(ws, "open");
  return client;
}
try {
  for (let i = 0; i <= 30; i++) {
    const token = randomBytes(32).toString("hex");
    const email = "p" + i + "@example.invalid";
    cookies.push("bather=" + token);
    await auth.db.query(
      "INSERT INTO members(email,name,salt,digest) VALUES($1,$2,'','')",
      [email, "Pessoa " + i],
    );
    await auth.db.query(
      "INSERT INTO sessions(key,email,expires) VALUES($1,$2,now()+interval '12 hours')",
      [createHash("sha256").update(token).digest("hex"), email],
    );
  }
  for (const n of [2, 5, 10, 20, 30]) {
    while (clients.length < n) clients.push(await connect(clients.length));
    await until(
      () => clients.every((c) => c.users.size === n && c.self),
      "presença " + n,
    );
    const start = performance.now(),
      initial = bytes;
    const prior = clients.map((c) => c.messages);
    clients[0].send({
      type: "chat",
      key: "general",
      op: "send",
      body: "Etapa " + n,
    });
    await until(
      () => clients.every((c, i) => c.messages === prior[i] + 1),
      "chat " + n,
    );
    const duration = n === 30 ? seconds : 1;
    let moves = 0;
    do {
      for (const client of clients) {
        client.send({ type: "ping", at: performance.now() });
        const p = client.users.get(client.self.uid);
        const q = { x: p.x, y: p.y + (p.y === client.self.y ? -1 : 1) };
        if (free(q) && locationAt(q) === 3) {
          client.send(q);
          moves++;
        }
      }
      await delay(170);
    } while (performance.now() - start < duration * 1000);
    assert.ok(clients.every((c) => c.pings.length > 0));
    const samples = clients
      .flatMap((c) => c.pings.splice(0))
      .sort((a, b) => a - b);
    assert.ok(samples.length >= n);
    assert.ok(
      clients.every((c) => c.ws.readyState === 1 && c.users.size === n),
    );
    console.log(
      JSON.stringify({
        online: n,
        moves,
        p95ms: +samples[Math.floor(samples.length * 0.95)].toFixed(2),
        receivedKB: +((bytes - initial) / 1024).toFixed(1),
        heapMB: Math.round(process.memoryUsage().heapUsed / 1048576),
      }),
    );
  }
  const excess = await connect(30);
  await until(() => excess.ws.readyState === 3, "capacidade");
  assert.equal(excess.code, 4009);
  const old = clients[0],
    replacement = await connect(0);
  await until(
    () => old.ws.readyState === 3 && replacement.users.size === 30,
    "duplicidade",
  );
  assert.equal(old.code, 4001);
  clients[0] = replacement;
  await delay(300);
  const before = clients[1].users.get(replacement.self.uid);
  const gone = once(replacement.ws, "close");
  replacement.ws.terminate();
  await gone;
  await until(() => clients[1].users.size === 29, "queda");
  clients[0] = await connect(0);
  await until(() => clients.every((c) => c.users.size === 30), "retorno");
  const after = clients[0].self;
  assert.deepEqual([after.x, after.y], [before.x, before.y]);
  assert.ok(updates > 0);
  console.log({ updates, full, capacity: "ok", duplicate: "ok", resume: "ok" });
} finally {
  stop();
  http.close();
  await auth.close();
}
