import { useEffect, useRef, useState, useMemo } from "react";
import { office } from "./art";
import {
  catalog,
  finishes,
  floors,
  furniture,
  layout,
  original,
  validateLayout,
  type Layout,
} from "./layout";
import { rooms, type Point } from "./map";
import type { Options, Peer } from "./game";
export function Editor({
  options,
  players,
  close,
}: {
  options: Options;
  players: Peer[];
  close: () => void;
}) {
  const [draft, set] = useState(layout),
    [tool, select] = useState("move"),
    [selected, pick] = useState(-1),
    [zone, choose] = useState(0);
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [hover, point] = useState<Point>();
  const stack = useRef<Layout[]>([]);
  const map = useRef<HTMLCanvasElement>(null);
  const item = selected >= 0 ? draft.items[selected] : catalog[Number(tool)];
  const offline = !players.length;
  const stale = layout.version !== draft.version;
  const preview = useMemo(() => office(draft), [draft]);
  useEffect(() => {
    const previous = options.layoutEvent;
    options.layoutEvent = (e) => {
      previous?.(e);
      if (e.saved) close();
      if (e.layoutError) {
        warn(e.layoutError);
        wait(false);
      }
    };
    return () => {
      options.layoutEvent = previous;
    };
  }, [options, close]);
  useEffect(() => {
    const c = map.current!.getContext("2d")!;
    c.drawImage(preview, 0, 0);
    c.lineWidth = 1;
    for (let x = 0; x < 768; x += 16)
      for (let y = 48; y < 464; y += 16) {
        c.strokeStyle = "#152b422b";
        c.strokeRect(x + 0.5, y + 0.5, 16, 16);
      }
    for (const p of players) {
      c.fillStyle = "#151d31";
      c.fillRect(p.x * 16 + 1, p.y * 16 + 1, 14, 14);
      c.fillStyle = "#66ffdb";
      c.fillRect(p.x * 16 + 4, p.y * 16 + 4, 8, 8);
    }
    const [, x, y] = rooms[zone];
    c.font = "bold 13px sans-serif";
    c.textAlign = "center";
    const name = draft.names[zone];
    const width = Math.min(170, c.measureText(name).width + 18);
    c.fillStyle = "#101826db";
    c.fillRect(x * 16 + 8 - width / 2, y * 16 - 22, width, 20);
    c.fillStyle = "white";
    c.fillText(name, x * 16 + 8, y * 16 - 7, 156);
    function mark(p: Point, w: number, h: number, color: string) {
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.strokeRect(p.x * 16 + 1, p.y * 16 + 1, w * 16 - 2, h * 16 - 2);
    }
    if (selected >= 0) mark(item, item.w, item.h, "#fff");
    if (hover) {
      const target = draft.items.find(
        (o) =>
          hover.x >= o.x &&
          hover.x < o.x + o.w &&
          hover.y >= o.y &&
          hover.y < o.y + o.h,
      );
      if (!item && target)
        mark(
          target,
          target.w,
          target.h,
          tool === "remove" ? "#ff566a" : "#fff",
        );
      else mark(hover, item?.w ?? 1, item?.h ?? 1, "#13ffe9");
    }
  }, [draft, hover, selected, item, tool, zone, players, preview]);
  function change(next: Layout) {
    stack.current.push(draft);
    if (stack.current.length > 80) stack.current.shift();
    set(next);
    warn("");
  }
  function tile(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.floor(((e.clientX - rect.left) * 48) / rect.width),
      y: Math.floor(((e.clientY - rect.top) * 30) / rect.height),
    };
  }
  function place(p: Point) {
    if (busy) return;
    const items = draft.items.slice();
    if (item) {
      const target = { ...item, ...p };
      if (selected < 0) items.push(target);
      else items[selected] = target;
    } else {
      const i = items.findIndex(
        (o) => p.x >= o.x && p.x < o.x + o.w && p.y >= o.y && p.y < o.y + o.h,
      );
      if (i < 0) return warn("Clique na base de um móvel.");
      if (tool === "move") {
        pick(i);
        warn("");
        return;
      }
      items.splice(i, 1);
    }
    const next = { ...draft, items };
    const issue = validateLayout({ ...next, names: original.names }, players);
    if (issue) return warn(issue);
    change(next);
    pick(-1);
  }
  function save() {
    const next = { ...draft, names: draft.names.map((n) => n.trim()) };
    const problem = validateLayout(next, players);
    if (problem) return warn(problem);
    warn("");
    wait(true);
    options.emit?.({ type: "layout", layout: next });
  }
  return (
    <div className="studio">
      <div>
        <canvas
          width="768"
          height="480"
          ref={map}
          aria-label="Planta do escritório"
          onMouseMove={(e) => point(tile(e))}
          onMouseLeave={() => point(undefined)}
          onClick={(e) => place(tile(e))}
        />
        <p role="status">
          {selected >= 0
            ? "Clique no destino ou cancele a seleção."
            : tool === "move"
              ? "Clique na base do móvel e depois no destino."
              : tool === "remove"
                ? "Clique na base da peça para remover."
                : "Clique no mapa para adicionar a peça."}{" "}
          Os pontos verdes indicam pessoas.
        </p>
        {(error || stale || offline) && (
          <div role="alert">
            {offline
              ? "Aguardando conexão…"
              : stale
                ? "O mapa mudou. Reabra o editor para atualizar."
                : error}
          </div>
        )}
      </div>
      <fieldset disabled={busy}>
        <label>
          Ferramenta
          <select
            value={tool}
            onChange={(e) => {
              select(e.target.value);
              pick(-1);
              warn("");
            }}
          >
            <option value="move">Mover peça</option>
            <option value="remove">Remover peça</option>
            <optgroup label="Adicionar">
              {catalog.map((o, i) => (
                <option value={i} key={i}>
                  {furniture[o.kind]} · {o.w}×{o.h}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button
          disabled={selected < 0 && !stack.current.length}
          onClick={() => {
            if (selected < 0) set(stack.current.pop()!);
            pick(-1);
            warn("");
          }}
        >
          {selected >= 0 ? "Cancelar seleção" : "Desfazer"}
        </button>
        <label>
          Piso
          <select
            value={draft.floor}
            onChange={(e) => change({ ...draft, floor: +e.target.value })}
          >
            {floors.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Paredes
          <select
            value={draft.wall}
            onChange={(e) => change({ ...draft, wall: +e.target.value })}
          >
            {finishes.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ambiente
          <select value={zone} onChange={(e) => choose(+e.target.value)}>
            {draft.names.map((n, i) => (
              <option key={i} value={i}>
                {i + 1} · {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nome do ambiente
          <input
            maxLength={24}
            value={draft.names[zone]}
            onChange={(e) =>
              change({
                ...draft,
                names: draft.names.map((n, i) =>
                  i === zone ? e.target.value : n,
                ),
              })
            }
          />
        </label>
        <button
          onClick={() => {
            pick(-1);
            change({ ...original, version: draft.version });
          }}
        >
          Restaurar padrão
        </button>
        <button
          className="save"
          disabled={offline || stale || draft === layout || selected >= 0}
          onClick={save}
        >
          {busy ? "Salvando…" : "Salvar para todos"}
        </button>
      </fieldset>
    </div>
  );
}
