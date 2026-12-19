import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { join } from "node:path";
import { homedir } from "node:os";
import { mkdir } from "node:fs/promises";
export default defineConfig({
  server: { host: "127.0.0.1", port: 5186, strictPort: true, cors: false },
  plugins: [
    viteSingleFile(),
    {
      name: "bather-local",
      async configureServer(server) {
        const { openAuth } = await import("./server/auth.mjs");
        const folder = join(
          process.env.LOCALAPPDATA || homedir(),
          "Bather",
          "pg",
        );
        await mkdir(folder, { recursive: true, mode: 0o700 });
        const auth = await openAuth(folder);
        const { attachOffice } = await import("./server/office.mjs");
        const { loadLayout } = await import("./server/layout.mjs");
        await loadLayout(auth.db);
        const stop = attachOffice(
          server.httpServer,
          auth.session,
          auth.directory,
          auth.db,
        );
        auth.services.office = stop;
        const { openBackups } = await import("./server/backups.mjs");
        auth.services.backups = await openBackups(auth.db, join(folder, ".."));
        const close = server.close.bind(server);
        const { network } = await import("./server/network.mjs");
        const lan = network(auth, stop.share, join(folder, "..", "tls"));
        server.close = () => {
          lan.close();
          stop();
          return close();
        };
        if (auth.bootstrap)
          console.log(
            "\nBather • Código do primeiro administrador (uso único)\n" +
              auth.bootstrap +
              "\n",
          );
        server.middlewares.use((req, res, next) =>
          req.url?.startsWith("/api/network")
            ? lan.handle(req, res)
            : req.url?.startsWith("/api/")
              ? auth.handle(req, res)
              : next(),
        );
        server.httpServer?.once("close", () => void auth.close());
      },
    },
  ],
  build: { chunkSizeWarningLimit: 3000 },
});
