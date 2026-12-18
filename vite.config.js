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
        const stop = attachOffice(
          server.httpServer,
          auth.session,
          auth.directory,
        );
        const close = server.close.bind(server);
        server.close = () => {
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
          req.url?.startsWith("/api/") ? auth.handle(req, res) : next(),
        );
        server.httpServer?.once("close", () => void auth.close());
      },
    },
  ],
  build: { chunkSizeWarningLimit: 3000 },
});
