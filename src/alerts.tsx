import { useEffect, useRef, useState } from "react";
import type { Options } from "./game";

const defaults = {
  messages: true,
  calls: true,
  meetings: true,
  quiet: false,
  desktop: false,
  volume: 30,
};
export type Topic = "messages" | "calls" | "meetings";

export function Alerts({
  options,
  account,
  open,
}: {
  options: Options;
  account: string;
  open: boolean;
}) {
  const key = "bather.alerts." + account;
  const [prefs, set] = useState<typeof defaults>(() => {
    try {
      return { ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") };
    } catch {
      return defaults;
    }
  });
  const [error, fail] = useState("");
  const sound = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void sound.current?.close();
      sound.current = null;
    },
    [],
  );
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      fail("Preferências válidas só nesta página.");
    }
    function unlock() {
      if (!prefs.volume || prefs.quiet || !window.AudioContext) return;
      const audio = (sound.current ??= new AudioContext());
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    }
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    let last = -Infinity;
    options.notify = (topic, text) => {
      if (prefs.quiet || !prefs[topic]) return;
      options.message?.(text);
      if (performance.now() - last < 800) return;
      last = performance.now();
      const audio = sound.current;
      if (audio?.state === "running" && prefs.volume) {
        const gain = audio.createGain(),
          osc = audio.createOscillator(),
          t = audio.currentTime;
        osc.frequency.value = topic === "calls" ? 660 : 440;
        osc.frequency.setValueAtTime(topic === "calls" ? 880 : 554, t + 0.12);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(prefs.volume * 0.0015, t + 0.02);
        gain.gain.linearRampToValueAtTime(0, t + 0.32);
        osc.connect(gain).connect(audio.destination);
        osc.start();
        osc.stop(t + 0.33);
      }
      if (
        document.hidden &&
        prefs.desktop &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          const n = new Notification("Bather", {
            body: text,
            tag: topic,
            silent: true,
          });
          n.onclick = () => {
            window.focus();
            n.close();
          };
        } catch {
          fail("Alertas do sistema indisponíveis neste dispositivo.");
        }
      }
    };
    return () => {
      delete options.notify;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [prefs, key, options]);
  if (!open) return null;
  return (
    <section className="alerts">
      {(
        [
          ["quiet", "Não perturbe"],
          ["messages", "Mensagens e reações"],
          ["calls", "Convites de chamada"],
          ["meetings", "Reuniões e lembretes"],
          ["desktop", "Alertas do sistema em segundo plano"],
        ] as const
      ).map(([id, label]) => (
        <label key={id}>
          <input
            type="checkbox"
            checked={prefs[id]}
            onChange={async (e) => {
              const value = e.target.checked;
              fail("");
              if (id === "desktop" && value) {
                try {
                  if (
                    !("Notification" in window) ||
                    (await Notification.requestPermission()) !== "granted"
                  )
                    throw Error();
                } catch {
                  fail(
                    "Permissão indisponível. Confira as configurações do navegador.",
                  );
                  return;
                }
              }
              set((p) => ({ ...p, [id]: value }));
            }}
          />
          {label}
        </label>
      ))}
      <label>
        Volume · {prefs.volume}%
        <input
          type="range"
          min="0"
          max="100"
          value={prefs.volume}
          onChange={(e) => set({ ...prefs, volume: +e.target.value })}
        />
      </label>
      <p>
        Não perturbe silencia os alertas. Os convites e contadores continuam
        disponíveis.
      </p>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
