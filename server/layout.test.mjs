import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import {
  applyLayout,
  layout,
  original,
  validateLayout,
} from "../src/layout.ts";
import { rooms, free, id, seats } from "../src/map.ts";
import { loadLayout, createEditor } from "./layout.mjs";

const plant = (x, y) => ({ kind: "plant", x, y, w: 1, h: 1 });
const add = (...items) => ({
  ...original,
  items: original.items.concat(items),
});
test("mapa rejeita paredes, peças sobrepostas, saídas bloqueadas e ocupantes", () => {
  assert.equal(validateLayout(original), "");
  for (const invalid of [
    plant(0, 9),
    plant(2, 8),
    plant(24, 16),
    plant(7, 11),
    plant(48, 4),
    { ...plant(2, 13), kind: "unknown" },
  ])
    assert.ok(validateLayout(add(invalid)));
  assert.ok(validateLayout(add(plant(2, 13)), [{ x: 2, y: 13 }]));
  assert.ok(
    validateLayout({ ...original, items: [] }, [{ x: 4, y: 14, sit: true }]),
  );
  assert.ok(validateLayout(add(...[6, 7, 8, 9].map((x) => plant(x, 10)))));
  assert.ok(
    validateLayout({ ...original, names: original.names.map(() => "A") }),
  );
});
test("só administrador publica, sincroniza colisões, restaura do banco e rejeita versões antigas", async (t) => {
  const db = new PGlite();
  t.after(async () => {
    applyLayout(original);
    await db.close();
  });
  await loadLayout(db);
  const client = (admin) => ({
    admin,
    player: { x: 24, y: 16 },
    readyState: 1,
    send(raw) {
      this.last = JSON.parse(raw);
    },
  });
  const a = client(true),
    b = client(false);
  const editor = createEditor(
    db,
    new Map([
      [1, a],
      [2, b],
    ]),
  );
  const next = add(plant(2, 13));
  next.names = [...original.names];
  next.names[0] = "Gestão";

  next.items = next.items.map((o) =>
    o.x === 4 && o.y === 14 ? { ...o, x: 5 } : o,
  );
  await editor.save(b, next);
  assert.ok(b.last.layoutError);
  assert.equal(layout.version, 0);
  await editor.save(a, next);
  assert.ok(a.last.saved);
  assert.equal(b.last.layout.version, 1);
  assert.ok(!free({ x: 2, y: 13 }));
  assert.ok(seats.has(id({ x: 5, y: 14 })));
  assert.ok(!seats.has(id({ x: 4, y: 14 })));
  await editor.save(a, original);
  assert.ok(a.last.layoutError);
  applyLayout(original);
  await loadLayout(db);
  assert.equal(rooms[0][0], "Gestão");
  assert.ok(!free({ x: 2, y: 13 }));
});
