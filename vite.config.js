import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  server: { host: "127.0.0.1", port: 5186, strictPort: true, cors: false },
  plugins: [
    viteSingleFile(),
    {
      name: "bather-local",
      async configureServer(server) {
        const { openApplication, showBootstrap } =
          await import("./server/application.mjs");
        const app = await openApplication(server.httpServer);
        const close = server.close.bind(server);
        server.close = async () => {
          await app.close();
          return close();
        };
        server.httpServer.once("close", () => void app.close());
        showBootstrap(app.bootstrap);
        server.middlewares.use((req, res, next) =>
          req.url?.startsWith("/api/") ? app.handle(req, res) : next(),
        );
      },
    },
  ],
  build: { chunkSizeWarningLimit: 3000 },
});
