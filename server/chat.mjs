import { randomUUID } from "node:crypto";

function validateFile(file) {
  if (
    typeof file.name !== "string" ||
    file.name.length > 100 ||
    !/^[\p{L}\p{N} _().-]+\.(png|jpg|jpeg|pdf|txt)$/iu.test(file.name) ||
    typeof file.data !== "string" ||
    !file.data ||
    file.data.length > 43692
  )
    return false;
  const bytes = Buffer.from(file.data, "base64");
  if (bytes.length > 32768 || bytes.toString("base64") !== file.data)
    return false;
  const ext = file.name.split(".").pop().toLowerCase();
  if (ext === "txt")
    return !bytes.includes(0) && Buffer.from(bytes.toString()).equals(bytes);
  const signature =
    ext === "png"
      ? "89504e470d0a1a0a"
      : ext === "pdf"
        ? "255044462d"
        : "ffd8ff";
  return bytes.subarray(0, signature.length / 2).toString("hex") === signature;
}

export function createChat(db, online, roomOf) {
  function send(s, chat) {
    if (s.readyState === 1 && online.get(s.identity) === s)
      s.send(JSON.stringify({ chat }));
  }
  function contacts(s, people) {
    const contacts = people
      .filter((p) => p.chatid !== s.chatid)
      .map(({ chatid, name }) => ({ id: chatid, name }));
    s.contacts = new Set(contacts.map((c) => c.id));
    send(s, { contacts, me: s.chatid });
  }
  function sync(s) {
    const room = roomOf(s);
    if (s.chatRoom !== room?.chat) {
      s.chatRoom = room?.chat;
      send(s, { room: room?.index ?? null });
    }
  }
  async function handle(s, q, now) {
    if (q.op === "agenda" || q.op === "cancelEvent") {
      const timer = q.op === "agenda" ? "lastAgenda" : "lastCancel";
      if (now - (s[timer] ?? -Infinity) < 250) {
        if (q.op === "cancelEvent")
          send(s, { error: "Aguarde um instante e tente cancelar novamente." });
        return;
      }
      s[timer] = now;
      const channels = Array.from(s.contacts ?? [], (id) =>
        [id, s.chatid].sort().join(":"),
      );
      if (s.general !== false) channels.push("general");
      try {
        if (q.op === "cancelEvent") {
          if (!Number.isSafeInteger(q.id)) return;
          const result = await db.query(
            "UPDATE messages SET extra=jsonb_build_object('cancelled',true) WHERE id=$1 AND author=$2 AND channel=ANY($3::text[]) AND extra ? 'event' RETURNING channel",
            [q.id, s.chatid, channels],
          );
          const channel = result.rows[0]?.channel;
          if (!channel)
            return send(s, {
              error: "Convite indisponível para cancelamento.",
            });
          for (const peer of online.values()) {
            if (
              channel === "general"
                ? peer.general !== false
                : channel.split(":").includes(peer.chatid)
            )
              send(peer, { cancelled: q.id });
          }
          return;
        }
        const { rows } = await db.query(
          "SELECT id,author,name,body,sent,extra FROM messages WHERE channel=ANY($1::text[]) AND extra ? 'event' AND (extra->'event'->>'end')::timestamptz > now() ORDER BY extra->'event'->>'start' LIMIT 100",
          [channels],
        );
        send(s, { agenda: rows });
      } catch {
        send(s, { error: "Não foi possível abrir a agenda." });
      }
      return;
    }
    const key = q.key;
    if (key === "general" && s.general === false)
      return send(s, { error: "Acesso restrito." });
    const room = key === "room" ? roomOf(s) : undefined;
    const direct = s.contacts?.has(key);
    if (key !== "general" && !direct && !room)
      return send(s, { error: "Conversa indisponível." });
    const channel = direct ? [s.chatid, key].sort().join(":") : key;
    const lookup = async (id, file = false) => {
      if (room) return room.chat.find((m) => m.id === id);
      if (!Number.isSafeInteger(id)) return;
      return (
        await db.query(
          "SELECT name,body,extra" +
            (file ? ",attachment" : "") +
            " FROM messages WHERE channel=$1 AND id=$2",
          [channel, id],
        )
      ).rows[0];
    };
    const visible = ({ attachment, ...message }) => message;
    try {
      if (q.op === "download") {
        if (now - (s.lastDownload ?? -Infinity) < 400) return;
        s.lastDownload = now;
        const m = await lookup(q.id, true);
        if (!m?.attachment) return send(s, { error: "Anexo indisponível." });
        return send(s, {
          key,
          download: { id: q.id, name: m.extra.file, data: m.attachment },
        });
      }
      if (q.op === "history") {
        if (now - (s.lastRead ?? -Infinity) < 100)
          return send(s, { error: "Aguarde um instante e reabra a conversa." });
        s.lastRead = now;
        const history = room
          ? room.chat.map(visible)
          : (
              await db.query(
                "SELECT id,author,name,body,sent,extra FROM messages WHERE channel=$1 ORDER BY id DESC LIMIT 100",
                [channel],
              )
            ).rows.reverse();
        return send(s, { key, history });
      }
      if (
        q.op !== "send" ||
        typeof q.body !== "string" ||
        (!q.body.trim() && !q.file) ||
        q.body.length > 1000 ||
        q.body.includes("\0")
      )
        return send(s, { error: "Mensagem inválida." });
      if (now - (s.lastChat ?? -Infinity) < 400)
        return send(s, { error: "Aguarde um instante antes de enviar." });
      s.lastChat = now;
      const {
        chatid: author,
        player: { name },
      } = s;
      const extra = {};
      if (q.file) {
        if (!validateFile(q.file))
          return send(s, {
            error: "Use PNG, JPG, PDF ou TXT de até 32 KB com nome simples.",
          });
        extra.file = q.file.name;
      }
      if (q.event) {
        const { start, minutes, zone } = q.event;
        const date = typeof start === "string" ? Date.parse(start) : NaN;
        if (
          room ||
          q.file ||
          q.reply != null ||
          q.body.length > 100 ||
          !Number.isFinite(date) ||
          date <= Date.now() ||
          date > Date.now() + 366 * 86400000 ||
          ![15, 30, 45, 60, 90, 120].includes(minutes) ||
          ![0, 1, 2].includes(zone)
        )
          return send(s, {
            error: "Confira o título, a sala e a data futura (até um ano).",
          });
        extra.event = {
          start: new Date(date).toISOString(),
          end: new Date(date + minutes * 60000).toISOString(),
          zone,
        };
      }
      if (q.reply != null) {
        const prior = await lookup(q.reply);
        if (!prior)
          return send(s, { error: "Mensagem original indisponível." });
        extra.reply = { name: prior.name, body: prior.body.slice(0, 120) };
      }
      const body = q.body.trim() || q.file.name;
      const message = {
        author,
        name,
        body,
        sent: new Date(),
        extra,
        attachment: q.file?.data ?? null,
      };
      if (room) {
        if (roomOf(s) !== room) return send(s, { error: "A sala mudou." });
        message.id = randomUUID();
        room.chat.push(message);
        if (room.chat.length > 100) room.chat.shift();
      } else {
        message.id = (
          await db.query(
            "INSERT INTO messages(channel,author,name,body,sent,extra,attachment) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
            [
              channel,
              author,
              name,
              body,
              message.sent,
              JSON.stringify(extra),
              message.attachment,
            ],
          )
        ).rows[0].id;
      }
      for (const peer of online.values()) {
        if (key === "general" && peer.general === false) continue;
        if (room && roomOf(peer) !== room) continue;
        if (direct && peer.chatid !== author && peer.chatid !== key) continue;
        send(peer, {
          key: direct && peer.chatid !== author ? author : key,
          message: visible(message),
        });
      }
    } catch (error) {
      console.error("Chat", error.code);
      send(s, { error: "Não foi possível acessar o chat." });
    }
  }
  return { contacts, sync, handle };
}
