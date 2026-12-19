import { useState } from "react";
import { Check } from "lucide-react";
import { avatar } from "./art";
import { skins, dyes, styles, outfits, eyewear, hats } from "./look";

export function Wardrobe(props: {
  name: string;
  tone: string;
  look: string;
  colors: string[];
  save: (name: string, tone: string, look: string) => Promise<void>;
}) {
  const [tone, setTone] = useState(props.tone);
  const [look, setLook] = useState(props.look);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (i: number, n: number) =>
    setLook((l) => l.slice(0, i) + n + l.slice(i + 1));
  function palette(
    title: string,
    items: string[],
    selected: string,
    pick: (i: number) => void,
  ) {
    return (
      <div className="palette" role="group" aria-label={title}>
        {title}
        <div>
          {items.map((color, i) => (
            <button
              type="button"
              key={color}
              aria-label={title + " " + (i + 1)}
              aria-pressed={color === selected}
              style={{ background: color }}
              onClick={() => pick(i)}
            >
              {color === selected && <Check size={16} />}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <form
      className="wardrobe"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const name = String(new FormData(e.currentTarget).get("nome")).trim();
        if (!name) return setError("Informe um nome.");
        setBusy(true);
        try {
          await props.save(name, tone, look);
        } catch {
          setError("Não foi possível salvar. Verifique a conexão.");
          setBusy(false);
        }
      }}
    >
      <div className="fitting">
        {[0, 1, 3, 2].map((dir) => (
          <img
            key={dir}
            src={avatar(tone, dir, 0, false, look).toDataURL()}
            alt={["Frente", "Direita", "Esquerda", "Costas"][dir]}
          />
        ))}
      </div>
      <label>
        Nome de exibição
        <input name="nome" maxLength={16} defaultValue={props.name} required />
      </label>
      {palette(
        "Pele",
        skins.map((c) => c[0]),
        skins[+look[0]][0],
        (i) => update(0, i),
      )}
      {palette(
        "Cabelo",
        dyes.map((c) => c[0]),
        dyes[+look[1]][0],
        (i) => update(1, i),
      )}
      {palette("Roupa", props.colors, tone, (i) => setTone(props.colors[i]))}
      <div className="cuts">
        {[styles, outfits, eyewear, hats].map((items, i) => (
          <label key={i}>
            {["Penteado", "Vestuário", "Óculos", "Chapéu"][i]}
            <select
              value={look[i + 2]}
              onChange={(e) => update(i + 2, +e.target.value)}
            >
              {items.map((v, n) => (
                <option key={v} value={n}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {error && <span role="alert">{error}</span>}
      <button className="save" disabled={busy}>
        {busy ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
