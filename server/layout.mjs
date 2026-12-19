import { audit } from "./team.mjs";
import {
  applyLayout,
  layout,
  original,
  validateLayout,
} from "../src/layout.ts";
export async function loadLayout(db) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS office_layout(singleton boolean PRIMARY KEY CHECK(singleton), data jsonb NOT NULL)",
  );
  const saved =
    (await db.query("SELECT data FROM office_layout")).rows[0]?.data ??
    original;
  const problem = validateLayout(saved);
  if (problem) throw Error(problem);
  applyLayout(saved);
}
export function createEditor(db, online) {
  let saving = false;
  function reply(ws, data) {
    if (ws.readyState === 1) ws.send(JSON.stringify(data));
  }
  async function save(ws, draft) {
    const reject = (layoutError) => reply(ws, { layoutError });
    if (!ws.admin)
      return reject("Apenas administradores podem editar o escritório.");
    if (saving) return reject("Outro mapa está sendo salvo. Tente novamente.");
    if (draft?.version !== layout.version)
      return reject("Mapa atualizado. Feche e reabra o editor.");
    const error = validateLayout(
      draft,
      Array.from(online.values(), (s) => s.player),
    );
    if (error) return reject(error);
    const { items, names, floor, wall } = draft;
    const next = { items, names, floor, wall, version: layout.version + 1 };
    saving = true;
    try {
      await db.transaction(async (tx) => {
        await tx.query(
          "INSERT INTO office_layout VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET data=excluded.data",
          [JSON.stringify(next)],
        );
        if (ws.identity)
          await audit(tx, ws.identity, "Mapa publicado", String(next.version));
      });
      applyLayout(next);
      for (const s of online.values())
        reply(s, { layout: next, self: s.player, saved: s === ws });
    } catch {
      reject("Falha ao salvar o mapa. Tente novamente.");
    } finally {
      saving = false;
    }
  }
  return {
    save,
    get saving() {
      return saving;
    },
  };
}
