import Phaser from "phaser";
import { applyLayout, layout, type Layout } from "./layout";
import { office, avatar, type Pose } from "./art";
const gestures: Record<string, Pose[]> = {
  "👋": ["raise", "wave"],
  "👏": ["clap", "open"],
  "👍": ["like", "like", "like", "raise"],
  "❤️": ["heart", "heart", "heart", "open"],
  "🎉": ["cheer", "cheer", "open"],
};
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
export type Metrics = {
  fps: number;
  latency: number;
  state: string;
  rx: number;
  tx: number;
  calls: string;
};
export type Options = {
  toggleSeat?: () => void;
  metrics: Metrics;
  limit: number;
  resume?: (id: string) => void;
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
  notify?: (topic: import("./alerts").Topic, text: string) => void;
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
    camX = 392,
    camY = 264;
  const keys = new Set<string>();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const reactions = new Map<string, { emoji: string; start: number }>();
  let focus = "",
    until = 0,
    lastInput = -Infinity,
    manual = "Disponível",
    note = "";
  const encoder = new TextEncoder();
  const stats = opt.metrics;
  let appliedRate = 0,
    frames = 0,
    stamp = performance.now(),
    attempt = 0,
    beat = 0,
    lastPong = 0,
    roster: Peer[] = [],
    terminal = false;
  function transmit(msg: object) {
    if (socket?.readyState !== WebSocket.OPEN) return;
    const raw = JSON.stringify(msg);
    stats.tx += encoder.encode(raw).length;
    socket.send(raw);
  }
  opt.emit = (msg: object) => {
    if ("type" in msg && msg.type === "state" && "value" in msg)
      manual = String(msg.value);
    if ("type" in msg && msg.type === "note" && "value" in msg)
      note = String(msg.value).trim();
    transmit(msg);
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
    if (
      disposed ||
      terminal ||
      socket?.readyState === WebSocket.OPEN ||
      socket?.readyState === WebSocket.CONNECTING
    )
      return;
    clearTimeout(retry);
    stats.state = attempt ? "Reconectando" : "Conectando";
    const ws = new WebSocket(
      new URL("/api/office", location.href.replace(/^http/, "ws")),
    );
    socket = ws;
    const probe = () => {
      if (socket !== ws || ws.readyState !== 1) return;
      if (!document.hidden && performance.now() - lastPong > 15500) {
        ws.close(4100, "timeout");
        return;
      }
      transmit({ type: "ping", at: performance.now() });
    };
    ws.onopen = () => {
      lastPong = performance.now();
      probe();
      beat = window.setInterval(probe, 4000);
    };

    ws.onmessage = (e) => {
      if (disposed) return;
      stats.rx += encoder.encode(e.data).length;
      const data = JSON.parse(e.data);
      if (data.pong !== undefined) {
        lastPong = performance.now();
        stats.latency = Math.round(lastPong - data.pong);
        stats.state = stats.latency > 250 ? "Instável" : "Estável";
        return;
      }
      if (data.changes?.length) {
        const changed = new Map<string, Peer>(
          data.changes.map((p: Peer) => [p.uid, p]),
        );
        data.players = roster.map((p) =>
          changed.has(p.uid) ? { ...p, ...changed.get(p.uid) } : p,
        );
      }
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
      if (data.reaction) {
        if (data.fromUid && Object.hasOwn(gestures, data.reaction))
          reactions.set(data.fromUid, {
            emoji: data.reaction,
            start: performance.now(),
          });
        opt.notify?.(
          "messages",
          data.from + "  " + data.reaction + "  →  " + data.to,
        );
      }
      if (data.self) {
        keys.clear();
        if (!ready) {
          if (attempt) opt.message?.("Conexão restabelecida.");
          attempt = 0;
          opt.emit?.({ type: "state", value: manual });
          if (note) transmit({ type: "note", value: note });
          if (data.resume) opt.resume?.(data.resume);
        }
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
        roster = data.players;
        opt.roster?.(data.players, uid);
        peers = data.players.filter((p: Peer) => p.uid !== uid);
        status?.(data.players.length + " online");
      }
    };
    ws.onclose = (e) => {
      if (disposed) return;
      ready = false;
      roster = [];
      clearInterval(beat);
      stats.latency = -1;
      stats.state = "Desconectado";
      terminal = e.code === 4001 || e.code === 4009 || e.code === 4003;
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
      stats.state = navigator.onLine ? "Reconectando" : "Sem rede";
      retry = window.setTimeout(
        connect,
        Math.min(15000, 800 * 2 ** Math.min(5, attempt++)) +
          Math.random() * 400,
      );
    };
  }
  const visibility = () => {
    if (!document.hidden) lastPong = performance.now();
  };
  if (status) {
    connect();
    window.addEventListener("online", connect);
    document.addEventListener("visibilitychange", visibility);
  }
  function send(q: Point, seated = false) {
    transmit({ x: q.x, y: q.y, sit: seated });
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
    if (!status && k === "g" && !e.repeat)
      reactions.set(uid, { emoji: "👋", start: performance.now() });
    if (Object.hasOwn(directions, k)) {
      focus = "";
      keys.add(k);
      route = [];
      e.preventDefault();
    }
    if (k === "e" && !e.repeat) opt.toggleSeat?.();
  }
  opt.toggleSeat = () => {
    if (ready && !opt.paused && t === 1 && seats.has(id(pos))) {
      sit = !sit;
      send(pos, sit);
      onMove(locationAt(pos), sit);
    }
  };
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
    animateAvatar(
      image: Phaser.GameObjects.Image,
      label: HTMLElement,
      key: string,
      tone: string,
      look: string,
      direction: number,
      gait: number,
      now: number,
    ) {
      const reaction = reactions.get(key);
      const emoji = reaction?.emoji ?? "";
      if (label.dataset.reaction !== emoji) label.dataset.reaction = emoji;
      let pose: Pose = "rest";
      if (gait === 0 || gait === 3) {
        if (reaction) {
          const frames = gestures[emoji];
          const index = reduced.matches
            ? 0
            : Math.floor((now - reaction.start) / 180);
          pose = frames[index % frames.length];
          direction = 0;
        } else if (!reduced.matches) {
          const phase = (now + (key.charCodeAt(0) || 0) * 137) % 4200;
          if (phase < 135 && direction !== 3) pose = "blink";
          else if (phase > 2800 && phase < 3660) pose = "inhale";
        }
      }
      const texture = tone + look + direction + gait + pose;
      if (image.texture.key === texture) return;
      if (!this.textures.exists(texture))
        this.textures.addCanvas(
          texture,
          avatar(tone, direction, gait % 3, gait === 3, look, pose),
        );
      image.setTexture(texture);
    }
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
      frames++;
      const now = performance.now();
      if (now - stamp >= 1000) {
        stats.fps = Math.round((frames * 1000) / (now - stamp));
        stamp = now;
        frames = 0;
      }
      // Phaser selects the capped loop at boot and reads the interval on every tick.
      const rate = document.hidden ? 5 : opt.limit;
      if (appliedRate !== rate) {
        appliedRate = rate;
        Object.assign(this.game.loop, {
          fpsLimit: rate,
          _limitRate: 1000 / rate - 1,
        });
      }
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
        t = Math.min(1, t + Math.min(125, dt) / 125);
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
      if (opt.limit > 20)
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
      for (const [key, reaction] of reactions)
        if (now - reaction.start >= 1800) reactions.delete(key);
      this.animateAvatar(
        this.player,
        name,
        uid,
        opt.tone,
        opt.look,
        dir,
        sit ? 3 : step,
        now,
      );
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
        const visible =
          Math.abs(px - camX) * zoom < w / 2 + 100 &&
          Math.abs(py - camY) * zoom < h / 2 + 100;
        a.label.hidden = !visible;
        if (!visible) {
          a.image.setVisible(false).setPosition(px, py + 7);
          continue;
        }
        a.image.setVisible(true);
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
        const overlap = Math.abs(ax - x) < 15 && Math.abs(ay - y - 7) < 20;
        this.animateAvatar(
          a.image,
          a.label,
          p.uid,
          p.tone,
          p.look,
          p.dir,
          gait,
          now,
        );
        a.image
          .setDepth(ay - 7)
          .setPosition(ax, ay)
          .setAlpha(overlap ? 0.7 : 1);
        g.fillStyle(0x1d1b39, 0.38).fillEllipse(ax, ay - 3, 23, 8);
        if (a.label.textContent !== p.name) a.label.textContent = p.name;
        if (a.label.title !== p.name + " · " + p.state) {
          a.label.style.setProperty("--dot", dot(p.state));
          a.label.title = p.name + " · " + p.state;
        }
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
    fps: { limit: opt.limit, smoothStep: false },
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
    delete name.dataset.reaction;
    delete opt.toggleSeat;
    clearInterval(beat);
    window.removeEventListener("online", connect);
    document.removeEventListener("visibilitychange", visibility);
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
