import test from "node:test";
import { avatar } from "./src/art.ts";
test("perfis espelhados e costas sem rosto em todas as poses", () => {
  const previous = globalThis.document;
  try {
    globalThis.document = {
      createElement() {
        const pixels = Array.from({ length: 32 }, () => Array(24).fill(null));
        return {
          pixels,
          getContext: () => ({
            fillRect(x, y) {
              pixels[y][x] = this.fillStyle;
            },
          }),
        };
      },
    };
    for (const look of [
      "000000",
      "121211",
      "232122",
      "353010",
      "441102",
      "552221",
    ])
      for (const phase of [0, 1, 2, 3]) {
        const draw = (dir) =>
          avatar("#36d9ba", dir, phase % 3, phase === 3, look).pixels;
        assert.deepEqual(
          draw(1).map((row) => row.reverse()),
          draw(2),
        );
        const top = phase === 3 ? 9 : phase === 1 ? 6 : 7;
        const back = draw(3)
          .slice(top, top + 13)
          .flat();
        assert(!back.includes("#ffbf8c") && !back.includes("#df7b60"));
        if (look === "000000") assert(draw(1)[top + 8].includes("#ffbf8c"));
        assert(!back.includes("#82d8ed"));
      }
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});
import assert from "node:assert/strict";
import { free, path, rooms, id, seats, locationAt } from "./src/map.ts";
const start = { x: 24, y: 16 };
test("todas as salas são acessíveis", () =>
  rooms.forEach(([, x, y], i) => {
    const dest = { x, y };
    assert.equal(locationAt(dest), i);
    let p = start;
    for (const q of path(start, dest)) {
      assert(free(q));
      assert.equal(Math.abs(p.x - q.x) + Math.abs(p.y - q.y), 1);
      p = q;
    }
    assert.deepEqual(p, dest);
  }));
test("paredes e mesas bloqueiam", () => {
  for (const p of [
    { x: 0, y: 5 },
    { x: 13, y: 15 },
    { x: -1, y: 9 },
  ])
    assert(!free(p));
});
test("todas as cadeiras têm rota", () => {
  for (const i of seats)
    assert.equal(
      id(path(start, { x: i % 48, y: Math.floor(i / 48) }).at(-1)),
      i,
    );
});
import { move, presence } from "./server/office.mjs";
test("ausência automática em cinco minutos preserva estados manuais", () => {
  assert.equal(presence("Disponível", 100, 300099), "Disponível");
  assert.equal(presence("Disponível", 100, 300100), "Ausente");
  assert.equal(presence("Disponível", 300101, 300101), "Disponível");
  for (const manual of ["Ausente", "Ocupado", "Em reunião"]) {
    assert.equal(presence(manual, 0, 400000), manual);
    assert.equal(presence(manual, 400001, 400001), manual);
  }
});
test("chamadas atualizam a disponibilidade sem sobrescrever a escolha manual", () => {
  const room = { meeting: true };
  const nearby = {};
  assert.equal(presence("Disponível", 0, 1, nearby), "Ocupado");
  assert.equal(presence("Disponível", 0, 400000, room), "Em reunião");
  assert.equal(presence("Disponível", 0, 400000, nearby), "Ocupado");
  assert.equal(presence("Disponível", 0, 400001, null), "Ausente");
  assert.equal(presence("Disponível", 400001, 400002, null), "Disponível");
  for (const manual of ["Ausente", "Ocupado", "Em reunião"]) {
    for (const call of [room, nearby, null])
      assert.equal(presence(manual, 0, 400000, call), manual);
  }
});
test("servidor limita velocidade, ignora identidade enviada e barra teleporte", () => {
  const p = { x: 24, y: 16, next: 0, name: "Ana" };
  assert.equal(move(p, { x: 2, y: 2 }, 10), false);
  assert.equal(move(p, { x: 23, y: 16, name: "Bia", sit: true }, 100), true);
  assert.equal(p.name, "Ana");
  assert.equal(p.sit, false);
  assert.equal(move(p, { x: 22, y: 16 }, 101), false);
  assert.equal(move(p, { x: 22, y: 16 }, 225), true);
  assert.equal(move(p, { x: 21, y: 16 }, 350), true);
  assert.equal(move(p, { x: 20, y: 16 }, 475), false);
});
