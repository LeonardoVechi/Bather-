import React, { useState, useMemo } from "react";
import { X, LocateFixed, Footprints, Users, Check, Search } from "lucide-react";
import { type Options, type Peer, dot, states } from "./game";
import { avatar } from "./art";
import { locationAt, rooms } from "./map";
type Profile = Pick<Peer, "name" | "tone" | "look">;
function Face({ person }: { person: Profile }) {
  const src = useMemo(
    () => avatar(person.tone, 0, 0, false, person.look).toDataURL(),
    [person.tone, person.look],
  );
  return <img src={src} alt="" />;
}
export function People({
  manualState,
  chooseState,
  options,
  players,
  offline,
  self,
  selected,
  close,
}: {
  manualState: string;
  chooseState: (value: string) => void;
  options: Options;
  players: Peer[];
  offline: Profile[];
  self: string;
  selected: string;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [note, setNote] = useState("");
  React.useEffect(() => {
    if (selected)
      document
        .querySelector(".people .actions")
        ?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const normalized = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const matches = (p: Profile) =>
    normalized(p.name).includes(normalized(query.trim()));
  const list = players.filter(
    (p) => p.uid !== self && matches(p) && (!filter || p.state === filter),
  );
  const absent = filter ? [] : offline.filter(matches);
  const me = players.find((p) => p.uid === self);
  const details = (p: Peer) => (
    <>
      <span>
        <i style={{ background: dot(p.state) }} /> {p.state} ·{" "}
        {rooms[locationAt(p)][0]}
      </span>
      {p.note && <span>{p.note}</span>}
    </>
  );
  function act(uid: string, walk: boolean) {
    options.action = { uid, walk };
    close();
  }
  return (
    <section
      className="people"
      aria-label="Colaboradores"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <h2>
        <Users size={20} /> Pessoas
        <button title="Fechar pessoas" onClick={close}>
          <X />
        </button>
      </h2>
      {me && (
        <>
          <div className="person">
            <Face person={me} />
            <div>
              {me.name} (você){details(me)}
            </div>
          </div>
          <div
            className="states"
            role="group"
            aria-label="Minha disponibilidade"
          >
            {states.map((s) => (
              <button
                key={s}
                aria-pressed={manualState === s}
                onClick={() => chooseState(s)}
              >
                <i style={{ background: dot(s) }} />
                {s}
                {manualState === s && <Check />}
              </button>
            ))}
          </div>
          <p className="presence-hint" role="status">
            {manualState !== "Disponível"
              ? "Escolha Disponível para voltar às mudanças automáticas."
              : me.state === "Disponível"
                ? "O status muda durante chamadas e após 5 minutos sem atividade."
                : `Status automático · ${me.state}`}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              options.emit?.({ type: "note", value: note.trim() });
              setNote("");
            }}
          >
            <input
              maxLength={60}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mensagem de status"
              aria-label="Mensagem de status"
            />
            <button
              disabled={!note.trim() && !me.note}
              title={note ? "Salvar mensagem" : "Limpar mensagem"}
            >
              {note || !me.note ? "Salvar" : "Limpar"}
            </button>
          </form>
        </>
      )}
      <label className="people-search">
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar colega"
          placeholder="Buscar colega"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <select
        aria-label="Filtrar colegas por disponibilidade"
        className="presence-filter"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="">Todos os estados</option>
        {states.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <h3>Online · {list.length}</h3>
      {list.map((p) => (
        <div key={p.uid}>
          <button
            className="person"
            aria-expanded={selected === p.uid}
            onClick={() => options.select?.(selected === p.uid ? "" : p.uid)}
          >
            <Face person={p} />
            <div>
              {p.name}
              {details(p)}
            </div>
          </button>
          {selected === p.uid && (
            <div className="actions">
              <button onClick={() => act(p.uid, false)}>
                <LocateFixed />
                Localizar
              </button>
              <button onClick={() => act(p.uid, true)}>
                <Footprints />
                Ir até
              </button>
              <div role="group" aria-label={`Reagir para ${p.name}`}>
                {["👋", "👏", "👍", "❤️", "🎉"].map((v, i) => (
                  <button
                    key={v}
                    title={
                      ["Acenar", "Aplaudir", "Curtir", "Coração", "Comemorar"][
                        i
                      ]
                    }
                    onClick={() => {
                      options.emit?.({ type: "reaction", value: v, to: p.uid });
                      close();
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
      {!list.length && (
        <p>
          {filter
            ? "Nenhum colega com esse status na busca."
            : query
              ? "Nenhum colega encontrado online."
              : "Nenhum outro colega online."}
        </p>
      )}
      {absent.length > 0 && <h3>Offline · {absent.length}</h3>}
      {absent.map((p, i) => (
        <div className="person offline" key={i}>
          <Face person={p} />
          {p.name}
        </div>
      ))}
    </section>
  );
}
