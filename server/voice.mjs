import { randomUUID } from "node:crypto";
import { locationAt } from "../src/map.ts";

const distance = (a, b) =>
  Math.hypot(a.player.x - b.player.x, a.player.y - b.player.y);
const same = (a, b) => locationAt(a.player) === locationAt(b.player);
function send(s, message) {
  if (s.readyState === 1) s.send(JSON.stringify({ voice: message }));
}
function info(s) {
  return {
    uid: s.player.uid,
    name: s.player.name,
    muted: !!s.muted,
    camera: !!s.camera,
    presenting: s.voice?.presenter === s,
    ready: !!s.audioReady,
  };
}
export function createVoice(online, env = process.env) {
  const {
    LIVEKIT_URL: url,
    LIVEKIT_API_KEY: key,
    LIVEKIT_API_SECRET: secret,
  } = env;
  const live = !!(url && key && secret);
  const rooms = new Set(),
    pending = new Set();
  const participants = (r) => [...r.members].map(info);
  function sync(r) {
    for (const s of r.members)
      send(s, { event: "members", id: r.id, members: participants(r) });
  }
  function cancel(i, reason) {
    pending.delete(i);
    for (const s of [i.a, i.b]) {
      s.invite = null;
      send(s, { event: "cancel", reason });
    }
  }
  function leave(s, reason) {
    if (s.invite) cancel(s.invite, "Convite encerrado");
    const r = s.voice;
    if (!r) return;
    r.members.delete(s);
    if (r.presenter === s) r.presenter = null;
    r.far.delete(s);
    s.voice = null;
    s.audioReady = false;
    s.muted = false;
    s.camera = false;
    send(s, { event: "end", reason });
    if (live)
      import("livekit-server-sdk")
        .then(({ RoomServiceClient }) =>
          new RoomServiceClient(url, key, secret).removeParticipant(
            r.id,
            s.player.uid,
          ),
        )
        .catch(() => console.warn("Falha ao remover participante do LiveKit"));
    if (r.members.size === 1 && !r.meeting)
      leave([...r.members][0], reason || "Conversa encerrada");
    if (!r.members.size) rooms.delete(r);
    else sync(r);
  }
  async function join(s, r) {
    s.voice = r;
    r.members.add(s);
    try {
      let token;
      if (live) {
        const { AccessToken, TrackSource } = await import("livekit-server-sdk");
        const t = new AccessToken(key, secret, {
          identity: s.player.uid,
          ttl: 60,
        });
        t.addGrant({
          roomJoin: true,
          room: r.id,
          canSubscribe: true,
          canPublish: true,
          canPublishData: false,
          canPublishSources: [
            TrackSource.MICROPHONE,
            TrackSource.CAMERA,
            TrackSource.SCREEN_SHARE,
            TrackSource.SCREEN_SHARE_AUDIO,
          ],
        });
        token = await t.toJwt();
      }
      if (s.voice === r)
        send(s, {
          event: "joined",
          id: r.id,
          uid: s.player.uid,
          url: live ? url : undefined,
          token,
          members: participants(r),
        });
    } catch {
      if (s.voice === r) leave(s, "LiveKit indisponível");
    }
  }
  function eligible(a, b) {
    return (
      b &&
      b !== a &&
      !b.voice &&
      b.readyState === 1 &&
      distance(a, b) <= 3 &&
      same(a, b) &&
      (!a.voice ||
        (a.voice.members.size < 5 &&
          [...a.voice.members].every((s) => same(s, b) && distance(s, b) <= 5)))
    );
  }
  function handle(s, q, now) {
    const r = s.voice;
    const zone = locationAt(s.player);
    if (q.op === "meeting") {
      if (zone >= 3 || r || s.invite)
        return send(s, { event: "error", reason: "Entre na sala primeiro." });
      const room = [...rooms].find((x) => x.meeting && x.zone === zone) ?? {
        id: randomUUID(),
        members: new Set(),
        far: new Map(),
        zone,
        meeting: true,
      };
      if (q.resume && q.resume !== room.id)
        return send(s, {
          event: "error",
          reason: "A reunião anterior terminou.",
        });
      rooms.add(room);
      void join(s, room);
      sync(room);
      return;
    }
    if (q.op === "leave") {
      leave(s, "Conversa encerrada");
      return;
    }
    if (q.op === "invite") {
      if (zone < 3) return;
      if (s.invite) return;
      const b = [...online.values()].find((x) => x.player.uid === q.to);
      if (
        !eligible(s, b) ||
        b.invite ||
        now < (s.nextInvite || 0) ||
        (s.voice && [...s.voice.members].some((x) => x.invite))
      )
        return send(s, {
          event: "error",
          reason: "Convite indisponível. Aproxime-se ou tente novamente.",
        });
      s.nextInvite = now + 1500;
      const i = { a: s, b, expires: now + 30000 };
      pending.add(i);
      s.invite = b.invite = i;
      send(s, { event: "outgoing", name: b.player.name });
      send(b, {
        event: "incoming",
        name: s.player.name,
        group: r ? participants(r) : [],
      });
      return;
    }
    if (q.op === "cancel" && s.invite)
      return cancel(s.invite, "Convite encerrado");
    if (q.op === "accept" && s.invite?.b === s) {
      const i = s.invite,
        a = i.a;
      if (!eligible(a, s) || now >= i.expires)
        return cancel(i, "Convite expirado");
      pending.delete(i);
      a.invite = s.invite = null;
      const room = a.voice || {
        id: randomUUID(),
        members: new Set(),
        far: new Map(),
        zone: locationAt(s.player),
      };
      rooms.add(room);
      if (!a.voice) void join(a, room);
      void join(s, room);
      sync(room);
      return;
    }
    if (!r || r.id !== q.id) return;
    if (q.op === "present" && s.audioReady) {
      if (q.value === true) {
        const granted = !r.presenter || r.presenter === s;
        if (granted) r.presenter = s;
        send(s, { event: "presentation", id: r.id, granted });
        if (granted) sync(r);
      } else if (q.value === false && r.presenter === s) {
        r.presenter = null;
        sync(r);
      }
      return;
    }
    if (q.op === "ready") {
      s.audioReady = true;
      sync(r);
    }
    if (q.op === "mute") {
      s.muted = !!q.value;
      sync(r);
    }
    if (q.op === "camera" && s.audioReady && typeof q.value === "boolean") {
      s.camera = q.value;
      sync(r);
    }
    if (q.op === "signal" && !live && s.audioReady) {
      const to = [...r.members].find((x) => x.player.uid === q.to);
      if (to && to !== s && to.audioReady)
        send(to, {
          event: "signal",
          id: r.id,
          from: s.player.uid,
          signal: q.signal,
        });
    }
  }
  function tick(now) {
    for (const i of pending)
      if (now >= i.expires || !eligible(i.a, i.b))
        cancel(i, "Convite expirado ou fora de alcance");
    for (const r of rooms) {
      // When a member walks away, preserve the cluster that stayed together.
      const outliers = (s) =>
        [...r.members].filter((x) => distance(x, s) > 5).length;
      const ordered = [...r.members].sort(
        (a, b) =>
          outliers(b) - outliers(a) || (b.lastStep || 0) - (a.lastStep || 0),
      );
      for (const s of ordered) {
        if (!r.members.has(s)) continue;
        const others = [...r.members].filter((x) => x !== s);
        if (locationAt(s.player) !== r.zone) {
          leave(s, "Mudança de ambiente");
          continue;
        }
        if (r.meeting || !others.some((x) => distance(x, s) > 5)) {
          r.far.delete(s);
          continue;
        }
        if (!r.far.has(s)) r.far.set(s, now);
        if (now - r.far.get(s) >= 2000) leave(s, "Fora do alcance de voz");
      }
    }
  }
  return { handle, leave, tick };
}
