import { layout, walls, type Layout } from "./layout.ts";
export function office(map: Layout = layout) {
  const objects = [...walls, ...map.items];
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 480;
  const c = canvas.getContext("2d")!;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const ink = "#292640",
    wood = "#a36046",
    light = "#ffe0a1",
    shadow = "#28204144";
  let seed = 12;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function glow(x: number, y: number, radius: number, color: string) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    c.fillStyle = gradient;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function mug(x: number, y: number, color: string) {
    r(x, y + 6, 11, 3, shadow);
    r(x + 6, y + 1, 5, 5, ink);
    r(x + 7, y + 2, 3, 3, color);
    r(x, y, 8, 8, ink);
    r(x + 1, y, 6, 6, color);
    r(x + 2, y + 1, 4, 2, "#713e35");
  }
  function cafeTable(x: number, y: number) {
    r(x + 6, y + 13, 22, 5, shadow);
    r(x + 12, y + 7, 8, 9, ink);
    r(x + 8, y + 14, 16, 3, ink);
    for (const [dy, color] of [
      [3, ink],
      [1, wood],
      [0, ink],
      [-2, light],
    ] as const) {
      for (let row = -9; row <= 9; row++) {
        const half = Math.round(15 * Math.sqrt(1 - (row / 9.5) ** 2));
        r(x + 16 - half, y + 4 + dy + row, half * 2, 1, color);
      }
    }
    r(x + 5, y + 1, 22, 1, "#da9659");
    mug(x + 7, y - 3, "#fffaf0");
    r(x + 19, y, 7, 6, "#c97942");
    r(x + 20, y, 5, 4, "#ffb956");
    r(x + 21, y + 1, 2, 2, wood);
  }
  function woodFloor() {
    for (let j = 0; j < 48; j++)
      for (let i = -1; i < 22; i++) {
        const x = i * 36 + (j % 2) * 18,
          y = j * 10;
        r(x, y, 36, 10, "#b17456");
        r(
          x + 1,
          y + 1,
          35,
          9,
          ["#d79567", "#dfa173", "#e9ae7b", "#e6a573"][
            Math.floor(random() * 4)
          ],
        );
        r(x + 1, y + 1, 35, 1, "#ffffff36");
        for (let k = 0; k < 4; k++)
          r(
            x + 2 + Math.floor(random() * 23),
            y + 3 + Math.floor(random() * 6),
            3 + Math.floor(random() * 8),
            1,
            "#96503922",
          );
      }
  }
  function rug(
    x: number,
    y: number,
    w: number,
    h: number,
    a: string,
    b: string,
  ) {
    r(x, y + 3, w, h, shadow);
    r(x, y, w, h, a);
    r(x + 3, y + 3, w - 6, h - 6, b);
    r(x + 5, y + 5, w - 10, h - 10, a);
    for (let j = 10; j < h - 8; j += 12)
      for (let i = 10; i < w - 8; i += 12) {
        r(x + i - 2, y + j, 5, 1, "#ffffff18");
        r(x + i, y + j - 2, 1, 5, "#ffffff18");
      }
    for (const edge of [x - 2, x + w])
      for (let i = 5; i < h - 4; i += 4) r(edge, y + i, 2, 2, b);
    for (const left of [x + 5, x + w - 9])
      for (const top of [y + 5, y + h - 9]) r(left, top, 4, 4, b);
  }
  function plant(x: number, y: number) {
    r(x - 9, y - 3, 20, 5, shadow);
    r(x - 7, y - 13, 14, 13, ink);
    r(x - 5, y - 11, 10, 9, "#d69872");
    r(x - 4, y - 10, 5, 7, "#ffe2ac");
    r(x - 8, y - 14, 16, 4, "#fff4d3");
    for (const [i, j] of [
      [-7, -16],
      [7, -18],
      [1, -23],
      [-6, -25],
      [6, -27],
      [0, -33],
      [0, -19],
    ]) {
      r(x + i - 4, y + j, 9, 7, "#175551");
      r(x + i - 3, y + j - 3, 7, 8, "#298060");
      r(x + i - 2, y + j - 3, 4, 5, "#66bb69");
      r(x + i - 2, y + j - 3, 3, 2, "#afe57c");
    }
  }
  function monitor(x: number, y: number) {
    r(x - 11, y - 4, 22, 6, shadow);
    r(x - 3, y - 11, 6, 9, ink);
    r(x - 7, y - 3, 14, 2, ink);
    r(x - 12, y - 20, 24, 16, ink);
    r(x - 10, y - 18, 20, 11, "#224260");
    r(x - 10, y - 18, 20, 2, "#70b4c6");
    if (x % 32 < 16) {
      for (const [i, h] of [3, 6, 4, 7].entries())
        r(x - 8 + i * 4, y - 8 - h, 3, h, i === 2 ? "#ffbd81" : "#65ebd5");
    } else {
      for (let i = 0; i < 3; i++)
        r(x - 8, y - 15 + i * 3, i * 3 + 5, 1, i === 1 ? "#ffb894" : "#77ffe3");
    }
    r(x + 7, y - 6, 2, 1, "#79ffce");
    r(x - 9, y + 2, 18, 6, ink);
    r(x - 8, y + 3, 16, 3, "#b7cbd1");
    for (let i = -6; i < 8; i += 3) r(x + i, y + 3, 1, 2, "#668193");
    r(x + 11, y + 3, 4, 5, ink);
  }
  woodFloor();
  if (map.floor === 3) {
    for (let x = 0; x < 768; x += 16)
      for (let y = 0; y < 480; y += 16) {
        r(x, y, 16, 16, "#adbab9");
        r(x, y, 15, 15, (x + y) % 32 ? "#dee5df" : "#cedbd6");
      }
  } else if (map.floor)
    r(0, 0, 768, 480, map.floor === 1 ? "#fff2c68c" : "#351c3288");
  const [wall, trim] = [
    ["#51506a", "#8d889d"],
    ["#2a5674", "#6fb5cf"],
    ["#9b5040", "#df9265"],
    ["#436858", "#93b69c"],
  ][map.wall];

  rug(58, 60, 140, 82, "#965366", "#ffb18a");
  rug(282, 53, 203, 93, "#4b7695", "#8bcac5");
  rug(529, 53, 211, 91, "#75709a", "#b3add5");
  for (const x of [34, 419]) rug(x, 212, 315, 90, "#568887", "#a3cdc0");
  rug(566, 377, 144, 80, "#bc6857", "#ffd580");
  rug(308, 360, 152, 40, "#336368", "#78b5a0");
  for (const x of [322, 436]) {
    r(x, 377, 10, 4, "#9bd5b3");
    r(x + 3, 374, 4, 10, "#9bd5b3");
  }
  c.fillStyle = "#eff4cd";
  c.font = "bold 14px monospace";
  c.fillText("MEDSAFE", 355, 384);
  for (let i = 1; i < 14; i++)
    for (let j = 22; j < 29; j++)
      r(i * 16, j * 16, 16, 16, (i + j) % 2 ? "#f4cf9b" : "#d6a47b");
  // Daylight stays beneath furniture, including pieces moved in the editor.
  const windows = [24, 132, 289, 414, 548, 655];
  for (const x of windows) {
    for (let i = 0; i < 54; i++) {
      const offset = Math.floor(i / 3);
      for (const pane of [0, 26, 52])
        r(x + 6 + pane + offset, 48 + i, 22, 1, "#fff9ce21");
    }
    glow(x + 42, 49, 72, "#fff6ba40");
  }
  // Inlaid thresholds follow the five openings in the fixed partitions.
  for (const [x, y, w, accent] of [
    [96, 160, 64, "#ffac93"],
    [352, 160, 64, "#86e5ed"],
    [608, 160, 64, "#d3baff"],
    [96, 336, 48, "#ffe092"],
    [608, 336, 64, "#ffad80"],
  ] as const) {
    r(x, y + 4, w, 8, "#442d423d");
    r(x, y + 5, w, 2, accent);
    for (const side of [x, x + w - 5]) {
      r(side, y, 5, 16, ink);
      r(side + 1, y + 2, 3, 9, accent);
    }
  }
  for (const { kind, x, y, w, h } of objects)
    if (kind === "wall") {
      const a = x * 16,
        b = y * 16,
        W = w * 16,
        H = h * 16;
      r(a + 3, b + 5, W, H, shadow);
      r(a, b, W, H, ink);
      r(a + 2, b + 2, W - 4, H - 6, wall);
      r(a + 2, b + 2, W - 4, 4, trim);
      r(a + 2, b + H - 5, W - 4, 2, "#373651");
      if (W > H) {
        for (let i = 32; i < W - 4; i += 32) {
          r(a + i, b + 2, 1, H - 6, shadow);
          r(a + i + 1, b + 2, 1, H - 6, "#ffffff25");
        }
      } else {
        r(a + 3, b + 6, 2, H - 12, trim);
        for (let i = 24; i < H - 4; i += 32) r(a + 2, b + i, W - 4, 2, shadow);
      }
    }
  for (const x of windows) {
    r(x, 6, 85, 37, ink);
    r(x + 2, 8, 81, 32, "#daf6f4");
    r(x + 4, 10, 77, 27, "#71c0df");
    r(x + 4, 21, 77, 16, "#9de2ed");
    r(x + 13, 15, 15, 3, "#e0fcff");
    r(x + 18, 13, 7, 2, "#e0fcff");
    for (let i = 0; i < 10; i++) {
      const h = 5 + Math.floor(random() * 13);
      const left = x + 5 + i * 7;
      r(left, 37 - h, 7, h, i % 2 ? "#6195ba" : "#80b5cb");
      for (let j = 2; j < h; j += 4) r(left + 2, 37 - h + j, 3, 1, "#d4fafa");
    }
    for (const i of [6, 31, 57]) {
      r(x + i, 10, 3, 27, "#e7ffff");
      r(x + i + 4, 11, 4, 24, "#ffffff33");
    }
    r(x - 2, 39, 89, 3, light);
    r(x - 2, 42, 89, 2, wood);
  }
  for (const x of [115, 239, 534, 641]) {
    r(x, 9, 9, 18, ink);
    r(x - 2, 12, 13, 10, "#ffbb68");
    r(x, 13, 9, 7, "#ffffc3");
    glow(x + 4, 17, 22, "#ffcb6166");
  }
  // A wall clock and two framed mountain prints
  for (const x of [258, 501]) {
    r(x, 12, 29, 24, ink);
    r(x + 2, 14, 25, 20, "#ffe8b6");
    r(x + 4, 16, 21, 16, "#eba467");
    r(x + 7, 18, 5, 5, light);
    for (let i = 0; i < 5; i++) {
      r(x + 4 + i * 2, 30 - i * 2, 18 - i * 4, 2, "#42536a");
      r(x + 9 + i * 2, 30 - i * 2, 16 - i * 3, 2, "#2a756c");
    }
  }
  r(385, 13, 18, 24, ink);
  r(382, 16, 24, 18, ink);
  r(387, 16, 14, 18, light);
  r(385, 18, 18, 14, light);
  r(393, 19, 2, 8, ink);
  r(393, 25, 6, 2, ink);
  // Recessed lights along the two corridors.
  for (const [x, y] of [
    [40, 160],
    [232, 160],
    [520, 160],
    [712, 160],
    [184, 336],
    [568, 336],
  ]) {
    r(x - 9, y + 8, 18, 7, ink);
    r(x - 7, y + 10, 14, 3, "#fff3c1");
    glow(x, y + 14, 26, "#ffda8159");
  }
  for (const { kind, x, y, w } of [...objects].sort((a, b) => a.y - b.y)) {
    const a = x * 16,
      b = y * 16,
      W = w * 16;
    if (kind === "wall") continue;
    if (kind === "vase") {
      r(a + 2, b + 3, 12, 12, ink);
      r(a + 4, b + 4, 8, 9, "#95d8e2");
      r(a + 6, b - 9, 4, 13, "#287854");
      for (const [x, y] of [
        [0, -7],
        [9, -6],
        [4, -14],
      ]) {
        r(a + x, b + y, 7, 7, "#df467d");
        r(a + x + 2, b + y + 2, 3, 3, "#ffe09a");
      }
      continue;
    }
    if (kind === "plant") {
      plant(a + 8, b + 14);
      continue;
    }
    if (kind === "round") {
      cafeTable(a, b);
      continue;
    }
    r(a + 1, b + 9, W, 10, shadow);
    if (kind === "seat") {
      r(a + 6, b + 5, 4, 10, ink);
      r(a + 1, b + 13, 14, 3, ink);
      r(a - 2, b - 4, 20, 14, ink);
      const fabric =
        b < 160
          ? a < 240
            ? "#ce7268"
            : a < 512
              ? "#588eb7"
              : "#9080c4"
          : b > 336
            ? "#ce8350"
            : "#45958e";
      r(a, b - 2, 16, 10, fabric);
      r(a, b + 6, 16, 2, "#ffffff48");
      r(a + 1, b - 8, 14, 12, ink);
      r(a + 3, b - 6, 10, 8, "#394360");
      r(a + 3, b - 6, 10, 2, fabric);
      r(a + 5, b - 2, 6, 1, "#8096ae");
    } else if (kind === "book" || kind === "kitchen") {
      r(a, b - 19, W, 34, ink);
      r(a + 2, b - 17, W - 4, 29, wood);
      for (let j = 0; j < 2; j++) {
        for (let i = 4; i < W - 6; i += 5) {
          const height = 7 + ((i + j + x) % 4);
          r(
            a + i,
            b - 4 - height + j * 14,
            4,
            height,
            ["#ed8259", "#ffc770", "#5ac6ad", "#8f88bd"][
              Math.floor(random() * 4)
            ],
          );
          r(a + i, b - 7 + j * 14, 4, 1, "#fff2c7aa");
        }
        r(a + 2, b - 4 + j * 14, W - 4, 2, light);
      }
      if (kind === "kitchen") {
        r(a + 34, b - 17, W - 36, 29, "#729495");
        r(a + 34, b - 5, W - 36, 3, light);
        r(a + 48, b - 2, 2, 14, ink);
        for (const i of [43, 53]) r(a + i, b + 1, 2, 4, light);
        mug(a + 37, b - 13, "#f3fff3");
        mug(a + 50, b - 13, "#ffad6e");
        r(a + 5, b - 20, 30, 32, ink);
        r(a + 8, b - 17, 24, 25, "#bcc5cf");
        r(a + 11, b - 14, 18, 16, "#392e3c");
        r(a + 16, b - 5, 9, 6, "#fff3c8");
        r(a + 13, b + 4, 14, 2, ink);
        r(a + 18, b - 13, 4, 4, "#afc6d4");
        r(a + 25, b - 18, 3, 2, "#76ffbb");
      }
    } else if (kind === "sofa") {
      r(a, b - 16, W, 35, ink);
      r(a + 2, b - 14, W - 4, 31, "#aa4c4a");
      for (let i = 6; i < W - 6; i += 28) {
        r(a + i, b - 12, 26, 15, "#ed8760");
        r(a + i, b + 4, 26, 8, "#ffb270");
      }
      for (let i of [2, W - 10]) r(a + i, b - 5, 8, 17, "#ffcc89");
      for (let i of [12, 70]) {
        r(a + i, b - 8, 14, 13, "#953a45");
        r(a + i, b - 9, 13, 12, "#507e89");
        r(a + i + 2, b - 7, 9, 8, "#77b8ad");
      }
    } else {
      r(a + 1, b + 4, W - 2, 31, shadow);
      r(a, b - 5, W, 37, ink);
      r(a + 2, b - 3, W - 4, 32, wood);
      r(a + 2, b - 3, W - 4, 26, "#edab69");
      r(a + 2, b - 3, W - 4, 3, light);
      for (let i = 6; i < 26; i += 7) r(a + 2, b + i, W - 4, 1, "#d39055");
      if (kind === "desk") {
        for (const i of W >= 120 ? [24, W - 24] : [W / 2]) {
          r(a + i - 17, b + 4, 35, 18, "#805342");
          r(a + i - 16, b + 5, 33, 16, "#526374");
          monitor(a + i, b + 12);
        }
        if (W > 100) plant(a + W / 2, b + 14);
        else {
          r(a + W - 21, b + 4, 14, 17, ink);
          r(a + W - 20, b + 5, 12, 15, "#599d9c");
          r(a + W - 18, b + 7, 8, 3, light);
        }
        mug(a + (W > 100 ? 44 : 7), b + 9, "#fff4ca");
      }
      if (kind === "counter") {
        monitor(a + 24, b + 9);
        plant(a + W - 15, b + 10);
        r(a + 46, b + 4, 18, 13, "#fff8ce");
        r(a + 48, b + 8, 12, 2, "#afaf99");
        r(a + 72, b + 4, 16, 12, "#365a65");
        r(a + 74, b + 5, 12, 7, "#89d8d3");
      }
      if (kind === "table") {
        for (const i of [19, 68, 119]) {
          r(a + i, b + 3, 18, 13, "#fff6cc");
          r(a + i + 3, b + 7, 11, 2, "#90adc0");
          r(a + i + 3, b + 11, 8, 1, "#90adc0");
          mug(a + i + 21, b + 7, "#8ad7d0");
        }
      }
    }
  }
  return canvas;
}
// Each head has its own silhouette. Left is the exact mirror of right.
const front = [
  ".....kkkkkk.....",
  "...kkllllhhkk...",
  "..khlllhhhhhhk..",
  ".khllhhhhhhhhhk.",
  ".khhhhhhhhhhhhk.",
  ".khhhkkhhkkhhhk.",
  ".khhksskksskhhk.",
  ".khksssssssskhk.",
  ".kssskksskksssk.",
  ".kpsskksskksspk.",
  "..kpsssssssspk..",
  "...kkppssppkk...",
  ".....kkkkkk.....",
];
const profile = [
  ".....kkkkkk.....",
  "...kkllllhhkk...",
  "..khlllhhhhhhk..",
  ".khllhhhhhhhhhk.",
  ".khhhhhhhhhhhhk.",
  ".khhhhhhhkkkkkk.",
  ".khhhhkhhksssk..",
  ".khhhkskksssssk.",
  ".khhhkpsssskksk.",
  ".khhhhksssskkssk",
  "..khhhkpssssspk.",
  "...kkkkppssskk..",
  "......kkkkkk....",
];
const back = [
  ".....kkkkkk.....",
  "...kkhhhhhhkk...",
  "..khhllllllhhk..",
  ".khhllhhhhllhhk.",
  ".khhhhhhhhhhhhk.",
  ".khhhhhhhhhhhhk.",
  ".khhhhhhhhhhhhk.",
  ".khhhhhhhhhhhhk.",
  ".khhhhhhhhhhhhk.",
  ".kkhhhhhhhhhhkk.",
  "..kkhhkhhkhhkk..",
  "...kkkkkkkkkk...",
  ".....kddddk.....",
];
const jacket = [
  "...ktttwwtttk...",
  "..kttttwwttttk..",
  "..kttktwwtkttk..",
  "..kssktwwtkssk..",
  "..kppkttttkppk..",
  "...kkkddddkkk...",
];
const sideCoat = [
  "....ktttttk.....",
  "....ktttttwk....",
  "....ktttttwk....",
  "....ktttttwk....",
  "....kttttttk....",
  "....kkddddkk....",
];
const stride = [
  [
    ".....kddddk.....",
    ".....kddddk.....",
    ".....kwwwwwk....",
    ".....kkkkkkk....",
  ],
  [
    "....kddkkddk....",
    "...kddk..kddk...",
    "..kwwk....kwwwk.",
    "..kkkk....kkkkk.",
  ],
  [
    ".....kddkddk....",
    "....kddkkddk....",
    "...kwwk.kwwwk...",
    "...kkkk.kkkkk...",
  ],
];
const shoes = [
  [
    "....kddkkddk....",
    "....kddkkddk....",
    "...kwwwkkwwwk...",
    "...kkkkkkkkkk...",
  ],
  [
    "....kddkkddk....",
    "...kwwwkkddk....",
    "...kkkkkkwwwk...",
    "........kkkkk...",
  ],
  [
    "....kddkkddk....",
    "....kddkkwwwk...",
    "...kwwwkkkkkk...",
    "...kkkkk........",
  ],
];
import { skins, dyes, defaultLook, validLook } from "./look.ts";
export type Pose =
  | "rest"
  | "blink"
  | "inhale"
  | "wave"
  | "raise"
  | "clap"
  | "open"
  | "cheer"
  | "like"
  | "heart";

export function avatar(
  tone: string,
  dir = 0,
  step = 0,
  sit = false,
  look = defaultLook,
  pose: Pose = "rest",
) {
  const [skin, dye, hair, outfit, glasses, hat] = [
    ...(validLook(look) ? look : defaultLook),
  ].map(Number);
  const canvas = document.createElement("canvas");
  canvas.width = 24;
  canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  const colors: Record<string, string> = {
    k: "#211d34",
    h: dyes[dye][0],
    l: dyes[dye][1],
    s: skins[skin][0],
    p: skins[skin][1],
    g: "#82d8ed",
    t: tone,
    w: "#fff5e4",
    d: "#455074",
    r: "#ff507d",
  };
  function paint(rows: string[], x: number, y: number) {
    rows.forEach((row, j) =>
      [...row].forEach((v, i) => {
        if (v === ".") return;
        ctx.fillStyle = colors[v];
        ctx.fillRect(dir === 2 ? 23 - x - i : x + i, y + j, 1, 1);
      }),
    );
  }
  const side = dir === 1 || dir === 2;
  const phase = sit ? 0 : step;
  const top = (sit ? 9 : phase === 1 ? 6 : 7) - (pose === "inhale" ? 1 : 0);
  if (sit) {
    if (side)
      paint(
        ["kkkkkkkkk.", "kdddddddk.", ".kkkkkddk.", ".....kwwwk", ".....kkkkk"],
        9,
        26,
      );
    else
      paint(
        [".kkkkkkkkkk.", ".kdddkkdddk.", "kwwwk..kwwwk", "kkkkk..kkkkk"],
        6,
        27,
      );
  } else paint((side ? stride : shoes)[phase], 4, 26);
  const shirt = (side ? sideCoat : jacket).map((row, i) => {
    if (outfit === 0) return dir === 3 ? row.replaceAll("w", "t") : row;
    const plain = row.replaceAll("w", "t");
    return outfit === 2 && (i === 1 || i === 3)
      ? plain.replaceAll("t", "w")
      : plain;
  });
  const gesturing = !["rest", "blink", "inhale"].includes(pose);
  if (gesturing) {
    // Replace the hanging sleeves so the raised hands share the same shoulders.
    paint(
      shirt.map((row) => "k" + row.slice(6, 10) + "k"),
      9,
      top + 13,
    );
  } else paint(shirt, 4, top + 13);
  if (phase === 1 || pose === "inhale")
    paint([".....kddddk....."], 4, top + 19);
  if (side) {
    const arm = [
      ["kttk", "kttk", "kssk", "kppk", ".kk."],
      ["..kttk", ".kttk.", "kssk..", "kppk..", ".kk..."],
      ["kttk..", ".kttk.", "..kssk", "..kppk", "...kk."],
    ];
    paint(arm[phase], phase === 1 ? 7 : 10, top + 14);
  }
  paint(side ? profile : dir === 3 ? back : front, 4, top);
  if (pose === "blink" && dir !== 3) {
    if (side) paint(["ss"], 15, top + 8);
    else paint(["ss..ss"], 9, top + 8);
  }
  if (hair === 1) {
    paint(
      [
        "...kkk..kkk..kkk...",
        "..kllhkkllhkkhhhk..",
        ".klhhhhhhhhhhhhhhk.",
        ".khhlhhhhhlhhhhhhk.",
        ".khhhhhhhhhhhhhhhk.",
        "..khhkhhhhkhhhkhk..",
      ],
      2,
      top - 2,
    );
  } else if (hair === 2) {
    const lock = [
      "khhk",
      "klhk",
      "klhk",
      "khhk",
      "khhk",
      "khhk",
      "khhk",
      ".khk",
      ".kk.",
    ];
    paint(lock, 4, top + 7);
    if (!side)
      paint(
        lock.map((r) => [...r].reverse().join("")),
        16,
        top + 7,
      );
    if (dir === 3)
      paint(
        [
          "khhhhhhhhhhhhk",
          "khhhlhhhhhlhhk",
          "khhhlhhhhhlhhk",
          "khhhhhhhhhhhhk",
          ".kkhhkkhhkkhk.",
          "...kk..kk..k..",
        ],
        5,
        top + 10,
      );
  } else if (hair === 3 && (!hat || side || dir === 3)) {
    paint(
      ["..kkkk..", ".klhhhk.", "klhhhhhk", "khhhhhhk", ".khhhhk.", "..kttk.."],
      side ? 1 : 8,
      side ? top : hat ? top + 5 : top - 5,
    );
  }
  if (glasses && dir !== 3) {
    const frames = side
      ? [
          ".....kkkkkkkkkk",
          ".........kg..k.",
          ".........k...k.",
          "..........kkk..",
        ]
      : [
          "..kkkkkkkkkkkk..",
          "...kg..kkg..k...",
          "...k...kk...k...",
          "....kkk..kkk....",
        ];
    paint(
      glasses === 2
        ? frames.map((r, i) =>
            i === 1
              ? r.replaceAll("g..", "gdd")
              : i === 2
                ? r.replaceAll("k...k", "kdddk")
                : r,
          )
        : frames,
      4,
      top + 7,
    );
  }
  if (hat === 1) {
    paint(
      [
        ".....kkkkkk.....",
        "...kkttttttkk...",
        "..ktttwttttttk..",
        ".kttttwtttttttk.",
        ".kttttwtttttttk.",
        ".kkkkkkkkkkkkkk.",
      ],
      4,
      top - 2,
    );
    if (side) paint(["kkkkkkkkkkk", "ktttttttttk", ".kkkkkkkkkk"], 12, top + 2);
    else if (dir === 0)
      paint(
        [".kkkkkkkkkkkkkk.", "kttttttttttttttk", ".kkkkkkkkkkkkkk."],
        4,
        top + 2,
      );
    else paint(["kddddk", "kkkkkk"], 9, top + 2);
  } else if (hat === 2) {
    paint(
      [
        ".......kkkk.......",
        "......kwwwwk......",
        ".....kkwwwwkk.....",
        "...kkttkkkkttkk...",
        "..kttttttttttttk..",
        ".kttwtttttttttttk.",
        ".kttwtttttttttttk.",
        "kkkkkkkkkkkkkkkkkk",
        "kwtwtwtwtwtwtwtwtk",
        "kkkkkkkkkkkkkkkkkk",
      ],
      3,
      top - 5,
    );
  }
  if (gesturing) {
    const arm = (right: boolean, rows: string[], x: number, y: number) => {
      if (right)
        paint(
          rows.map((row) => [...row].reverse().join("")),
          24 - x - rows[0].length,
          top + y,
        );
      else paint(rows, x, top + y);
    };
    for (const right of [false, true]) {
      if (pose === "clap" || pose === "open" || pose === "heart") {
        arm(right, [".kkkk.", "kttttk", "kttttk", ".kkkk."], 6, 13);
        const x = pose === "open" ? 5 : 8;
        arm(
          right,
          [".kk.", "kssk", "kpsk", ".kk."],
          x,
          pose === "heart" ? 13 : 11,
        );
      } else if (right && pose !== "cheer") {
        arm(right, ["kttk", "kttk", "kssk", "kppk", ".kk."], 6, 14);
      } else {
        arm(right, ["..kkkkk", ".kttttk", "ktttkk.", ".kkk..."], 3, 13);
        if (pose === "like")
          arm(
            right,
            ["...kk.", "...ksk", ".kkksk", "kssssk", "kpppk.", ".kkk.."],
            2,
            10,
          );
        else
          arm(
            right,
            [".kkk.", "ksssk", "ksssk", "kpppk", ".ktk.", ".ktk.", "..kk."],
            pose === "wave" ? 0 : 3,
            pose === "wave" ? 10 : 8,
          );
      }
    }
    if (pose === "heart")
      paint(
        [".rr..rr.", "rrrrrrrr", ".rrrrrr.", "..rrrr..", "...rr..."],
        8,
        top + 12,
      );
  }
  return canvas;
}
