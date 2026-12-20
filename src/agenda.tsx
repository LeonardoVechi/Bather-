import { useState } from "react";
import { rooms } from "./map";
import type { Message } from "./chat";

function stamp(date: string) {
  return new Date(date)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(".000Z", "Z")
    .replace(/\.\d{3}Z$/, "Z");
}
function escape(text: string) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
}
export function CalendarEntry({ message: m }: { message: Message }) {
  const event = m.extra?.event;
  if (m.extra?.cancelled) return <small>Reunião cancelada</small>;
  if (!event) return null;
  const room = rooms[event.zone][0];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bather//Agenda//PT",
    "BEGIN:VEVENT",
    "UID:" + m.author + "-" + m.id + "@bather",
    "DTSTAMP:" + stamp(m.sent),
    "DTSTART:" + stamp(event.start),
    "DTEND:" + stamp(event.end),
    "SUMMARY:" + escape(m.body),
    "LOCATION:" + escape(room),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  const ics = lines
    .map((line) => line.match(/.{1,18}/gu)?.join("\r\n ") ?? "")
    .join("\r\n");
  return (
    <section className="event-info">
      <span>
        {new Date(event.start).toLocaleString("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        })}{" "}
        até{" "}
        {new Date(event.end).toLocaleTimeString("pt-BR", {
          timeStyle: "short",
        })}{" "}
        · {room}
      </span>
      <a
        download="reuniao.ics"
        href={"data:text/calendar;charset=utf-8," + encodeURIComponent(ics)}
      >
        Adicionar ao calendário (.ics)
      </a>
    </section>
  );
}

export function Agenda({
  me,
  cancel,
  events,
  channels,
  travel,
  send,
  busy,
  error,
}: {
  me: string;
  cancel: (id: Message["id"]) => void;
  events: Message[];
  channels: { id: string; name: string }[];
  travel: (zone: number) => void;
  send: (
    key: string,
    title: string,
    event: { start: string; minutes: number; zone: number },
  ) => void;
  busy: boolean;
  error: string;
}) {
  const [show, toggle] = useState(false);
  return (
    <section className="agenda">
      <button className="save" onClick={() => toggle(!show)}>
        {show ? "Fechar formulário" : "Agendar reunião"}
      </button>
      {show && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const date = new Date(String(f.get("start")));
            if (!Number.isFinite(date.getTime())) return;
            send(String(f.get("channel")), String(f.get("title")).trim(), {
              start: date.toISOString(),
              minutes: Number(f.get("minutes")),
              zone: Number(f.get("zone")),
            });
          }}
        >
          <label>
            Título
            <input name="title" required maxLength={100} pattern=".*\S.*" />
          </label>
          <label>
            Compartilhar com
            <select name="channel" required>
              <option value="">Selecione</option>
              {channels
                .filter((c) => c.id && c.id !== "room")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Início no horário local
            <input name="start" type="datetime-local" required />
          </label>
          <label>
            Duração
            <select name="minutes" defaultValue="30">
              {[15, 30, 45, 60, 90, 120].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </label>
          <label>
            Sala
            <select name="zone" defaultValue="1">
              {rooms.slice(0, 3).map(([name], i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p>
            O convite será enviado pelo chat. A sala continua sujeita à lotação
            e às permissões de entrada.
          </p>
          <button className="save" disabled={busy}>
            Enviar convite
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <h3>Próximas reuniões</h3>
      {!events.length && <p>Nenhuma reunião agendada.</p>}
      {events.map((m) => (
        <article key={m.id}>
          <strong>{m.body}</strong>
          <small>Organização · {m.name}</small>
          <CalendarEntry message={m} />
          <button onClick={() => travel(m.extra!.event!.zone)}>
            Ir até a sala
          </button>
          {m.author === me && (
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Cancelar esta reunião para todos os convidados? Eventos já exportados precisam ser removidos no calendário.",
                  )
                )
                  cancel(m.id);
              }}
            >
              Cancelar reunião
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
