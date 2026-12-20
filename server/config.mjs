import { homedir } from "node:os";
import { join, resolve, relative, sep, isAbsolute } from "node:path";

export function dataRoot(production = false, env = process.env) {
  const base = join(env.LOCALAPPDATA || homedir(), "Bather");
  if (!production) return base;
  const root = resolve(env.BATHER_DATA_DIR || join(base, "production"));
  const inside = relative(join(base, "pg"), root);
  if (
    !relative(base, root) ||
    !(isAbsolute(inside) || inside === ".." || inside.startsWith(".." + sep))
  )
    throw Error(
      "Use uma pasta de produção diferente do banco de desenvolvimento.",
    );
  return root;
}
function portNumber(value) {
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)
    throw Error("Porta inválida. Use um número de 1 a 65535.");
  return Number(value);
}
export function productionConfig(env = process.env) {
  const port = portNumber(env.PORT ?? 3000);
  const host = env.HOST || "127.0.0.1";
  if (!["127.0.0.1", "0.0.0.0"].includes(host))
    throw Error("HOST deve ser 127.0.0.1 ou 0.0.0.0.");
  const origin = new URL(env.BATHER_ORIGIN || "http://127.0.0.1:" + port);
  if (
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash ||
    !(
      origin.protocol === "https:" ||
      (origin.protocol === "http:" && origin.hostname === "127.0.0.1")
    )
  )
    throw Error(
      "BATHER_ORIGIN deve ser uma origem HTTPS ou HTTP em 127.0.0.1.",
    );
  return {
    port,
    host,
    origin,
    root: dataRoot(true, env),
    lanPort: portNumber(env.BATHER_LAN_PORT ?? 8443),
  };
}
