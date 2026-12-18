import test from "node:test";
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
