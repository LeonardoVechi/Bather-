import { useEffect, useState } from "react";
import type { Options } from "./game";
export function Diagnostics({
  options,
  people,
  local,
}: {
  options: Options;
  people: number;
  local: boolean;
}) {
  const [, render] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => render((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const m = options.metrics;
  const heap = (
    performance as Performance & { memory?: { usedJSHeapSize: number } }
  ).memory;
  return (
    <section className="manage">
      <label>
        Desempenho gráfico
        <select
          value={options.limit}
          onChange={(e) => {
            options.limit = Number(e.target.value);
            localStorage.batherFPS = e.target.value;
            render((n) => n + 1);
          }}
        >
          <option value={20}>Econômico · 20 FPS</option>
          <option value={30}>Equilibrado · 30 FPS</option>
          <option value={60}>Alto · 60 FPS</option>
        </select>
      </label>
      <small>
        A animação do mapa é reduzida em segundo plano. O áudio permanece ativo.
      </small>
      <dl className="diagnostics">
        {Object.entries({
          Mapa: m.fps + " FPS",
          "Servidor / WebSocket": local ? "Modo local" : m.state,
          "Ida e volta": m.latency < 0 ? "—" : m.latency + " ms",
          Pessoas: people,
          "Recebido · WebSocket": (m.rx / 1024).toFixed(1) + " KB",
          "Enviado · WebSocket": (m.tx / 1024).toFixed(1) + " KB",
          Chamada: m.calls || "Inativa",
          "Memória JS": heap
            ? Math.round(heap.usedJSHeapSize / 1048576) + " MB"
            : "Indisponível",
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
export function Health({ options }: { options: Options }) {
  const [, render] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => render((i) => i + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const m = options.metrics;
  const color =
    m.state === "Estável"
      ? "#6cf1cc"
      : m.state === "Instável"
        ? "#ffcc61"
        : m.state === "Reconectando"
          ? "#ffa568"
          : "#ff8393";
  return (
    <span style={{ color }} title={m.state}>
      {m.latency < 0 ? "●" : m.latency + " ms"}
    </span>
  );
}
