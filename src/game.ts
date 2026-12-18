import Phaser from "phaser";
import { office, avatar } from "./art";
import { type Point, rooms, id, free, path, seats, locationAt } from "./map";
export type Options = {
  zoom: number;
  tone: string;
  paused: boolean;
  go: number | null;
  labels: boolean;
};
export function start(
  node: HTMLDivElement,
  opt: Options,
  onMove: (room: number, sit: boolean) => void,
) {
  let pos: Point = { x: 24, y: 16 },
    target = pos,
    route: Point[] = [],
    t = 1,
    dir = 0,
    sit = false,
    skin = "",
    last = "",
    camX = 392,
    camY = 264;
  const keys = new Set<string>();
  const directions: Record<string, number[]> = {
    s: [0, 1, 0],
    d: [1, 0, 1],
    a: [-1, 0, 2],
    w: [0, -1, 3],
  };
  const key = (e: KeyboardEvent) =>
    ({ ArrowUp: "w", ArrowDown: "s", ArrowLeft: "a", ArrowRight: "d" })[
      e.key
    ] || e.key.toLowerCase();
  function down(e: KeyboardEvent) {
    if (opt.paused || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = key(e);
    if (Object.hasOwn(directions, k)) {
      keys.add(k);
      route = [];
      e.preventDefault();
    }
    if (k === "e" && !e.repeat && t === 1 && seats.has(id(pos))) {
      sit = !sit;
      onMove(locationAt(pos), sit);
    }
  }
  const up = (e: KeyboardEvent) => keys.delete(key(e)),
    blur = () => keys.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);
  const name = document.getElementById("tag")!;
  const labels = Array.from(document.querySelectorAll<HTMLElement>(".place"));
  const center = (p: Point) => [p.x * 16 + 8, p.y * 16 + 8];
  class Office extends Phaser.Scene {
    player!: Phaser.GameObjects.Image;
    trail!: Phaser.GameObjects.Graphics;
    create() {
      this.textures.addCanvas("office", office());
      this.add.image(0, 0, "office").setOrigin(0);
      this.trail = this.add.graphics();
      this.player = this.add.image(0, 0, "__DEFAULT").setOrigin(0.5, 1);
      this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
        if (opt.paused) return;
        const point = this.cameras.main.getWorldPoint(p.x, p.y);
        const q = { x: Math.floor(point.x / 16), y: Math.floor(point.y / 16) };
        if (free(q)) route = path(target, q);
      });
    }
    update(time: number, dt: number) {
      if (opt.paused) keys.clear();
      if (opt.go !== null) {
        const [, x, y] = rooms[opt.go];
        route = path(target, { x, y });
        opt.go = null;
      }
      if (t === 1 && !opt.paused) {
        const k = Array.from(keys).pop();
        let q = route.shift();
        if (k) {
          const [x, y] = directions[k];
          q = { x: pos.x + x, y: pos.y + y };
        }
        if (q && free(q)) {
          dir = q.y < pos.y ? 3 : q.y > pos.y ? 0 : q.x > pos.x ? 1 : 2;
          target = q;
          t = 0;
          if (sit) {
            sit = false;
            onMove(locationAt(pos), false);
          }
        }
      }
      if (t < 1 && !opt.paused) {
        t = Math.min(1, t + dt / 125);
        if (t === 1) {
          pos = target;
          sit = seats.has(id(pos)) && !route.length && !keys.size;
          onMove(locationAt(pos), sit);
        }
      }
      const x = (pos.x + (target.x - pos.x) * t) * 16 + 8,
        y = (pos.y + (target.y - pos.y) * t) * 16 + 8;
      const step = t < 1 ? 1 + (Math.floor(time / 125) % 2) : 0;
      const cam = this.cameras.main,
        { width: w, height: h } = cam;
      const base = Math.min((w - 36) / 768, (h - 32) / 480);
      const zoom = Math.max(base, Math.min(1.18, (h - 4) / 290)) * opt.zoom;
      const clamp = (n: number, a: number, b: number) =>
        a > b ? (a + b) / 2 : Math.max(a, Math.min(n, b));
      const cx = clamp(x, w / (2 * zoom), 768 - w / (2 * zoom)),
        cy = clamp(y, h / (2 * zoom), 480 - h / (2 * zoom));
      camX += (cx - camX) * 0.25;
      camY += (cy - camY) * 0.25;
      cam.setZoom(zoom).centerOn(camX, camY);
      const g = this.trail.clear();
      g.fillStyle(0x1d1b39, 0.38).fillEllipse(x, y + 4, 23, 8);
      g.lineStyle(1.5, 0x75ffce).strokeEllipse(x, y + 4, 23, 8);
      for (const q of route) {
        const [a, b] = center(q);
        g.fillStyle(0xffffff, 0.8).fillCircle(a, b, 2);
      }
      const pointer = this.input.activePointer;
      const m = cam.getWorldPoint(pointer.x, pointer.y);
      const hover = { x: Math.floor(m.x / 16), y: Math.floor(m.y / 16) };
      if (free(hover) && !opt.paused)
        g.lineStyle(1, 0xffffff, 0.8).strokeRect(
          hover.x * 16,
          hover.y * 16,
          16,
          16,
        );
      if (skin !== opt.tone) {
        skin = opt.tone;
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++)
            if (!this.textures.exists(skin + i + j))
              this.textures.addCanvas(
                skin + i + j,
                avatar(skin, i, j % 3, j === 3),
              );
      }
      const frame = skin + dir + (sit ? 3 : step);
      if (frame !== last) {
        last = frame;
        this.player.setTexture(frame);
      }
      this.player.setPosition(x, y + 7).setScale(1.48);
      const place = (el: HTMLElement, a: number, b: number) => {
        el.style.left = w / 2 + (a - camX) * zoom + "px";
        el.style.top = h / 2 + (b - camY) * zoom + "px";
      };
      place(name, x, y - 34);
      name.style.top = Math.max(34, parseFloat(name.style.top)) + "px";
      labels.forEach((label, i) => {
        const [a, b] = [
          [128, 155],
          [384, 155],
          [640, 155],
          [0, 0],
          [120, 350],
          [384, 464],
          [642, 350],
        ][i];
        label.hidden =
          !opt.labels ||
          i === 3 ||
          (Math.abs(a - x) < 60 && Math.abs(b - y) < 50);
        place(label, a, b);
      });
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: node,
    transparent: true,
    pixelArt: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: node.clientWidth,
      height: node.clientHeight,
    },
    scene: Office,
    banner: false,
    audio: { noAudio: true },
  });
  return () => {
    game.destroy(true);
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", blur);
  };
}
