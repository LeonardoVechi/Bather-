import test from "node:test";
import assert from "node:assert/strict";
import { createVoice } from "./voice.mjs";

function setup() {
  const online = new Map();
  const voice = createVoice(online, {});
  function member(uid, x) {
    const s = {
      player: { uid, name: uid, x, y: 16 },
      readyState: 1,
      events: [],
      send(raw) {
        s.events.push(JSON.parse(raw).voice);
      },
    };
    online.set(uid, s);
    return s;
  }
  const a = member("A", 21),
    b = member("B", 24),
    c = member("C", 22);
  const invite = (s, to, now = 0) =>
    voice.handle(s, { op: "invite", to: to.player.uid }, now);
  const accept = (s, now = 1) => voice.handle(s, { op: "accept" }, now);
  return { voice, a, b, c, invite, accept };
}
test("convite exige proximidade, aceite e prazo válido", () => {
  const { voice, a, b, invite, accept } = setup();
  b.player.x = 25;
  invite(a, b);
  accept(b);
  assert(!a.voice);
  b.player.x = 24;
  invite(a, b);
  assert(!a.voice && b.invite);
  voice.handle(b, { op: "cancel" }, 50);
  accept(b, 51);
  assert(!b.voice);
  invite(a, b, 2000);
  accept(b, 32000);
  assert(!a.voice && !b.invite);
});
test("áudio só circula no grupo autorizado e respeita a tolerância de dois segundos", () => {
  const { voice, a, b, c, invite, accept } = setup();
  invite(a, b);
  accept(b);
  const id = a.voice.id;
  for (const s of [a, b]) voice.handle(s, { op: "ready", id }, 10);
  voice.handle(c, { op: "signal", to: "B", id }, 11);
  assert(!b.events.some((m) => m.event === "signal"));
  voice.handle(a, { op: "signal", to: "B", id }, 12);
  assert.equal(b.events.at(-1).event, "signal");
  voice.handle(a, { op: "mute", id, value: true }, 13);
  assert(b.events.at(-1).members[0].muted);
  b.player.y = 11;
  voice.tick(100);
  voice.tick(2099);
  assert(a.voice);
  b.player.y = 16;
  voice.tick(2100);
  b.player.y = 11;
  voice.tick(2200);
  voice.tick(4200);
  assert(!a.voice && !b.voice);
});
test("separação de ambientes e saída de apenas um participante", () => {
  for (const changeRoom of [false, true]) {
    const { voice, a, b, c, invite, accept } = setup();
    invite(a, b);
    accept(b);
    invite(b, c, 10);
    accept(c, 11);
    assert.equal(c.voice.members.size, 3);
    c.player.y = changeRoom ? 10 : 11;
    c.player.x = changeRoom ? 22 : 30;
    voice.tick(50);
    voice.tick(2050);
    assert(!c.voice && a.voice === b.voice && a.voice.members.size === 2);
    voice.leave(a, "Saiu");
    assert(!b.voice);
  }
});
test("câmera começa desligada e só muda dentro da chamada aceita", () => {
  const { voice, a, b, c, invite, accept } = setup();
  invite(a, b);
  accept(b);
  const id = a.voice.id;
  const camera = (s, value, room = id) =>
    voice.handle(s, { op: "camera", id: room, value }, 5);
  camera(a, true);
  assert(!a.camera);
  voice.handle(a, { op: "ready", id }, 3);
  camera(c, true);
  camera(a, true, "outra");
  assert(!c.camera && !a.camera);
  camera(a, true);
  assert(b.events.at(-1).members[0].camera);
  camera(a, false);
  assert(!b.events.at(-1).members[0].camera);
  camera(a, true);
  voice.leave(a, "sair");
  assert(!a.camera);
});
test("apresentação exclusiva por chamada, com liberação ao parar ou sair", () => {
  const { voice, a, b, c, invite, accept } = setup();
  invite(a, b);
  accept(b);
  const id = a.voice.id;
  const present = (s, value, room = id) =>
    voice.handle(s, { op: "present", id: room, value }, 10);
  present(a, true);
  assert(!a.voice.presenter);
  for (const s of [a, b]) voice.handle(s, { op: "ready", id }, 5);
  present(c, true);
  present(a, true, "outra");
  assert(!a.voice.presenter);
  present(a, true);
  assert(b.events.at(-1).members[0].presenting);
  present(b, true);
  assert.equal(b.events.at(-1).granted, false);
  present(b, false);
  assert.equal(a.voice.presenter, a);
  present(a, false);
  present(b, true);
  assert.equal(a.voice.presenter, b);
  invite(a, c, 2000);
  accept(c, 2001);
  assert(c.events.at(-1).members[1].presenting);
  voice.leave(b, "sair");
  assert(!a.voice.presenter);
  present(a, true);
  assert.equal(a.voice.presenter, a);
});
