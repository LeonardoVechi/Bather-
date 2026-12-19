import React, { useEffect, useRef, useState } from "react";
import { Video, VideoOff, Settings2, Expand, Minimize } from "lucide-react";
import type { AudioCall, Participant } from "./voice";
import { MonitorUp, MonitorOff } from "lucide-react";

function Presentation({
  track,
  name,
}: {
  track?: MediaStreamTrack;
  name: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = video.current;
    if (!track || !el) return;
    el.srcObject = new MediaStream([track]);
    return () => {
      el.srcObject = null;
    };
  }, [track]);
  return (
    <div className="presentation">
      <strong>
        <MonitorUp size={16} /> {name} está apresentando
      </strong>
      {track ? (
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label={"Tela de " + name}
        />
      ) : (
        <span>Recebendo tela…</span>
      )}
    </div>
  );
}

function Tile({
  track,
  name,
  local,
  talking,
}: {
  track: MediaStreamTrack;
  name: string;
  local: boolean;
  talking: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.srcObject = new MediaStream([track]);
    return () => {
      el.srcObject = null;
    };
  }, [track]);
  return (
    <figure className={talking ? "speaker" : ""}>
      <video
        ref={ref}
        autoPlay
        muted
        playsInline
        className={local ? "mirror" : ""}
      />
      <figcaption>{local ? "Você" : name}</figcaption>
    </figure>
  );
}

export function VideoPanel({
  call,
  members,
  self,
  speaking,
  connected,
}: {
  call: AudioCall;
  members: Participant[];
  self: string;
  speaking: string[];
  connected: boolean;
}) {
  const [, refresh] = useState(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [camera, setCamera] = useState(""),
    [full, setFull] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const [choosing, setChoosing] = useState(false);
  const presenter = members.find((m) => m.presenting);
  async function share() {
    setError("");
    if (call.display) {
      call.stopShare();
      return;
    }
    if (!navigator.mediaDevices.getDisplayMedia) {
      setError(
        "Compartilhamento indisponível. Use Chrome ou Edge com HTTPS ou acesso local.",
      );
      return;
    }
    setChoosing(true);
    try {
      await call.share();
    } catch (e) {
      setError(
        (e as Error).name === "NotAllowedError"
          ? "Compartilhamento cancelado ou sem permissão."
          : "Não foi possível abrir a captura de tela.",
      );
    } finally {
      setChoosing(false);
    }
  }
  const track = call.camera;
  const compact = members.length > 2;
  useEffect(() => {
    if (!track) return;
    // Keep the existing device and reduce upstream load for group calls.
    void track
      .applyConstraints({
        width: { ideal: compact ? 480 : 640 },
        height: { ideal: compact ? 270 : 360 },
        frameRate: { ideal: compact ? 15 : 24, max: compact ? 20 : 30 },
      })
      .catch(() => {}); // Keep the negotiated format on fixed-format cameras.
  }, [track, compact]);
  useEffect(() => {
    const update = () => {
      navigator.mediaDevices
        .enumerateDevices()
        .then(setDevices)
        .catch(() => setError("Não foi possível listar os dispositivos."));
    };
    const fullscreen = () =>
      setFull(
        document.fullscreenElement === controls.current?.closest(".voice"),
      );
    call.changed = () => {
      refresh((n) => n + 1);
      update();
    };
    update();
    navigator.mediaDevices.addEventListener("devicechange", update);
    document.addEventListener("fullscreenchange", fullscreen);
    return () => {
      call.changed = () => {};
      navigator.mediaDevices.removeEventListener("devicechange", update);
      document.removeEventListener("fullscreenchange", fullscreen);
      if (document.fullscreenElement?.classList.contains("voice"))
        void document.exitFullscreen();
    };
  }, [call]);
  async function change(kind: "audio" | "video", id: string, off = false) {
    setBusy(true);
    setError("");
    try {
      await call.changeDevice(kind, id, off);
      if (kind === "video" && !off) setCamera(id);
    } catch (e) {
      const label = kind === "video" ? "câmera" : "microfone";
      setError(
        (e as Error).name === "NotAllowedError"
          ? "Autorize o acesso ao dispositivo no navegador."
          : "Falha ao abrir " + label + ". Verifique se está disponível.",
      );
    } finally {
      setBusy(false);
    }
  }
  const visible = members.filter(
    (m) => (m.uid === self ? call.camera : m.camera) && call.videos.has(m.uid),
  );
  const inputs = (kind: MediaDeviceKind, label: string) =>
    devices
      .filter((d) => d.kind === kind && d.deviceId)
      .map((d, i) => (
        <option key={d.deviceId} value={d.deviceId}>
          {d.label || label + " " + (i + 1)}
        </option>
      ));
  return (
    <>
      {presenter && (
        <Presentation
          track={call.screens.get(presenter.uid)}
          name={presenter.uid === self ? "Você" : presenter.name}
        />
      )}
      {visible.length > 0 && (
        <div className="videos">
          {visible.map((m) => (
            <Tile
              key={m.uid}
              track={call.videos.get(m.uid)!}
              name={m.name}
              local={m.uid === self}
              talking={speaking.includes(m.uid) && !m.muted}
            />
          ))}
        </div>
      )}
      <div ref={controls}>
        <button
          className="screen-toggle"
          disabled={choosing || (!call.display && (!connected || !!presenter))}
          onClick={share}
        >
          {call.display ? <MonitorOff /> : <MonitorUp />}
          {call.display
            ? "Parar apresentação"
            : choosing
              ? "Selecionando…"
              : "Compartilhar tela"}
        </button>
        <button
          className="camera"
          disabled={busy || (!call.camera && !connected)}
          onClick={() => change("video", camera, !!call.camera)}
        >
          {call.camera ? <Video /> : <VideoOff />}
          {call.camera ? "Desligar câmera" : "Ligar câmera"}
        </button>
        <button
          title="Dispositivos"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Settings2 />
          Dispositivos
        </button>
        {(presenter || visible.length > 0 || full) && (
          <button
            title={full ? "Sair da tela cheia" : "Ampliar chamada"}
            onClick={async () => {
              try {
                if (full) await document.exitFullscreen();
                else
                  await controls.current
                    ?.closest(".voice")
                    ?.requestFullscreen();
              } catch {
                setError("Tela cheia indisponível.");
              }
            }}
          >
            {full ? <Minimize /> : <Expand />}
          </button>
        )}
      </div>
      {open && (
        <div className="devices">
          <label>
            Câmera
            <select
              disabled={busy}
              value={call.camera?.getSettings().deviceId || camera}
              onChange={(e) =>
                call.camera
                  ? void change("video", e.target.value)
                  : setCamera(e.target.value)
              }
            >
              <option value="">Padrão do navegador</option>
              {inputs("videoinput", "Câmera")}
            </select>
          </label>
          <label>
            Microfone
            <select
              disabled={busy || !connected}
              value={call.mic?.getSettings().deviceId || ""}
              onChange={(e) => void change("audio", e.target.value)}
            >
              <option value="">Padrão do navegador</option>
              {inputs("audioinput", "Microfone")}
            </select>
          </label>
        </div>
      )}
      {error && <div role="alert">{error}</div>}
    </>
  );
}
