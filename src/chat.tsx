import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { rooms } from "./map";
import type { Options } from "./game";
type Message = { author: string; name: string; body: string; sent: string };
type Contact = { id: string; name: string };
export type ChatEvent = {
  reset?: boolean;
  contacts?: Contact[];
  me?: string;
  room?: number | null;
  key?: string;
  history?: Message[];
  message?: Message;
  error?: string;
};
export function Chat({
  general,
  options,
  open,
  count,
}: {
  general: boolean;
  options: Options;
  open: boolean;
  count: (n: number) => void;
}) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [me, setMe] = useState("");
  const [room, setRoom] = useState<number | null>(null);
  const [key, choose] = useState(general ? "general" : "");
  const [messages, setMessages] = useState<Message[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState("");
  useEffect(
    () => count(Object.values(unread).reduce((a, b) => a + b, 0)),
    [unread, count],
  );
  useEffect(() => {
    options.chat = (e) => {
      if (e.reset) {
        setMe("");
        setRoom(null);
        setMessages([]);
        if (key === "room") choose(general ? "general" : "");
        setPending("");
        return;
      }
      if (e.contacts) {
        if (
          key &&
          key !== "room" &&
          key !== "general" &&
          !e.contacts.some((c) => c.id === key)
        )
          choose(general ? "general" : "");
        setContacts(e.contacts);
        setMe(e.me!);
      }
      if (e.room !== undefined) {
        setRoom(e.room);
        setUnread((u) => ({ ...u, room: 0 }));
        if (key === "room") {
          choose(general ? "general" : "");
          setMessages([]);
        }
      }
      if (e.error) {
        setError(e.error);
        setPending("");
        setLoading(false);
      }
      const k = e.key;
      if (!k) return;
      if (e.history && k === key && open) {
        setMessages(e.history);
        setLoading(false);
        setUnread((u) => ({ ...u, [k]: 0 }));
      }
      const m = e.message;
      if (!m) return;
      if (m.author === me && pending === k) {
        setPending("");
        if (input.current && key === k) input.current.value = "";
      }
      if (open && key === k) setMessages((old) => [...old, m].slice(-100));
      else if (m.author !== me) {
        setUnread((u) => ({ ...u, [k]: (u[k] || 0) + 1 }));
        if (!open) options.message?.("Nova mensagem de " + m.name);
      }
    };
    return () => {
      delete options.chat;
    };
  }, [options, open, key, me, pending]);
  useEffect(() => {
    setError("");
    setLoading(true);
    setMessages([]);
    if (!open || !me || !key) return;
    const timer = setTimeout(
      () => options.emit?.({ type: "chat", key, op: "history" }),
      120,
    );
    return () => clearTimeout(timer);
  }, [open, key, me, options]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, loading]);
  if (!open) return null;
  if (!me) return <p>Aguardando conexão…</p>;
  const channels = [
    general
      ? { id: "general", name: "Geral · MedSafe" }
      : { id: "", name: "Escolha uma conversa" },
    ...(room === null
      ? []
      : [{ id: "room", name: "Sala · " + rooms[room][0] }]),
    ...contacts.map((c) => ({ ...c, name: "Privado · " + c.name })),
  ];
  return (
    <div className="chat">
      <select
        aria-label="Conversa"
        value={key}
        onChange={(e) => choose(e.target.value)}
      >
        {channels.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {unread[c.id] ? " (" + unread[c.id] + ")" : ""}
          </option>
        ))}
      </select>
      <small>
        {!key
          ? "Selecione uma sala ou pessoa"
          : key === "general"
            ? "Todos os colaboradores"
            : key === "room"
              ? "Só ocupantes da sala · apagado ao esvaziar"
              : "Conversa privada"}
      </small>
      <div className="chat-log" role="log" ref={list}>
        {!key
          ? null
          : loading
            ? "Carregando…"
            : messages.length === 0
              ? "Envie a primeira mensagem."
              : messages.map((m, i) => (
                  <div key={i} className={m.author === me ? "own" : ""}>
                    <small>
                      {m.author === me ? "Você" : m.name} ·{" "}
                      {new Date(m.sent).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                    {m.body}
                  </div>
                ))}
      </div>
      {error && <span role="alert">{error}</span>}
      {key && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = input.current?.value.trim();
            if (!body || pending || loading) return;
            setPending(key);
            setError("");
            options.emit?.({ type: "chat", op: "send", body, key });
          }}
        >
          <input
            key={key}
            ref={input}
            aria-label="Mensagem"
            placeholder="Escreva uma mensagem…"
            maxLength={1000}
            readOnly={!!pending}
            autoComplete="off"
          />
          <button title="Enviar mensagem" disabled={loading || !!pending}>
            <Send size={18} />
          </button>
        </form>
      )}
    </div>
  );
}
