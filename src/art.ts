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
    for (let j = 9; j < h - 7; j += 9)
      for (let i = 9; i < w - 7; i += 9) r(x + i, y + j, 2, 2, "#ffffff15");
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
    r(x - 10, y - 18, 20, 11, "#416384");
    r(x - 10, y - 18, 20, 2, "#70b4c6");
    for (let i = 0; i < 3; i++)
      r(x - 8, y - 15 + i * 3, i * 3 + 5, 1, i === 1 ? "#ffb894" : "#77ffe3");
    r(x - 9, y + 2, 18, 6, ink);
    r(x - 8, y + 3, 16, 3, "#b7cbd1");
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
    }
  for (const x of [24, 132, 292, 414, 548, 655]) {
    r(x, 6, 85, 37, ink);
    r(x + 2, 8, 81, 32, "#daf6f4");
    r(x + 4, 10, 77, 27, "#71c0df");
    for (let i = 0; i < 10; i++) {
      const h = 5 + Math.floor(random() * 13);
      r(x + 5 + i * 7, 37 - h, 7, h, "#a5d9e8");
    }
    for (const i of [6, 31, 57]) {
      r(x + i, 10, 3, 27, "#e7ffff");
      r(x + i + 4, 11, 4, 24, "#ffffff33");
    }
    r(x - 2, 39, 89, 3, light);
  }
  for (const x of [115, 239, 508, 641]) {
    r(x, 9, 9, 18, ink);
    r(x - 2, 12, 13, 10, "#ffbb68");
    r(x, 13, 9, 7, "#ffffc3");
  }
  // A wall clock and two framed mountain prints
  for (const x of [258, 490]) {
    r(x, 12, 29, 24, ink);
    r(x + 2, 14, 25, 20, "#ffe8b6");
    r(x + 4, 16, 21, 16, "#eba467");
    r(x + 7, 18, 5, 5, light);
    for (let i = 0; i < 5; i++) {
      r(x + 4 + i * 2, 30 - i * 2, 18 - i * 4, 2, "#42536a");
      r(x + 9 + i * 2, 30 - i * 2, 16 - i * 3, 2, "#2a756c");
    }
  }
  r(375, 13, 18, 24, ink);
  r(372, 16, 24, 18, ink);
  r(377, 16, 14, 18, light);
  r(375, 18, 18, 14, light);
  r(383, 19, 2, 8, ink);
  r(383, 25, 6, 2, ink);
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
    r(a + 1, b + 9, W, 10, shadow);
    if (kind === "seat") {
      r(a + 6, b + 5, 4, 10, ink);
      r(a + 1, b + 13, 14, 3, ink);
      r(a - 2, b - 4, 20, 14, ink);
      r(a, b - 2, 16, 10, "#637398");
      r(a + 1, b - 8, 14, 12, ink);
      r(a + 3, b - 6, 10, 8, "#394360");
      r(a + 3, b - 6, 10, 2, "#798db2");
    } else if (kind === "book" || kind === "kitchen") {
      r(a, b - 19, W, 34, ink);
      r(a + 2, b - 17, W - 4, 29, wood);
      for (let j = 0; j < 2; j++) {
        for (let i = 4; i < W - 6; i += 5)
          r(
            a + i,
            b - 14 + j * 14,
            4,
            10,
            ["#ed8259", "#ffc770", "#5ac6ad", "#8f88bd"][
              Math.floor(random() * 4)
            ],
          );
        r(a + 2, b - 4 + j * 14, W - 4, 2, light);
      }
      if (kind === "kitchen") {
        r(a + 5, b - 20, 30, 32, ink);
        r(a + 8, b - 17, 24, 25, "#bcc5cf");
        r(a + 11, b - 14, 18, 16, "#392e3c");
        r(a + 16, b - 5, 9, 6, "#fff3c8");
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
      const H = kind === "round" ? 18 : 31;
      r(a + 1, b + 4, W - 2, H, shadow);
      r(a, b - 5, W, H + 6, ink);
      r(a + 2, b - 3, W - 4, H + 1, wood);
      r(a + 2, b - 3, W - 4, H - 5, "#edab69");
      r(a + 2, b - 3, W - 4, 3, light);
      for (let i = 6; i < H - 5; i += 7) r(a + 2, b + i, W - 4, 1, "#d39055");
      if (kind === "desk") {
        for (const i of W >= 120 ? [24, W - 24] : [W / 2])
          monitor(a + i, b + 12);
        if (W > 100) plant(a + W / 2, b + 14);
      }
      if (kind === "counter") {
        monitor(a + 24, b + 9);
        plant(a + W - 15, b + 10);
        r(a + 46, b + 4, 18, 13, "#fff8ce");
        r(a + 48, b + 8, 12, 2, "#afaf99");
        r(a + 72, b + 4, 16, 12, "#365a65");
        r(a + 74, b + 5, 12, 7, "#89d8d3");
      }
      if (kind === "table")
        for (const i of [19, 68, 119]) {
          r(a + i, b + 3, 18, 13, "#fff6cc");
          r(a + i + 3, b + 7, 11, 2, "#90adc0");
        }
      r(a + 5, b + 6, 7, 8, ink);
      r(a + 6, b + 6, 5, 6, "#fcf1ca");
      r(a + 6, b + 6, 5, 2, wood);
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
export function avatar(
  tone: string,
  dir = 0,
  step = 0,
  sit = false,
  look = defaultLook,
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
  const top = sit ? 9 : phase === 1 ? 6 : 7;
  paint((side ? stride : shoes)[phase], 4, 26);
  const shirt = (side ? sideCoat : jacket).map((row, i) => {
    if (outfit === 0) return dir === 3 ? row.replaceAll("w", "t") : row;
    const plain = row.replaceAll("w", "t");
    return outfit === 2 && (i === 1 || i === 3)
      ? plain.replaceAll("t", "w")
      : plain;
  });
  paint(shirt, 4, top + 13);
  if (phase === 1) paint([".....kddddk....."], 4, 25);
  if (side) {
    const arm = [
      ["kttk", "kttk", "kssk", "kppk", ".kk."],
      ["..kttk", ".kttk.", "kssk..", "kppk..", ".kk..."],
      ["kttk..", ".kttk.", "..kssk", "..kppk", "...kk."],
    ];
    paint(arm[phase], phase === 1 ? 7 : 10, top + 14);
  }
  paint(side ? profile : dir === 3 ? back : front, 4, top);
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
  return canvas;
}
