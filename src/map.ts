export type Point = { x: number; y: number };
export const rooms: [string, number, number][] = [
  ["Diretoria", 7, 8],
  ["Sala de reunião", 24, 8],
  ["Sala de foco", 40, 8],
  ["Escritório", 24, 16],
  ["Café", 7, 23],
  ["Recepção", 24, 23],
  ["Descanso", 40, 23],
];
export const locationAt = ({ x, y }: Point) =>
  y <= 10
    ? x < 15
      ? 0
      : x < 32
        ? 1
        : 2
    : y < 21
      ? 3
      : x < 14
        ? 4
        : x < 33
          ? 5
          : 6;
export type Item = {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
export const objects: Item[] = [];
const solid = new Set<number>();
export const seats = new Set<number>();
export const id = ({ x, y }: Point) => y * 48 + x;
function add(kind: string, x: number, y: number, w = 1, h = 1) {
  objects.push({ kind, x, y, w, h });
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++)
      (kind === "seat" ? seats : solid).add(j * 48 + i);
}
add("wall", 0, 0, 48, 3);
for (const x of [0, 47]) add("wall", x, 3, 1, 26);
for (const x of [15, 32]) add("wall", x, 3, 1, 7);
for (const [x, w] of [
  [1, 5],
  [10, 12],
  [26, 12],
  [42, 5],
])
  add("wall", x, 10, w);
for (const x of [14, 33]) add("wall", x, 21, 1, 8);
for (const [x, w] of [
  [1, 5],
  [9, 6],
  [33, 5],
  [42, 5],
])
  add("wall", x, 21, w);
add("wall", 0, 29, 48);
for (const x of [3, 13, 27, 37]) {
  add("desk", x, 15, 8, 2);
  for (const i of [x + 1, x + 6]) {
    add("seat", i, 14);
    add("seat", i, 17);
  }
}
add("desk", 5, 5, 6, 2);
add("seat", 8, 4);
add("book", 1, 3, 3, 1);
add("table", 19, 5, 10, 2);
for (const x of [20, 23, 26, 28]) {
  add("seat", x, 4);
  add("seat", x, 7);
}
for (const x of [34, 41]) {
  add("desk", x, 5, 5, 2);
  add("seat", x + 2, 7);
}
add("kitchen", 1, 22, 4, 1);
for (const x of [3, 9]) {
  add("round", x, 25, 2, 2);
  add("seat", x - 1, 26);
  add("seat", x + 2, 26);
}
add("counter", 20, 26, 8, 2);
add("sofa", 37, 25, 6, 1);
add("round", 39, 27, 2, 1);
add("book", 43, 22, 4, 1);
for (const [x, y] of [
  [2, 8],
  [13, 4],
  [17, 4],
  [30, 4],
  [1, 13],
  [46, 13],
  [1, 19],
  [46, 19],
  [12, 23],
  [16, 27],
  [31, 27],
  [35, 26],
  [45, 27],
  [12, 9],
  [35, 9],
])
  add("plant", x, y);
export function replaceObjects(items: Item[]) {
  objects.length = 0;
  solid.clear();
  seats.clear();
  for (const { kind, x, y, w, h } of items) add(kind, x, y, w, h);
}
export const free = (p: Point) =>
  p.x >= 0 && p.x < 48 && p.y >= 0 && p.y < 30 && !solid.has(id(p));
export function path(start: Point, end: Point) {
  if (!free(end)) return [];
  const queue = [start],
    parents = new Map<number, Point>([[id(start), start]]);
  for (const p of queue) {
    if (id(p) === id(end)) {
      const out: Point[] = [];
      for (let q = p; id(q) !== id(start); q = parents.get(id(q))!)
        out.unshift(q);
      return out;
    }
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const q = { x: p.x + dx, y: p.y + dy };
      if (free(q) && !parents.has(id(q))) {
        queue.push(q);
        parents.set(id(q), p);
      }
    }
  }
  return [];
}
