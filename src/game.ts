import Phaser from "phaser";
import { applyLayout, layout, type Layout } from "./layout";
import { office, avatar } from "./art";
import { type Point, rooms, id, free, path, seats, locationAt } from "./map";
export const states = ["Disponível", "Ausente", "Ocupado", "Em reunião"];
export const dot = (state: string) =>
  ["#6cf1cc", "#ffcb56", "#ff7382", "#bc9afa"][states.indexOf(state)] ||
  "#8492a6";
export type Peer = Point & {
  note?: string;
  state: string;
  uid: string;
  name: string;
  look: string;
  tone: string;
  dir: number;
  sit: boolean;
};
export type Options = {
  layoutEvent?: (data: {
    layout?: Layout;
    layoutError?: string;
    saved?: boolean;
  }) => void;
  chat?: (data: import("./chat").ChatEvent) => void;
  meeting?: (data: import("./meetings").MeetingEvent) => void;
  voice?: (message: import("./voice").VoiceMessage) => void;
  roster?: (players: Peer[], self: string) => void;
  offline?: (people: Pick<Peer, "name" | "tone" | "look">[]) => void;
  select?: (uid: string) => void;
  message?: (msg: string) => void;
  emit?: (msg: object) => void;
  action?: { uid: string; walk: boolean };
  zoom: number;
  look: string;
  tone: string;
  paused: boolean;
  go: number | null;
  labels: boolean;
};
export function start(
  node: HTMLDivElement,
  opt: Options,
  onMove: (room: number, sit: boolean) => void,
  status?: (label: string) => void,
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
  let focus = "",
    until = 0,
    lastInput = -Infinity,
    manual = "Disponível";
  opt.emit = (msg: object) => {
    if ("type" in msg && msg.type === "state" && "value" in msg)
      manual = String(msg.value);
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
  };
  function activity() {
    const now = performance.now();
    if (ready && status && now - lastInput >= 1000) {
      lastInput = now;
      opt.emit?.({ type: "active" });
    }
  }
  const events = ["keydown", "pointerdown", "pointermove", "wheel"];
  events.forEach((event) =>
    window.addEventListener(event, activity, { passive: true }),
  );
  let socket: WebSocket | undefined,
    retry = 0,
    disposed = false,
    ready = !status,
    uid = "",
    peers: Peer[] = [];
  const actors = new Map<
    string,
    { image: Phaser.GameObjects.Image; label: HTMLDivElement }
  >();
  function connect() {
    if (disposed) return;
    const ws = new WebSocket(
      new URL("/api/office", location.href.replace(/^http/, "ws")),
    );
    socket = ws;
    ws.onmessage = (e) => {
      if (disposed) return;
      const data = JSON.parse(e.data);
      if (
        data.rooms ||
        data.door ||
        data.pass ||
        data.requests ||
        data.roomMessage
      )
        opt.meeting?.(data);
      if (data.roomMessage) opt.message?.(data.roomMessage);
      if (data.layout) applyLayout(data.layout);
      if (data.layout || data.layoutError) opt.layoutEvent?.(data);
      if (data.chat) opt.chat?.(data.chat);
      if (data.voice) opt.voice?.(data.voice);
      if (data.offline) opt.offline?.(data.offline);
      if (data.reaction)
        opt.message?.(data.from + "  " + data.reaction + "  →  " + data.to);
      if (data.self) {
        keys.clear();
        if (!ready) opt.emit?.({ type: "state", value: manual });
        const p: Peer = data.self;
        uid = p.uid;
        ready = true;
        pos = target = { x: p.x, y: p.y };
        t = 1;
        route = [];
        dir = p.dir;
        sit = p.sit;
        onMove(locationAt(pos), sit);
      }
      if (data.players) {
        opt.roster?.(data.players, uid);
        peers = data.players.filter((p: Peer) => p.uid !== uid);
        status?.(data.players.length + " online");
      }
    };
    ws.onclose = (e) => {
      if (disposed) return;
      ready = false;
      opt.layoutEvent?.({ layoutError: "Desconectado" });
      opt.chat?.({ reset: true });
      opt.voice?.({ event: "end", reason: "Conexão interrompida" });
      keys.clear();
      peers = [];
      opt.roster?.([], "");
      opt.offline?.([]);
      if (e.code === 4001) {
        status?.("Outra aba ativa");
        return;
      }
      if (e.code === 4009) {
        status?.("Escritório lotado");
        return;
      }
      if (e.code === 4003) {
        location.reload();
        return;
      }
      status?.("Reconectando…");
      retry = window.setTimeout(connect, 1500);
    };
  }
  if (status) connect();
  function send(q: Point, seated = false) {
    if (socket?.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify({ x: q.x, y: q.y, sit: seated }));
  }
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
    if (
      !ready ||
      opt.paused ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.target instanceof HTMLInputElement
    )
      return;
    const k = key(e);
    if (Object.hasOwn(directions, k)) {
      focus = "";
      keys.add(k);
      route = [];
      e.preventDefault();
    }
    if (k === "e" && !e.repeat && t === 1 && seats.has(id(pos))) {
      sit = !sit;
      send(pos, sit);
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
    background!: HTMLCanvasElement;
    mapVersion = -1;
    player!: Phaser.GameObjects.Image;
    trail!: Phaser.GameObjects.Graphics;
    create() {
      this.background = office();
      this.mapVersion = layout.version;
      this.textures.addCanvas("office", this.background);
      this.add.image(0, 0, "office").setOrigin(0);
      this.trail = this.add.graphics();
      this.player = this.add.image(0, 0, "__DEFAULT").setOrigin(0.5, 1);
      this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
        if (!ready || opt.paused) return;
        const point = this.cameras.main.getWorldPoint(p.x, p.y);
        focus = "";
        for (const [key, a] of actors) {
          if (
            Math.abs(point.x - a.image.x) <= 12 &&
            point.y <= a.image.y &&
            point.y >= a.image.y - 37
          ) {
            opt.select?.(key);
            return;
          }
        }
        const q = { x: Math.floor(point.x / 16), y: Math.floor(point.y / 16) };
        if (free(q)) route = path(target, q);
      });
    }
    update(time: number, dt: number) {
      if (this.mapVersion !== layout.version) {
        this.mapVersion = layout.version;
        this.background.getContext("2d")!.drawImage(office(), 0, 0);
      }
      if (opt.paused) keys.clear();
      if (opt.action) {
        const { uid: key, walk } = opt.action;
        opt.action = undefined;
        const person = peers.find((p) => p.uid === key);
        if (person) {
          focus = walk ? "" : key;
          until = time + 4000;
          route = [];
          if (walk) {
            const dest = path(target, person);
            route = dest.slice(0, -1);
          }
        }
      }
      if (opt.go !== null) {
        focus = "";
        const [, x, y] = rooms[opt.go];
        route = path(target, { x, y });
        opt.go = null;
      }
      if (ready && t === 1 && !opt.paused) {
        const k = Array.from(keys).pop();
        let q = route.shift();
        if (k) {
          const [x, y] = directions[k];
          q = { x: pos.x + x, y: pos.y + y };
        }
        if (q && free(q)) {
          dir = q.y < pos.y ? 3 : q.y > pos.y ? 0 : q.x > pos.x ? 1 : 2;
          target = q;
          send(q);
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
          if (sit) send(pos, true);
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
      const located =
        time < until ? peers.find((p) => p.uid === focus) : undefined;
      const [lookX, lookY] = located ? center(located) : [x, y];
      const cx = clamp(lookX, w / (2 * zoom), 768 - w / (2 * zoom)),
        cy = clamp(lookY, h / (2 * zoom), 480 - h / (2 * zoom));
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
      if (skin !== opt.tone + opt.look) {
        skin = opt.tone + opt.look;
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++)
            if (!this.textures.exists(skin + i + j))
              this.textures.addCanvas(
                skin + i + j,
                avatar(opt.tone, i, j % 3, j === 3, opt.look),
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
      this.player.setDepth(y + 1);
      for (const [key, a] of actors)
        if (!peers.some((p) => p.uid === key)) {
          a.image.destroy();
          a.label.remove();
          actors.delete(key);
        }
      for (const p of peers) {
        const [px, py] = center(p);
        let a = actors.get(p.uid);
        if (!a) {
          const label = document.createElement("div");
          label.className = "peer";
          label.onclick = () => opt.select?.(p.uid);
          node.appendChild(label);
          a = {
            image: this.add
              .image(px, py + 7, "__DEFAULT")
              .setOrigin(0.5, 1)
              .setScale(1.48),
            label,
          };
          actors.set(p.uid, a);
        }
        const dx = px - a.image.x,
          dy = py + 7 - a.image.y;
        const distance = Math.hypot(dx, dy);
        const progress = Math.min(1, (dt * 0.15) / (distance || 1));
        const ax = a.image.x + dx * progress,
          ay = a.image.y + dy * progress;
        const gait = p.sit
          ? 3
          : distance > 1
            ? 1 + (Math.floor(time / 125) % 2)
            : 0;
        const texture = p.tone + p.look + p.dir + gait;
        if (!this.textures.exists(texture))
          this.textures.addCanvas(
            texture,
            avatar(p.tone, p.dir, gait % 3, p.sit, p.look),
          );
        const overlap = Math.abs(ax - x) < 15 && Math.abs(ay - y - 7) < 20;
        a.image
          .setTexture(texture)
          .setDepth(ay - 7)
          .setPosition(ax, ay)
          .setAlpha(overlap ? 0.7 : 1);
        g.fillStyle(0x1d1b39, 0.38).fillEllipse(ax, ay - 3, 23, 8);
        if (a.label.textContent !== p.name) a.label.textContent = p.name;
        a.label.style.setProperty("--dot", dot(p.state));
        a.label.title = p.name + " · " + p.state;
        if (located === p)
          g.lineStyle(2, 0xffd070).strokeCircle(
            ax,
            ay - 15,
            23 + Math.sin(time / 130) * 3,
          );
        place(a.label, ax, ay - 41);
        if (Math.abs(ax - x) * zoom < 98 && Math.abs(ay - 7 - y) * zoom < 30)
          a.label.style.top = parseFloat(name.style.top) - 28 + "px";
      }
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
    disposed = true;
    events.forEach((event) => window.removeEventListener(event, activity));
    clearTimeout(retry);
    socket?.close();
    for (const a of actors.values()) a.label.remove();
    game.destroy(true);
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", blur);
  };
}
