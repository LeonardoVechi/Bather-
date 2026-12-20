import { layout } from "../src/layout.ts";
import { createEditor } from "./layout.mjs";
import { createChat } from "./chat.mjs";
import { WebSocketServer } from "ws";
import { randomUUID } from "node:crypto";
import { trusted } from "./origin.mjs";
import { createVoice } from "./voice.mjs";
import { free, id, seats, locationAt } from "../src/map.ts";
import { createRooms } from "./rooms.mjs";

export function move(p, q, now) {
  if (!q || !Number.isInteger(q.x) || !Number.isInteger(q.y) || !free(q))
    return false;
  const dx = q.x - p.x,
    dy = q.y - p.y;
  if (dx || dy) {
    if (Math.abs(dx) + Math.abs(dy) !== 1 || now < p.next - 65) return false;
    p.next = Math.max(now, p.next) + 125;
    p.dir = dy < 0 ? 3 : dy > 0 ? 0 : dx > 0 ? 1 : 2;
    p.x = q.x;
    p.y = q.y;
  }
  p.sit = seats.has(id(p)) && q.sit === true;
  return true;
}
export function presence(manual, last, now, call = null) {
  if (manual !== "Disponível") return manual;
  if (call) return call.meeting ? "Em reunião" : "Ocupado";
  return now - last >= 300000 ? "Ausente" : "Disponível";
}
export function attachOffice(server, session, directory, db) {
  const hub = new WebSocketServer({ noServer: true, maxPayload: 65536 });
  const online = new Map();
  const editor = createEditor(db, online);
  const voice = createVoice(online);
  const meetings = createRooms(online, voice);
  const chat = createChat(db, online, meetings.roomOf);
  let dirty = false,
    previous = new Map(),
    lastRooms = "";
  const recent = new Map();
  let rosterTimer;
  function scheduleRoster() {
    clearTimeout(rosterTimer);
    rosterTimer = setTimeout(() => void roster().catch(console.error), 60);
  }
  async function roster() {
    const people = await directory();
    const offline = people
      .filter((m) => !online.has(m.email))
      .map(({ name, tone, look }) => ({ name, tone, look }));
    for (const s of online.values()) chat.contacts(s, people);
    const msg = JSON.stringify({ offline });
    for (const s of online.values()) if (s.readyState === 1) s.send(msg);
  }
  function publish() {
    if (!dirty) return;
    dirty = false;
    const rooms = meetings.snapshot(),
      serialized = JSON.stringify(rooms);
    const players = Array.from(
      online.values(),
      ({ player: { next, ...p } }) => p,
    );
    const current = new Map(players.map((p) => [p.uid, p]));
    const full =
      previous.size !== current.size ||
      players.some((p) => !previous.has(p.uid));
    const changes = [];
    if (!full)
      for (const p of players) {
        const prior = previous.get(p.uid);
        const fields = Object.entries(p).filter(([k, v]) => prior[k] !== v);
        if (fields.length)
          changes.push({ uid: p.uid, ...Object.fromEntries(fields) });
      }
    const diff =
      changes.length || serialized !== lastRooms
        ? JSON.stringify({
            changes,
            rooms: serialized !== lastRooms ? rooms : undefined,
          })
        : null;
    let snapshot;
    for (const s of online.values()) {
      if (s.readyState !== 1) continue;
      if (full || !s.synced) {
        snapshot ??= JSON.stringify({ rooms, players });
        s.send(snapshot);
        s.synced = true;
      } else if (diff) s.send(diff);
    }
    previous = current;
    lastRooms = serialized;
  }
  function join(ws, user, cookie) {
    const old = online.get(user.email);
    if (!old && online.size >= 30) {
      ws.close(4009, "capacity");
      return;
    }
    const p = old?.player || {
      uid: randomUUID(),
      name: user.name,
      tone: user.tone,
      look: user.look,
      x: 24,
      y: 16,
      dir: 0,
      sit: false,
      next: 0,
    };
    if (!old && !editor.saving) {
      const taken = new Set(Array.from(online.values(), (s) => id(s.player)));
      for (const y of [16, 13, 19, 12, 20, 11]) {
        for (const x of [
          24, 21, 27, 18, 30, 15, 33, 12, 36, 9, 39, 6, 42, 3, 45,
        ]) {
          if (free({ x, y }) && !taken.has(y * 48 + x)) {
            p.x = x;
            p.y = y;
            break;
          }
        }
        if (!taken.has(id(p))) break;
      }
    }
    ws.player = p;
    ws.chatid = user.chatid;
    ws.identity = user.email;
    ws.admin = user.admin;
    ws.general = user.general;
    let manual = "Disponível",
      active = performance.now(),
      lastReaction = -Infinity;
    ws.activity = (now) => {
      const state = presence(
        manual,
        active,
        now,
        ws.audioReady ? ws.voice : null,
      );
      if (p.state !== state) {
        p.state = state;
        dirty = true;
      }
    };
    ws.activity(active);
    ws.alive = true;
    const saved = recent.get(user.email);
    recent.delete(user.email);
    let resume;
    if (
      !old &&
      !editor.saving &&
      saved &&
      saved.until > Date.now() &&
      saved.sid === user.sid &&
      free(saved.pos) &&
      (locationAt(saved.pos) < 3 ||
        ![...online.values()].some((s) => id(s.player) === id(saved.pos)))
    ) {
      const zone = locationAt(saved.pos);
      if (meetings.enter(ws, zone, performance.now())) {
        Object.assign(p, saved.pos);
        if (
          saved.call &&
          zone < 3 &&
          [...online.values()].some((s) => s.voice?.id === saved.call)
        )
          resume = saved.call;
      }
    }
    online.set(user.email, ws);
    scheduleRoster();
    if (old) voice.leave(old, "Outra aba ativa");
    old?.close(4001, "duplicate");
    ws.on("error", () => ws.terminate());
    ws.on("close", (code) => {
      const call = ws.voice?.id;
      voice.leave(ws, "Participante desconectado");
      if (online.get(user.email) === ws) {
        if (code === 1006 || code === 4100)
          recent.set(user.email, {
            sid: user.sid,
            until: Date.now() + 120000,
            pos: { x: p.x, y: p.y, dir: p.dir },
            call,
          });
        meetings.disconnect(ws);
        online.delete(user.email);
        if (online.size) scheduleRoster();
        dirty = true;
      }
    });
    ws.on("pong", () => {
      ws.alive = true;
    });
    ws.refresh = async () => {
      const current = await session(cookie);
      if (!current) return ws.close(4003, "expired");
      if (
        current.name !== p.name ||
        current.tone !== p.tone ||
        current.look !== p.look
      ) {
        p.name = current.name;
        p.tone = current.tone;
        p.look = current.look;
        dirty = true;
      }
    };
    ws.send(JSON.stringify({ self: p, layout, resume }));
    chat.sync(ws);
    dirty = true;
    let since = 0,
      count = 0;
    ws.on("message", (raw) => {
      if (online.get(user.email) !== ws || ws.readyState !== 1) return;
      const now = performance.now();
      if (now - since > 1000) {
        since = now;
        count = 0;
      }
      if (++count > 80) return ws.close(4008);
      let q;
      try {
        q = JSON.parse(raw.toString());
      } catch {
        return ws.close(4002);
      }
      if (q?.type === "ping" && Number.isFinite(q.at))
        return ws.send(JSON.stringify({ pong: q.at }));
      if (
        raw.length > 16384 &&
        !(q?.type === "voice" && q.op === "signal") &&
        !(q?.type === "chat" && q.op === "send" && q.file)
      )
        return ws.close(4002);
      if (q?.type === "layout") return editor.save(ws, q.layout);
      if (q?.type === "chat") {
        active = now;
        return chat.handle(ws, q, now);
      }
      if (q?.type === "voice") return voice.handle(ws, q, now);
      if (q?.type === "room") {
        meetings.handle(ws, q, now);
        for (const client of online.values()) chat.sync(client);
        dirty = true;
        return;
      }
      if (q?.type === "state") {
        if (
          ["Disponível", "Ausente", "Ocupado", "Em reunião"].includes(q.value)
        )
          manual = q.value;
        else return;
      } else if (q?.type === "note") {
        if (typeof q.value !== "string" || q.value.length > 60) return;
        p.note = q.value.trim();
        dirty = true;
      } else if (q?.type === "reaction") {
        if (
          now - lastReaction < 1000 ||
          !["👋", "👏", "👍", "❤️", "🎉"].includes(q.value)
        )
          return;
        const dest = Array.from(online.values()).find(
          (s) => s.player.uid === q.to,
        );
        if (!dest || dest === ws || dest.readyState !== 1) return;
        lastReaction = now;
        const msg = JSON.stringify({
          reaction: q.value,
          fromUid: p.uid,
          from: p.name,
          to: dest.player.name,
        });
        dest.send(msg);
        ws.send(msg);
      } else if (q?.type !== "active") {
        const next = { ...p };
        if (!editor.saving && move(next, q, now)) {
          if (
            locationAt(next) !== locationAt(p) &&
            !meetings.enter(ws, locationAt(next), now)
          )
            return;
          Object.assign(p, next);
          chat.sync(ws);
          ws.lastStep = now;
          dirty = true;
          if (ws.voice || ws.invite) voice.tick(now);
        } else ws.send(JSON.stringify({ self: p }));
      }
      active = now;
      ws.activity(now);
    });
  }
  function upgrade(req, socket, head) {
    if (req.url !== "/api/office") return;
    if (!trusted(req)) return socket.destroy();
    const cookie = req.headers.cookie;
    session(cookie)
      .then((user) => {
        if (socket.destroyed) return;
        if (!user)
          return hub.handleUpgrade(req, socket, head, (ws) =>
            ws.close(4003, "expired"),
          );
        hub.handleUpgrade(req, socket, head, (ws) => join(ws, user, cookie));
      })
      .catch(() => socket.destroy());
  }
  server.on("upgrade", upgrade);
  const tick = setInterval(() => {
    voice.tick(performance.now());
    for (const s of online.values()) s.activity(performance.now());
    publish();
  }, 100);
  const refresh = setInterval(() => {
    for (const s of online.values()) s.refresh().catch(() => s.terminate());
  }, 2000);
  const ping = setInterval(() => {
    for (const [key, r] of recent) if (Date.now() > r.until) recent.delete(key);
    for (const s of online.values()) {
      if (!s.alive) s.terminate();
      else {
        s.alive = false;
        s.ping();
      }
    }
  }, 10000);
  const stop = () => {
    clearTimeout(rosterTimer);
    online.clear();
    server.off("upgrade", upgrade);
    for (const t of [tick, refresh, ping]) clearInterval(t);
    for (const s of hub.clients) s.terminate();
    hub.close();
  };
  stop.online = (email) => online.get(email)?.readyState === 1;
  stop.revoke = (email) => {
    online.get(email)?.close(4003, "expired");
    void roster().catch(console.error);
  };
  stop.share = (https) => https.on("upgrade", upgrade);
  return stop;
}
