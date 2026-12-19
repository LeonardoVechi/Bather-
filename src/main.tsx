import { Team, Security, Backups } from "./admin";
import { MediaTest } from "./media";
import { Health, Diagnostics } from "./diagnostics";
import { Editor } from "./editor";
import { Wardrobe } from "./wardrobe";
import { defaultLook, validLook } from "./look";
import { Chat } from "./chat";
import { MessageCircle } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Building2,
  MapPin,
  Map,
  Keyboard,
  Minus,
  Plus,
  Maximize,
  Minimize,
  X,
  ChevronDown,
  Navigation,
  Tag,
  UserRound,
  Armchair,
  MousePointer2,
  Settings2,
  LocateFixed,
  ArrowRight,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import { start, type Options, type Peer, dot } from "./game";
import { People } from "./people";
import { Meeting, modes, type RoomInfo, type MeetingEvent } from "./meetings";
import { Voice } from "./voice";
import { rooms } from "./map";
import { avatar } from "./art";
import { Access, Invite, Network, api, type Member } from "./access";
const colors = [
  "#36d9ba",
  "#9784ff",
  "#ff8749",
  "#f25882",
  "#439aff",
  "#ffc84a",
];
function App({ member }: { member: Member | null }) {
  const [, revision] = useState(-1);
  const [unread, setUnread] = useState(0);
  const [zones, setZones] = useState<RoomInfo[]>([]);
  const [door, setDoor] = useState<MeetingEvent["door"]>();
  const [pass, setPass] = useState<MeetingEvent["pass"]>();
  const [requests, setRequests] = useState<string[]>([]);
  const [online, setOnline] = useState("Conectando…");
  const [players, setPlayers] = useState<Peer[]>([]),
    [self, setSelf] = useState(""),
    [offline, setOffline] = useState<Pick<Peer, "name" | "tone" | "look">[]>(
      [],
    );
  const [people, setPeople] = useState(false),
    [selected, setSelected] = useState(""),
    [notice, setNotice] = useState("");
  const timer = useRef(0);
  const state = players.find((p) => p.uid === self)?.state || "Disponível";
  useEffect(() => () => clearTimeout(timer.current), []);
  const [error, setError] = useState("");
  async function exit(all = false) {
    try {
      await api(all ? "logout-all" : "logout", {});
      location.reload();
    } catch {
      setError("Falha ao sair. Tente novamente.");
    }
  }
  const mount = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(
      member?.name || localStorage.batherName || "Você",
    ),
    [tone, setTone] = useState(
      member?.tone || localStorage.batherColor || colors[0],
    );
  const [look, setLook] = useState(
    member?.look ??
      (validLook(localStorage.batherLook)
        ? localStorage.batherLook
        : defaultLook),
  );
  const [room, setRoom] = useState(3),
    [sit, setSit] = useState(false),
    [panel, setPanel] = useState(""),
    [zoom, setZoom] = useState(100),
    [labels, setLabels] = useState(true),
    [full, setFull] = useState(false);
  const settings = useRef<Options>({
    limit: [20, 30, 60].includes(+localStorage.batherFPS)
      ? +localStorage.batherFPS
      : 30,
    metrics: {
      state: "Conectando",
      fps: 0,
      rx: 0,
      tx: 0,
      calls: "",
      latency: -1,
    },
    layoutEvent: (e) => {
      if (e.layout) revision(e.layout.version);
      if (e.saved) settings.current.message?.("Mapa salvo para todos.");
    },
    meeting: (event) => {
      if (event.rooms) setZones(event.rooms);
      if (event.requests) setRequests(event.requests);
      if (event.door) {
        setDoor(event.door);
        setPanel("Entrada na sala");
      }
      if (event.pass) {
        setPass(event.pass);
        setPanel("Convite para sala");
      }
      if (event.roomMessage?.includes("removeu")) setPanel("");
    },
    roster: (players, uid) => {
      setPlayers(players);
      setSelf(uid);
      if (!uid) {
        setDoor(undefined);
        setPass(undefined);
        setRequests([]);
        setZones([]);
        setPanel((p) =>
          ["Gerenciar sala", "Entrada na sala", "Convite para sala"].includes(p)
            ? ""
            : p,
        );
      }
    },
    offline: setOffline,
    select: (uid) => {
      setSelected(uid);
      setPeople(true);
    },
    message: (text) => {
      setNotice(text);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setNotice(""), 3200);
    },
    tone,
    look,
    labels,
    paused: false,
    zoom: 1,
    go: null,
  });
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(
    () =>
      start(
        mount.current!,
        settings.current,
        (i, s) => {
          setRoom(i);
          setSit(s);
        },
        member ? setOnline : undefined,
      ),
    [],
  );
  useEffect(() => {
    Object.assign(settings.current, {
      tone,
      look,
      labels,
      paused: !!panel,
      zoom: zoom / 100,
    });
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel, look, tone, zoom, labels]);
  useEffect(() => {
    function change() {
      setFull(!!document.fullscreenElement);
    }
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  const travel = (i: number) => {
    settings.current.go = i;
    setPanel("");
  };
  const zone = zones[room];
  const manage = (op: string, to?: string) =>
    settings.current.emit?.({ type: "room", op, to, zone: room });
  useEffect(() => {
    if (!zone || zone.owner !== self) setRequests([]);
  }, [room, zone?.owner, self]);
  const portrait = avatar(tone, 0, 0, false, look).toDataURL();
  return (
    <>
      <header>
        <div className="logo">
          <svg viewBox="0 0 32 32" width="34" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M3 2h19v3h4v4h2v5h-4v4h4v8h-4v4H3zM11 8v5h9V8zm0 11v5h10v-5z"
            />
          </svg>
          Bather
        </div>
        <span className="divider" />
        <div className="company">
          <Building2 size={18} />
          MedSafe
        </div>
        <button
          className="status"
          title="Pessoas e disponibilidade"
          disabled={!member}
          onClick={() => setPeople(!people)}
        >
          <i style={{ background: dot(state) }} />
          {member ? online : "Modo local"}
        </button>
        {member && (
          <button title="Chat" onClick={() => setPanel("Chat")}>
            <MessageCircle />
            {unread > 0 && <b aria-live="polite">{unread}</b>}
          </button>
        )}{" "}
        {member && (
          <button title="Diagnóstico" onClick={() => setPanel("Desempenho")}>
            <Health options={settings.current} />
          </button>
        )}
        <button title="Configurações" onClick={() => setPanel("Configurações")}>
          <Settings2 />
        </button>
        <button
          title={full ? "Sair da tela cheia" : "Tela cheia"}
          onClick={() =>
            full
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
          }
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      </header>
      <main>
        {zone && self && (
          <button
            className="room-tools"
            onClick={() => setPanel("Gerenciar sala")}
          >
            {rooms[room][0]} · {zone.count}/{zone.limit}{" "}
            {zone.locked ? "🔒" : ""}{" "}
            {requests.length
              ? " · " + requests.length + " pedido(s)"
              : " · Participantes"}
          </button>
        )}
        {member && (
          <Voice options={settings.current} players={players} self={self} />
        )}
        {people && (
          <People
            options={settings.current}
            players={players}
            self={self}
            offline={offline}
            selected={selected}
            close={() => {
              setPeople(false);
              setSelected("");
            }}
          />
        )}
        {notice && (
          <div role="status" className="wave">
            {notice}
          </div>
        )}
        <div id="map" ref={mount} />
        {rooms.map(([n], i) => (
          <button key={i} className="place" hidden onClick={() => travel(i)}>
            {n}
            {zones[i] && (
              <span title={modes[i]}>
                {zones[i].locked
                  ? "🔒"
                  : i === 0
                    ? "🔑"
                    : i === 2
                      ? "🔔"
                      : "🟢"}{" "}
                {zones[i].count}/{zones[i].limit}
              </span>
            )}
          </button>
        ))}
        <div id="tag">
          <i style={{ background: dot(state) }} />
          {name}
        </div>
        {sit && (
          <aside>
            <Armchair size={16} /> E para levantar
          </aside>
        )}
      </main>
      <footer>
        <button
          className="profile"
          title="Editar personagem"
          onClick={() => setPanel("Meu personagem")}
        >
          <img src={portrait} />
          <span>
            {name}
            <small style={{ color: dot(state) }}>
              {sit ? "Sentado · " : ""}
              {state}
            </small>
          </span>
          <ChevronDown size={15} />
        </button>
        <div className="dock">
          <button
            className="current"
            title="Ir para um ambiente"
            onClick={() => setPanel("Ambientes")}
          >
            <MapPin />
            {rooms[room][0]}
            <ChevronDown size={15} />
          </button>
          <button title="Ambientes" onClick={() => setPanel("Ambientes")}>
            <Map />
            <span>Ambientes</span>
          </button>
          <button title="Controles" onClick={() => setPanel("Controles")}>
            <Keyboard />
            <span>Controles</span>
          </button>
        </div>
        <div className="zoom">
          <button
            title="Diminuir zoom"
            disabled={zoom <= 100}
            onClick={() => setZoom(zoom - 25)}
          >
            <Minus />
          </button>
          <button title="Restaurar zoom" onClick={() => setZoom(100)}>
            {zoom}%
          </button>
          <button
            title="Aumentar zoom"
            disabled={zoom >= 250}
            onClick={() => setZoom(zoom + 25)}
          >
            <Plus />
          </button>
        </div>
      </footer>
      <dialog
        className={
          panel === "Editar ambientes" || panel === "Equipe" ? "wide" : ""
        }
        ref={dialog}
        onCancel={() => setPanel("")}
        onClick={(e) => {
          if (e.target === dialog.current) setPanel("");
        }}
      >
        <article>
          <h2>
            {panel}
            <button title="Fechar" onClick={() => setPanel("")}>
              <X />
            </button>
          </h2>
          {member && (
            <Chat
              general={member.general}
              options={settings.current}
              open={panel === "Chat"}
              count={setUnread}
            />
          )}{" "}
          {panel === "Entrada na sala" && door && (
            <>
              <p>
                {rooms[door.zone][0]} · {door.reason}
              </p>
              {door.ask && (
                <button
                  className="save"
                  onClick={() => {
                    settings.current.emit?.({
                      type: "room",
                      zone: door.zone,
                      op: "knock",
                    });
                    setPanel("");
                  }}
                >
                  Solicitar entrada
                </button>
              )}
              <button className="row" onClick={() => setPanel("")}>
                Cancelar
              </button>
            </>
          )}
          {panel === "Convite para sala" && pass && (
            <>
              <p>
                {pass.from} autorizou sua entrada em {rooms[pass.zone][0]} por
                um minuto. O microfone e a câmera continuam desligados até você
                ativá-los.
              </p>
              <button className="save" onClick={() => travel(pass.zone)}>
                Ir para a sala
              </button>
              <button className="row" onClick={() => setPanel("")}>
                Agora não
              </button>
            </>
          )}
          {panel === "Gerenciar sala" && zone && (
            <Meeting
              room={room}
              info={zone}
              players={players}
              self={self}
              requests={requests}
              send={manage}
              leave={() => travel(3)}
            />
          )}
          {panel === "Ambientes" && (
            <>
              <p>Escolha um destino para caminhar até lá.</p>
              {rooms.map(([n], i) => (
                <button key={n} className="row" onClick={() => travel(i)}>
                  {room === i ? <LocateFixed /> : <Navigation />}
                  {n}
                  {zones[i] && (
                    <small>
                      {zones[i].locked ? "Trancada" : modes[i]} ·{" "}
                      {zones[i].count}/{zones[i].limit}
                    </small>
                  )}
                  <ArrowRight />
                </button>
              ))}
            </>
          )}
          {panel === "Controles" && (
            <>
              <p>
                <Keyboard /> WASD ou setas para andar
              </p>
              <p>
                <MousePointer2 /> Clique no piso para caminhar
              </p>
              <p>
                <Armchair /> Clique na cadeira para sentar. Use E para levantar
                ou sentar de novo.
              </p>
              <p>
                <Map /> Ambientes traça uma rota até a sala.
              </p>
              <p>
                <UserRound /> Clique no avatar para editar seu perfil.
              </p>
            </>
          )}
          {panel === "Áudio e vídeo" && <MediaTest />}
          {panel === "Desempenho" && (
            <Diagnostics
              options={settings.current}
              people={players.length}
              local={!member}
            />
          )}
          {panel === "Configurações" && (
            <>
              <button className="row" onClick={() => setPanel("Áudio e vídeo")}>
                Testar áudio e vídeo
                <ArrowRight />
              </button>
              <button className="row" onClick={() => setPanel("Desempenho")}>
                Desempenho e diagnóstico
                <ArrowRight />
              </button>
              <button className="row" onClick={() => setLabels(!labels)}>
                <Tag />
                Nomes dos ambientes <b>{labels ? "Visíveis" : "Ocultos"}</b>
              </button>
              <button
                className="row"
                onClick={() => setPanel("Meu personagem")}
              >
                <UserRound />
                Meu personagem
                <ArrowRight />
              </button>
              {member?.admin && (
                <button
                  className="row edit-office"
                  onClick={() => setPanel("Editar ambientes")}
                >
                  <Map />
                  Editar ambientes
                  <ArrowRight />
                </button>
              )}
              {member && (
                <>
                  <button
                    className="row"
                    onClick={() => setPanel("Senha e acessos")}
                  >
                    Senha e acessos
                    <ArrowRight />
                  </button>
                  {(member.admin || member.role === "Gestor") && (
                    <button
                      className="row team-entry"
                      onClick={() => setPanel("Equipe")}
                    >
                      Equipe
                      <ArrowRight />
                    </button>
                  )}
                  {member.admin && location.hostname === "127.0.0.1" && (
                    <button
                      className="row backup-entry"
                      onClick={() => setPanel("Backups")}
                    >
                      Backups
                      <ArrowRight />
                    </button>
                  )}
                </>
              )}
              {member?.admin && location.hostname === "127.0.0.1" && (
                <button
                  className="row"
                  onClick={() => setPanel("Acesso em rede")}
                >
                  Acesso em rede
                  <ArrowRight />
                </button>
              )}
              {member?.admin && (
                <button
                  className="row"
                  onClick={() => setPanel("Convidar colaborador")}
                >
                  Convidar colaborador
                  <ArrowRight />
                </button>
              )}
              {member && (
                <>
                  <p>
                    {member.email} · {member.department}
                  </p>
                  <button className="row" onClick={() => exit()}>
                    Sair da conta
                  </button>
                  <button className="row" onClick={() => exit(true)}>
                    Encerrar todas as sessões
                  </button>
                </>
              )}
              <p>
                Bather 0.6.3 ·{" "}
                {member
                  ? member.admin
                    ? "Administrador"
                    : member.role
                  : "Demonstração individual"}
              </p>
            </>
          )}
          {panel === "Convidar colaborador" && <Invite />}
          {panel === "Acesso em rede" && <Network />}
          {member && panel === "Equipe" && (
            <Team
              member={member}
              invite={() => setPanel("Convidar colaborador")}
            />
          )}
          {member && panel === "Senha e acessos" && <Security />}
          {member?.admin && panel === "Backups" && <Backups />}
          {error && <p role="alert">{error}</p>}
          {member?.admin && panel === "Editar ambientes" && (
            <Editor
              options={settings.current}
              players={players}
              close={() => setPanel("")}
            />
          )}
          {panel === "Meu personagem" && (
            <Wardrobe
              name={name}
              tone={tone}
              look={look}
              colors={colors}
              save={async (n, tone, look) => {
                if (member) {
                  await api("profile", { name: n, tone, look });
                } else {
                  localStorage.batherName = n;
                  localStorage.batherColor = tone;
                  localStorage.batherLook = look;
                }
                setName(n);
                setTone(tone);
                setLook(look);
                setPanel("");
              }}
            />
          )}
        </article>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <Access>{(member) => <App key={member?.email} member={member} />}</Access>,
);
