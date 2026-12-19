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
    const key = q.key;
    if (key === "general" && s.general === false)
      return send(s, { error: "Acesso restrito." });
    const room = key === "room" ? roomOf(s) : undefined;
    const direct = s.contacts?.has(key);
    if (key !== "general" && !direct && !room)
      return send(s, { error: "Conversa indisponível." });
    const channel = direct ? [s.chatid, key].sort().join(":") : key;
    try {
      if (q.op === "history") {
        if (now - (s.lastRead ?? -Infinity) < 100)
          return send(s, { error: "Aguarde um instante e reabra a conversa." });
        s.lastRead = now;
        const history = room
          ? room.chat
          : (
              await db.query(
                "SELECT author,name,body,sent FROM messages WHERE channel=$1 ORDER BY id DESC LIMIT 100",
                [channel],
              )
            ).rows.reverse();
        return send(s, { key, history });
      }
      if (
        q.op !== "send" ||
        typeof q.body !== "string" ||
        !q.body.trim() ||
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
      const body = q.body.trim();
      const message = { author, name, body, sent: new Date() };
      if (room) {
        room.chat.push(message);
        if (room.chat.length > 100) room.chat.shift();
      } else {
        await db.query(
          "INSERT INTO messages(channel,author,name,body,sent) VALUES($1,$2,$3,$4,$5)",
          [channel, author, name, body, message.sent],
        );
      }
      for (const peer of online.values()) {
        if (key === "general" && peer.general === false) continue;
        if (room && roomOf(peer) !== room) continue;
        if (direct && peer.chatid !== author && peer.chatid !== key) continue;
        send(peer, {
          key: direct && peer.chatid !== author ? author : key,
          message,
        });
      }
    } catch (error) {
      console.error("Chat", error.code);
      send(s, { error: "Não foi possível acessar o chat." });
    }
  }
  return { contacts, sync, handle };
}
