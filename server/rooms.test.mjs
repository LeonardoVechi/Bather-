import test from "node:test";
import assert from "node:assert/strict";
import { createRooms } from "./rooms.mjs";
import { createVoice } from "./voice.mjs";
import { rooms } from "../src/map.ts";

function setup(zone) {
  const online = new Map();
  const audio = createVoice(online, {});
  const manager = createRooms(online, audio);
  function member(uid, admin = false) {
    const s = {
      identity: uid,
      admin,
      readyState: 1,
      events: [],
      player: { uid, name: uid, x: rooms[zone][1], y: 11 },
      send(raw) {
        this.events.push(JSON.parse(raw));
      },
    };
    online.set(uid, s);
    return s;
  }
  const a = member("Ana", true),
    b = member("Bia"),
    c = member("Carlos");
  function enter(s, now = 0) {
    const allowed = manager.enter(s, zone, now);
    if (allowed) s.player.y = 9;
    return allowed;
  }
  function cmd(s, op, to) {
    manager.handle(s, { zone, op, to: to?.player.uid }, 0);
  }
  return { a, b, c, cmd, enter, member, manager, audio };
}
test("Diretoria exige autorização, verifica validade e encerra reunião vazia", () => {
  const { a, b, c, cmd, enter, manager } = setup(0);
  assert(!enter(b));
  assert(enter(a));
  cmd(b, "invite", c);
  assert(!enter(c));
  cmd(a, "invite", b);
  assert(!enter(b, 60000));
  cmd(a, "invite", b);
  assert(enter(b));
  cmd(a, "lock");
  manager.disconnect(a);
  assert.equal(manager.snapshot()[0].owner, "Bia");
  assert(manager.snapshot()[0].locked);
  manager.disconnect(b);
  assert(!manager.snapshot()[0].locked);
});
test("Foco aceita pedidos na porta e aplica capacidade de quatro", () => {
  const { a, b, c, cmd, enter, member } = setup(2);
  assert(enter(a));
  assert(!enter(b));
  assert(b.events.at(-1).door.ask);
  cmd(b, "knock");
  assert.deepEqual(a.events.findLast(event=>event.requests)?.requests, ["Bia"]);
  assert.match(a.events.at(-1).roomMessage,/Bia pediu/);
  cmd(a, "deny", b);
  assert(!enter(b));
  cmd(b, "knock");
  cmd(a, "invite", b);
  assert(enter(b));
  for (const s of [c, member("D")]) {
    cmd(a, "invite", s);
    assert(enter(s));
  }
  const e = member("E");
  cmd(a, "invite", e);
  assert(!enter(e));
});
test("tranca, mídia por sala, remoção e nova autorização", () => {
  const { a, b, c, cmd, enter, audio } = setup(1);
  assert(enter(a));
  cmd(a, "lock");
  assert(!enter(b));
  cmd(b, "lock");
  assert(!enter(b));
  cmd(a, "lock");
  assert(enter(b));
  for (const s of [a, b, c]) audio.handle(s, { op: "meeting" }, 0);
  assert(!c.voice);
  assert.equal(a.voice.members.size, 2);
  b.player.x = 17;
  audio.tick(100);
  audio.tick(4000);
  assert.equal(a.voice.members.size, 2);
  cmd(b, "remove", a);
  assert(a.voice);
  cmd(a, "remove", b);
  assert(!b.voice);
  assert(!enter(b));
  cmd(a, "invite", b);
  assert(enter(b));
  audio.handle(b, { op: "meeting" }, 4100);
  b.player.y = 11;
  audio.tick(4200);
  assert(!b.voice);
});
