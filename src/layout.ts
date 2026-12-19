import {
  type Item,
  type Point,
  objects,
  rooms,
  id,
  replaceObjects,
} from "./map.ts";
export const walls = objects.filter((o) => o.kind === "wall");
export type Layout = {
  items: Item[];
  names: string[];
  floor: number;
  wall: number;
  version: number;
};
export const original: Layout = {
  items: objects.filter((o) => o.kind !== "wall"),
  names: rooms.map((r) => r[0]),
  floor: 0,
  wall: 0,
  version: 0,
};
export const furniture: Record<string, string> = {
  desk: "Mesa com computador",
  seat: "Cadeira",
  table: "Mesa de reunião",
  round: "Mesa de café",
  plant: "Planta",
  book: "Estante",
  sofa: "Sofá",
  counter: "Balcão",
  kitchen: "Cozinha",
  vase: "Flores",
};
export const catalog = [
  ...original.items,
  { kind: "vase", x: 0, y: 0, w: 1, h: 1 },
].filter(
  (a, i, list) =>
    list.findIndex((b) => b.kind === a.kind && b.w === a.w && b.h === a.h) ===
    i,
);
export const floors = ["Madeira", "Carvalho claro", "Nogueira", "Porcelanato"];
export const finishes = ["Grafite", "Oceano", "Terracota", "Sálvia"];
export let layout = original;
export function applyLayout(next: Layout) {
  layout = next;
  next.names.forEach((n, i) => (rooms[i][0] = n));
  replaceObjects([...walls, ...next.items]);
}
function cells(o: Item, visit: (i: number) => void) {
  for (let y = o.y; y < o.y + o.h; y++)
    for (let x = o.x; x < o.x + o.w; x++) visit(y * 48 + x);
}
const fixed = new Set<number>();
for (const wall of walls) cells(wall, (i) => fixed.add(i));
const required = rooms
  .map(([, x, y]) => id({ x, y }))
  .concat(rooms.slice(0, 3).map(([, x]) => id({ x, y: 11 })));
export function validateLayout(
  m: Layout,
  people: (Point & { sit?: boolean })[] = [],
) {
  if (
    !m ||
    !Number.isSafeInteger(m.version) ||
    !Number.isInteger(m.floor) ||
    !floors[m.floor] ||
    !Number.isInteger(m.wall) ||
    !finishes[m.wall] ||
    !Array.isArray(m.names) ||
    m.names.length !== rooms.length ||
    m.names.some(
      (n) =>
        typeof n !== "string" ||
        !n.trim() ||
        n.length > 24 ||
        n !== n.trim() ||
        /[\x00-\x1f]/.test(n),
    ) ||
    new Set(m.names.map((n) => n.toLowerCase())).size !== rooms.length
  )
    return "Use nomes diferentes, com até 24 caracteres, e acabamentos válidos.";
  if (!Array.isArray(m.items) || m.items.length > 160)
    return "O limite é de 160 peças.";
  const used = new Set(fixed),
    blocked = new Set(fixed),
    chairs = new Set<number>();
  for (const o of m.items) {
    if (
      !o ||
      Object.keys(o).length !== 5 ||
      !catalog.some((c) => c.kind === o.kind && c.w === o.w && c.h === o.h) ||
      !Number.isInteger(o.x) ||
      !Number.isInteger(o.y) ||
      o.x < 0 ||
      o.y < 0 ||
      o.x + o.w > 48 ||
      o.y + o.h > 30
    )
      return "Escolha uma posição dentro do escritório.";
    let overlap = false;
    cells(o, (i) => {
      if (used.has(i)) overlap = true;
      used.add(i);
      (o.kind === "seat" ? chairs : blocked).add(i);
    });
    if (overlap) return "Essa posição já está ocupada.";
  }
  if (required.some((i) => blocked.has(i)))
    return "Deixe livres os destinos e as saídas das salas.";
  if (people.some((p) => blocked.has(id(p)) || (p.sit && !chairs.has(id(p)))))
    return "Há uma pessoa nessa posição. Aguarde ou escolha outro lugar.";
  const reached = new Set([required[3]]);
  // Public corridors must work even when all three meeting rooms are locked.
  const publicStart = 11 * 48;
  for (const i of reached)
    for (const d of [-48, 48, -1, 1])
      if (i + d >= publicStart && !blocked.has(i + d)) reached.add(i + d);
  for (let i = publicStart; i < 48 * 30; i++)
    if (!blocked.has(i) && !reached.has(i))
      return "Mantenha uma passagem fora das salas privadas.";
  for (const i of reached)
    for (const d of [-48, 48, -1, 1])
      if (!blocked.has(i + d)) reached.add(i + d);
  if (reached.size + blocked.size !== 48 * 30)
    return "Mantenha uma passagem até todas as áreas e cadeiras.";
  return "";
}
