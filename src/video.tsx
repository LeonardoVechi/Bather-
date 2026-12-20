import { constraints, qualities } from "./media";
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
    <figure
      tabIndex={0}
      role="button"
      title="Ampliar participante"
      onClick={(e) => {
        void e.currentTarget.requestFullscreen?.().catch(() => {});
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.click();
      }}
      className={talking ? "speaker" : ""}
    >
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
  const [sound, setSound] = useState(false),
    [mode, setMode] = useState("auto"),
    [quality, setQuality] = useState(Number(localStorage.batherQuality) || 0);
  const [weak, setWeak] = useState(false);
  const [camera, setCamera] = useState(localStorage.batherCamera || ""),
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
      await call.share(sound);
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
  const compact =
    members.length > 2 || weak || call.options.metrics.latency > 250;
  useEffect(() => {
    let active = true;
    const timer = setInterval(async () => {
      if (call.live) {
        setWeak(call.live.localParticipant.connectionQuality === "poor");
        return;
      }
      let slow = false;
      for (const pc of call.links.values()) {
        const report = await pc.getStats().catch(() => null);
        report?.forEach((s) => {
          if (
            (s.type === "candidate-pair" && s.currentRoundTripTime > 0.25) ||
            (s.type === "remote-inbound-rtp" && s.fractionLost > 0.05)
          )
            slow = true;
        });
      }
      if (active) setWeak(slow);
    }, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [call]);
  useEffect(() => {
    if (!track) return;
    // Keep the existing device and reduce upstream load for group calls.
    void track.applyConstraints(constraints(quality, compact)).catch(() => {}); // Keep the negotiated format on fixed-format cameras.
  }, [track, compact, quality]);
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
        <div
          className={
            "videos " +
            (mode === "auto" ? (presenter ? "present" : "compact") : mode)
          }
        >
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
      <div ref={controls} className="video-controls">
        <button
          className="screen-toggle"
          aria-pressed={!!call.display}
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
          aria-pressed={!!call.camera}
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
      {weak && <small>Conexão de mídia instável</small>}
      {call.mic?.readyState === "ended" && (
        <div role="alert">
          Microfone desconectado. Escolha outro em Dispositivos.
        </div>
      )}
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
          {"setSinkId" in call.ctx && (
            <label>
              Saída de áudio
              <select
                onChange={(e) =>
                  void (
                    call.ctx as AudioContext & {
                      setSinkId: (id: string) => Promise<void>;
                    }
                  )
                    .setSinkId(e.target.value)
                    .catch(() => setError("Saída indisponível."))
                }
              >
                <option value="">Padrão</option>
                {inputs("audiooutput", "Saída")}
              </select>
            </label>
          )}
          <label>
            Qualidade da câmera
            <select
              value={quality}
              onChange={(e) => {
                localStorage.batherQuality = e.target.value;
                setQuality(+e.target.value);
              }}
            >
              {qualities.map((label, i) => (
                <option key={i} value={i}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Visualização
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="auto">Automática</option>
              <option value="grid">Grade</option>
              <option value="present">Apresentação</option>
              <option value="compact">Compacta</option>
            </select>
          </label>
          <label>
            Qualidade da tela
            <select
              value={call.screenQuality}
              onChange={(e) => {
                call.screenQuality = +e.target.value;
                refresh((n) => n + 1);
                void call.display
                  ?.applyConstraints(call.screenConstraints())
                  .catch(() => setError("Formato indisponível."));
              }}
            >
              <option value={0}>Original</option>
              <option value={720}>720p</option>
              <option value={1080}>1080p</option>
            </select>
          </label>
          <label>
            Som da tela, se disponível
            <input
              type="checkbox"
              disabled={!!call.display}
              checked={sound}
              onChange={(e) => setSound(e.target.checked)}
            />
          </label>
          {members
            .filter((m) => m.uid !== self)
            .map((m) => (
              <label key={m.uid}>
                Volume · {m.name}
                <input
                  type="range"
                  max="100"
                  defaultValue={(call.volumes.get(m.uid) ?? 1) * 100}
                  onChange={(e) =>
                    call.volumes.set(m.uid, +e.target.value / 100)
                  }
                />
              </label>
            ))}
        </div>
      )}
      {error && <div role="alert">{error}</div>}
    </>
  );
}
