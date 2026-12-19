import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openAuth } from "./auth.mjs";
import { createChat } from "./chat.mjs";
import { createRooms } from "./rooms.mjs";
import { rooms } from "../src/map.ts";
function setup(db) {
  const online = new Map();
  const meeting = createRooms(online, {});
  const chat = createChat(db, online, meeting.roomOf);
  const users = ["Ana", "Bia", "Caio"].map((name) => ({
    identity: name,
    name,
    chatid: randomUUID(),
    player: { uid: name, name, x: rooms[1][1], y: 11 },
    readyState: 1,
    events: [],
    send(raw) {
      this.events.push(JSON.parse(raw).chat);
    },
  }));
  for (const u of users) {
    online.set(u.identity, u);
    chat.contacts(u, users);
    u.events = [];
  }
  let time = 0;
  async function request(s, key, body) {
    await chat.handle(
      s,
      { op: body === undefined ? "history" : "send", key, body },
      (time += 500),
    );
    return s.events.at(-1);
  }
  return { users, meeting, request };
}
test("histórico privado isolado por par de contas e geral compartilhado", async (t) => {
  const auth = await openAuth();
  t.after(() => auth.close());
  const {
    users: [a, b, c],
    request,
  } = setup(auth.db);
  await request(a, b.chatid, "segredo");
  assert.equal(b.events[0].key, a.chatid);
  assert.equal(c.events.length, 0);
  assert.deepEqual((await request(c, a.chatid)).history, []);
  assert.equal((await request(b, a.chatid)).history[0].body, "segredo");
  assert.ok((await request(c, "general", "x".repeat(1001))).error);
  await request(a, "general", "oi");
  assert.equal((await request(c, "general")).history.length, 1);
});
test("só ocupantes acessam a conversa e a próxima reunião começa vazia", async () => {
  const {
    users: [a, b, c],
    meeting,
    request,
  } = setup();
  for (const s of [a, b]) {
    assert.ok(meeting.enter(s, 1, 0));
    s.player.y = 9;
  }
  await request(a, "room", "pauta");
  assert.equal(b.events[0].message.body, "pauta");
  assert.equal(c.events.length, 0);
  assert.ok((await request(c, "room")).error);
  assert.ok((await request(c, "room", "oi")).error);
  meeting.disconnect(a);
  assert.ok((await request(a, "room")).error);
  assert.equal((await request(b, "room")).history.length, 1);
  meeting.disconnect(b);
  assert.ok(meeting.enter(c, 1, 0));
  assert.deepEqual((await request(c, "room")).history, []);
});
