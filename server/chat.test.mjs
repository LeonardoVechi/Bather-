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
  async function action(s, key, data) {
    await chat.handle(s, { key, ...data }, (time += 500));
    return s.events.at(-1);
  }
  return { users, meeting, request, action };
}
test("anexos e respostas respeitam o canal e a agenda só inclui convites autorizados", async (t) => {
  const auth = await openAuth();
  t.after(() => auth.close());
  const {
    users: [a, b, c],
    action,
  } = setup(auth.db);
  const file = {
    name: "ata.txt",
    data: Buffer.from("ata privada").toString("base64"),
  };
  const { message } = await action(a, b.chatid, {
    op: "send",
    body: "texto",
    file,
  });
  assert.equal(message.attachment, undefined);
  const request = { op: "download", id: message.id };
  assert.equal((await action(b, a.chatid, request)).download.data, file.data);
  assert.ok((await action(c, a.chatid, request)).error);
  const reply = { op: "send", body: "👍", reply: message.id };
  assert.ok((await action(c, a.chatid, reply)).error);
  assert.equal(
    (await action(b, a.chatid, reply)).message.extra.reply.body,
    "texto",
  );
  for (const invalid of [
    { ...file, name: "x.exe" },
    { ...file, name: "x.png" },
    { ...file, data: "a".repeat(44000) },
  ])
    assert.ok(
      (await action(a, "general", { op: "send", body: "", file: invalid }))
        .error,
    );
  const event = {
    start: new Date(Date.now() + 600000).toISOString(),
    minutes: 30,
    zone: 1,
  };
  const invite = await action(a, b.chatid, {
    op: "send",
    body: "Alinhamento",
    event,
  });
  assert.equal(
    (await action(b, null, { op: "agenda" })).agenda[0].extra.event.start,
    event.start,
  );
  assert.deepEqual((await action(c, null, { op: "agenda" })).agenda, []);
  const cancel = { op: "cancelEvent", id: invite.message.id };
  assert.ok((await action(b, null, cancel)).error);
  assert.equal((await action(a, null, cancel)).cancelled, cancel.id);
  assert.deepEqual((await action(b, null, { op: "agenda" })).agenda, []);
  assert.equal(
    (await action(b, a.chatid, { op: "history" })).history.at(-1).extra
      .cancelled,
    true,
  );
  assert.ok(
    (
      await action(a, "general", {
        op: "send",
        body: "Inválida",
        event: { ...event, zone: 4 },
      })
    ).error,
  );
  await action(a, "general", { op: "send", body: "Todos", event });
  assert.equal((await action(c, null, { op: "agenda" })).agenda.length, 1);
  c.general = false;
  assert.deepEqual((await action(c, null, { op: "agenda" })).agenda, []);
});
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
