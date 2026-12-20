import { mkdir, realpath } from "node:fs/promises";
import { join, relative } from "node:path";
import { createServer } from "node:net";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { openAuth } from "./auth.mjs";
import { attachOffice } from "./office.mjs";
import { loadLayout } from "./layout.mjs";
import { openBackups } from "./backups.mjs";
import { network } from "./network.mjs";
import { dataRoot } from "./config.mjs";

// Reserve a local IPC name for this database until the last write is flushed.
async function reserve(folder) {
  const id = createHash("sha256")
    .update(process.platform === "win32" ? folder.toLowerCase() : folder)
    .digest("hex")
    .slice(0, 32);
  const path =
    process.platform === "win32"
      ? "\\\\.\\pipe\\bather-" + id
      : process.platform === "linux"
        ? "\0bather-" + id
        : join(folder, ".bather.sock");
  const lock = createServer((socket) => socket.destroy());
  try {
    lock.listen(path);
    await once(lock, "listening");
  } catch (e) {
    if (e.code === "EADDRINUSE")
      throw Error("O banco do Bather já está aberto em outra instância.");
    throw e;
  }
  return () => lock.close();
}
export async function openApplication(
  server,
  { root = dataRoot(), production = false, lanPort = 8443, local = true } = {},
) {
  const folder = join(root, "pg");
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const actual = await realpath(folder);
  if (production) {
    const dev = await realpath(join(dataRoot(), "pg")).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
    if (dev && !relative(dev, actual))
      throw Error("A produção não pode abrir o banco de desenvolvimento.");
  }
  const release = await reserve(actual);
  let auth, stop, lan, closing;
  function close() {
    return (closing ??= (async () => {
      lan?.close();
      stop?.();
      try {
        await auth?.close();
      } finally {
        release();
      }
    })());
  }
  try {
    auth = await openAuth(folder, production ? "bather_prod" : "bather");
    await loadLayout(auth.db);
    stop = attachOffice(server, auth.session, auth.directory, auth.db);
    auth.services.office = stop;
    auth.services.backups = await openBackups(auth.db, root);
    if (local)
      lan = network(auth, stop.share, join(root, "tls"), undefined, lanPort);
    return {
      bootstrap: auth.bootstrap,
      handle(req, res) {
        req.localAdmin = local;
        if (req.url.startsWith("/api/network") && lan)
          return lan.handle(req, res);
        if (
          !local &&
          (req.url.startsWith("/api/network") ||
            req.url.startsWith("/api/backup"))
        ) {
          res.writeHead(403, { "Content-Type": "application/json" });
          return res.end(
            JSON.stringify({ error: "Acesso reservado ao servidor local." }),
          );
        }
        return auth.handle(req, res);
      },
      close,
    };
  } catch (e) {
    await close();
    throw e;
  }
}
export function showBootstrap(code) {
  if (code)
    console.log(
      "\nBather • Código do primeiro administrador (uso único)\n" + code + "\n",
    );
}
