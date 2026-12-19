import { locationAt, rooms } from "../src/map.ts";

function send(s, data) {
  if (s?.readyState === 1) s.send(JSON.stringify(data));
}
export function createRooms(online, voice) {
  const configs = [6, 10, 4].map((limit, index) => ({
    index,
    limit,
    locked: false,
    occupants: new Set(),
    requests: new Set(),
    passes: new Map(),
    removed: new Set(),
    chat: [],
  }));
  const find = (uid) => [...online.values()].find((s) => s.player.uid === uid);
  const owner = (r) => r.occupants.values().next().value;
  const notify = (s, text) => send(s, { roomMessage: text });
  const snapshot = () =>
    configs.map((r) => ({
      count: r.occupants.size,
      limit: r.limit,
      locked: r.locked,
      owner: owner(r),
    }));
  function inbox(r) {
    send(find(owner(r)), { requests: [...r.requests], zone: r.index });
  }
  function clear(r) {
    for (const id of r.requests) notify(find(id), "Solicitação encerrada.");
    r.requests.clear();
    r.passes.clear();
  }
  function depart(s, zone) {
    const r = configs[zone];
    if (!r) return;
    const wasOwner = owner(r) === s.player.uid;
    r.occupants.delete(s.player.uid);
    if (!r.occupants.size) {
      clear(r);
      r.locked = false;
      r.removed.clear();
      r.chat = [];
    } else if (wasOwner) {
      notify(find(owner(r)), "Você agora organiza a reunião.");
      inbox(r);
    }
  }
  function disconnect(s) {
    for (const r of configs) {
      if (r.requests.delete(s.player.uid)) inbox(r);
      r.passes.delete(s.player.uid);
    }
    depart(s, locationAt(s.player));
  }
  function enter(s, zone, now) {
    const r = configs[zone],
      id = s.player.uid;
    const reject = (reason, ask = false) => {
      send(s, { self: s.player, door: { zone, reason, ask } });
      return false;
    };
    if (r) {
      if (r.locked) return reject("Sala trancada.");
      if (r.occupants.size >= r.limit) return reject("Sala lotada.");
      if (!(r.passes.get(id) > now)) {
        if (r.removed.has(s.identity))
          return reject("Você precisa de um novo convite.");
        if (zone === 0 && !s.admin)
          return reject("A Diretoria exige convite do organizador.");
        if (zone === 2 && r.occupants.size)
          return reject("Peça autorização ao organizador.", true);
      }
    } else if (
      (zone === 4 || zone === 6) &&
      [...online.values()].filter((a) => locationAt(a.player) === zone)
        .length >= 10
    )
      return reject("Ambiente lotado.");
    depart(s, locationAt(s.player));
    if (r) {
      r.occupants.add(id);
      r.passes.delete(id);
      r.removed.delete(s.identity);
      if (r.requests.delete(id)) inbox(r);
    }
    return true;
  }
  function handle(s, q, now) {
    const r = Number.isInteger(q.zone) && configs[q.zone];
    if (!r) return;
    const uid = s.player.uid;
    if (q.op === "knock") {
      if (
        r.index !== 2 ||
        r.locked ||
        !r.occupants.size ||
        r.occupants.has(uid) ||
        r.removed.has(s.identity) ||
        s.player.y !== 11 ||
        s.player.x < 38 ||
        s.player.x > 41
      )
        return notify(s, "Aproxime-se da porta da sala de foco.");
      if (!r.requests.has(uid)) {
        r.requests.add(uid);
        inbox(r);
        notify(find(owner(r)), s.player.name + " pediu para entrar.");
      }
      notify(s, "Solicitação enviada.");
      return;
    }
    if (owner(r) !== uid) return;
    if (q.op === "lock") {
      r.locked = !r.locked;
      if (r.locked) clear(r);
      inbox(r);
      return;
    }
    const dest = find(q.to);
    if (!dest || s === dest) return;
    if (q.op === "remove" && r.occupants.has(q.to)) {
      r.removed.add(dest.identity);
      depart(dest, r.index);
      voice.leave(dest, "Você saiu da reunião.");
      Object.assign(dest.player, { x: rooms[r.index][1], y: 11, sit: false });
      send(dest, {
        self: dest.player,
        roomMessage: "O organizador removeu você da sala.",
      });
      return;
    }
    if (q.op === "deny" && r.requests.delete(q.to)) {
      inbox(r);
      notify(dest, "Solicitação recusada.");
      return;
    }
    if (q.op === "invite" && !r.locked && !r.occupants.has(q.to)) {
      if (r.occupants.size >= r.limit) return notify(s, "Sala lotada.");
      r.requests.delete(q.to);
      inbox(r);
      r.passes.set(q.to, now + 60000);
      send(dest, { pass: { zone: r.index, from: s.player.name } });
      notify(s, "Entrada liberada por um minuto.");
    }
  }
  return {
    roomOf: (s) => configs.find((r) => r.occupants.has(s.player.uid)),
    snapshot,
    enter,
    handle,
    disconnect,
  };
}
