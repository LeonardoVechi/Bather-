import { useEffect, useRef, useState } from "react";
export const qualities = [
  "Automática",
  "360p · 15 FPS",
  "480p · 24 FPS",
  "720p · 30 FPS",
];
export function constraints(
  index: number,
  group: boolean,
): MediaTrackConstraints {
  const [height, fps] = [
    [group ? 270 : 360, group ? 15 : 24],
    [360, 15],
    [480, 24],
    [720, 30],
  ][index] ?? [360, 24];
  return {
    width: { ideal: Math.round((height * 16) / 9) },
    height: { ideal: height },
    frameRate: { ideal: fps, max: fps },
  };
}
export function MediaTest() {
  const video = useRef<HTMLVideoElement>(null),
    meter = useRef<HTMLMeterElement>(null);
  const [devices, list] = useState<MediaDeviceInfo[]>([]),
    [kind, start] = useState(""),
    [error, warn] = useState("");
  const [mic, audio] = useState(localStorage.batherMic || ""),
    [cam, camera] = useState(localStorage.batherCamera || "");
  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media) {
      warn("Use HTTPS ou acesso local.");
      return;
    }
    let done = false,
      timer = 0,
      stream: MediaStream | undefined,
      ctx: AudioContext | undefined;
    const update = () =>
      media
        .enumerateDevices()
        .then((d) => {
          if (!done) list(d);
        })
        .catch(() => {});
    update();
    warn("");
    if (kind) {
      const deviceId = (kind === "video" ? cam : mic) || undefined;
      if (kind === "audio") ctx = new AudioContext();
      media
        .getUserMedia({
          [kind]: { deviceId: deviceId ? { exact: deviceId } : undefined },
        })
        .then((s) => {
          if (done) {
            s.getTracks().forEach((t) => t.stop());
            return;
          }
          stream = s;
          update();
          if (kind === "video" && video.current) video.current.srcObject = s;
          if (ctx) {
            const level = ctx.createAnalyser();
            level.fftSize = 512;
            ctx.createMediaStreamSource(s).connect(level);
            const data = new Uint8Array(512);
            timer = window.setInterval(() => {
              level.getByteTimeDomainData(data);
              if (meter.current)
                meter.current.value =
                  Math.max(...data.map((n) => Math.abs(n - 128))) / 128;
            }, 80);
          }
        })
        .catch(() => {
          if (!done)
            warn(
              "Dispositivo indisponível. Confira a permissão ou escolha outro.",
            );
        });
    }
    return () => {
      done = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
    };
  }, [kind, mic, cam]);
  return (
    <section className="manage media-check">
      <p>
        Teste local. Feche a janela para encerrar a captura. As escolhas ficam
        salvas neste navegador.
      </p>
      {["audio", "video"].map((k) => (
        <label key={k}>
          {k === "audio" ? "Microfone" : "Câmera"}
          <select
            value={k === "audio" ? mic : cam}
            onChange={(e) => {
              const id = e.target.value;
              if (k === "audio") {
                localStorage.batherMic = id;
                audio(id);
              } else {
                localStorage.batherCamera = id;
                camera(id);
              }
            }}
          >
            <option value="">Padrão do navegador</option>
            {devices
              .filter((d) => d.kind === k + "input" && d.deviceId)
              .map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || "Dispositivo " + (i + 1)}
                </option>
              ))}
          </select>
        </label>
      ))}
      <div className="actions">
        <button onClick={() => start(kind === "audio" ? "" : "audio")}>
          {kind === "audio" ? "Parar" : "Testar microfone"}
        </button>
        <button onClick={() => start(kind === "video" ? "" : "video")}>
          {kind === "video" ? "Parar" : "Testar câmera"}
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : kind === "video" ? (
        <video muted playsInline autoPlay ref={video} />
      ) : kind === "audio" ? (
        <meter aria-label="Nível do microfone" ref={meter} />
      ) : null}
      <p>
        Durante a chamada, use Alt + M para silenciar ou ativar o microfone.
      </p>
    </section>
  );
}
