import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { rooms } from "./map";
import type { Options } from "./game";
import { Agenda, CalendarEntry } from "./agenda";
export type Message = {
  id: string | number;
  author: string;
  name: string;
  body: string;
  sent: string;
  extra?: {
    cancelled?: boolean;
    reply?: { name: string; body: string };
    file?: string;
    event?: { start: string; end: string; zone: number };
  };
};
type Contact = { id: string; name: string };
export type ChatEvent = {
  cancelled?: number;
  agenda?: Message[];
  download?: { id: string | number; name: string; data: string };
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
  agenda,
  travel,
  general,
  options,
  open,
  count,
}: {
  agenda: boolean;
  travel: (zone: number) => void;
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
  const [reply, quote] = useState<Message>();
  const [file, attach] = useState<File>();
  const [events, schedule] = useState<Message[]>([]);
  const [created, refresh] = useState(0);
  const reminded = useRef(new Set<Message["id"]>());
  const requested = useRef<Message["id"] | null>(null);
  useEffect(() => {
    if (me) options.emit?.({ type: "chat", op: "agenda" });
  }, [me, options, agenda]);
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      for (const m of events) {
        const start = Date.parse(m.extra!.event!.start);
        if (
          now >= start - 300000 &&
          now < start &&
          !reminded.current.has(m.id)
        ) {
          reminded.current.add(m.id);
          options.notify?.("meetings", "Reunião em breve · " + m.body);
        }
      }
      if (events.some((m) => Date.parse(m.extra!.event!.end) <= now))
        schedule(events.filter((m) => Date.parse(m.extra!.event!.end) > now));
    };
    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [events, options]);
  useEffect(
    () => count(Object.values(unread).reduce((a, b) => a + b, 0)),
    [unread, count],
  );
  useEffect(() => {
    options.chat = (e) => {
      if (e.agenda) schedule(e.agenda);
      if (e.cancelled) {
        schedule((old) => old.filter((m) => m.id !== e.cancelled));
        setMessages((old) =>
          old.map((m) =>
            m.id === e.cancelled ? { ...m, extra: { cancelled: true } } : m,
          ),
        );
        options.notify?.(
          "meetings",
          "Uma reunião foi cancelada. Confira a agenda.",
        );
      }
      if (
        e.download &&
        e.download.id === requested.current &&
        e.key === key &&
        open
      ) {
        requested.current = null;
        const a = document.createElement("a");
        a.download = e.download.name;
        a.href = "data:application/octet-stream;base64," + e.download.data;
        a.click();
      }
      if (e.reset) {
        setMe("");
        schedule([]);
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
      if (m.extra?.event) {
        schedule((old) =>
          [m, ...old.filter((x) => x.id !== m.id)].sort((a, b) =>
            a.extra!.event!.start.localeCompare(b.extra!.event!.start),
          ),
        );
        if (m.author === me) refresh((n) => n + 1);
      }
      if (m.author === me && pending === k) {
        setPending("");
        quote(undefined);
        attach(undefined);
        if (input.current && key === k) input.current.value = "";
      }
      if (open && key === k) setMessages((old) => [...old, m].slice(-100));
      if (m.author !== me && (!open || key !== k || document.hidden)) {
        setUnread((u) => ({ ...u, [k]: (u[k] || 0) + 1 }));
        options.notify?.(
          m.extra?.event ? "meetings" : "messages",
          (m.extra?.event ? "Convite de " : "Nova mensagem de ") + m.name,
        );
      }
    };
    return () => {
      delete options.chat;
    };
  }, [options, open, key, me, pending]);
  useEffect(() => {
    setError("");
    quote(undefined);
    attach(undefined);
    requested.current = null;
    setLoading(true);
    setMessages([]);
    if (!open || !me || !key) return;
    const timer = setTimeout(
      () => options.emit?.({ type: "chat", key, op: "history" }),
      120,
    );
    return () => clearTimeout(timer);
  }, [open, key, me, options, agenda]);
  useEffect(() => {
    const read = () => {
      if (open && key && !document.hidden)
        setUnread((u) => ({ ...u, [key]: 0 }));
    };
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [open, key]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, loading]);
  if (!open && !agenda) return null;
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
  if (agenda)
    return (
      <Agenda
        me={me}
        cancel={(id) => options.emit?.({ type: "chat", op: "cancelEvent", id })}
        key={created}
        events={events}
        channels={channels}
        travel={travel}
        busy={!!pending}
        error={error}
        send={(channel, body, event) => {
          setError("");
          setPending(channel);
          options.emit?.({
            type: "chat",
            op: "send",
            key: channel,
            body,
            event,
          });
        }}
      />
    );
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
                  <div key={m.id ?? i} className={m.author === me ? "own" : ""}>
                    <small>
                      {m.author === me ? "Você" : m.name} ·{" "}
                      {new Date(m.sent).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                    {m.extra?.reply && (
                      <blockquote>
                        {m.extra.reply.name} · {m.extra.reply.body}
                      </blockquote>
                    )}
                    {m.body}
                    <CalendarEntry message={m} />
                    {m.extra?.file && (
                      <button
                        onClick={() => {
                          requested.current = m.id;
                          options.emit?.({
                            type: "chat",
                            op: "download",
                            key,
                            id: m.id,
                          });
                        }}
                      >
                        Baixar {m.extra.file}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        quote(m);
                        input.current?.focus();
                      }}
                    >
                      Responder
                    </button>
                  </div>
                ))}
      </div>
      {error && <span role="alert">{error}</span>}
      {reply && (
        <button onClick={() => quote(undefined)}>
          ✕ {reply.name} · {reply.body.slice(0, 50)}
        </button>
      )}
      {file && <button onClick={() => attach(undefined)}>✕ {file.name}</button>}
      {key && (
        <div className="chat-tools">
          {["👍", "❤️", "😂", "🎉", "👋"].map((v) => (
            <button
              key={v}
              onClick={() => {
                const el = input.current;
                if (!el || el.value.length + v.length > 1000) return;
                el.setRangeText(
                  v,
                  el.selectionStart ?? 0,
                  el.selectionEnd ?? 0,
                  "end",
                );
                el.focus();
              }}
            >
              {v}
            </button>
          ))}
          <label>
            Anexar
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.txt,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (!f.size || f.size > 32768) {
                  setError("Use um arquivo de 1 byte a 32 KB.");
                  return;
                }
                setError("");
                attach(f);
              }}
            />
          </label>
          <small>PNG, JPG, PDF ou TXT · até 32 KB</small>
        </div>
      )}
      {key && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = input.current?.value.trim() ?? "";
            if ((!body && !file) || pending || loading) return;
            setPending(key);
            setError("");
            const send = (attachment?: object) =>
              options.emit?.({
                type: "chat",
                op: "send",
                body,
                key,
                reply: reply?.id,
                file: attachment,
              });
            if (!file) return send();
            const reader = new FileReader();
            reader.onerror = () => {
              setError("Falha ao ler anexo.");
              setPending("");
            };
            reader.onload = () =>
              send({
                name: file.name,
                data: String(reader.result).split(",")[1],
              });
            reader.readAsDataURL(file);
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
