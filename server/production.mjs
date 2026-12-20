import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { openApplication } from "./application.mjs";
import { trusted } from "./origin.mjs";
import { productionConfig } from "./config.mjs";

export async function startProduction(config = productionConfig()) {
  const { host, port, origin, root, lanPort } = config;
  const html = await readFile(
    new URL("../dist/index.html", import.meta.url),
  ).catch((error) => {
    if (error.code === "ENOENT")
      throw Error(
        "Arquivo dist/index.html ausente. Execute npm run build antes de npm start.",
      );
    throw error;
  });
  let app, closing;
  const local = host === "127.0.0.1" && origin.protocol === "http:";
  const server = createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    const path = req.url.split("?")[0];
    if (!app || closing) return res.writeHead(503).end();
    if (path === "/health" && ["GET", "HEAD"].includes(req.method)) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end('{"status":"ok"}');
    }
    req.publicOrigin = origin;
    if (!trusted(req, false)) return res.writeHead(403).end();
    if (path.startsWith("/api/")) return app.handle(req, res);
    if (
      (path === "/" || path === "/index.html") &&
      ["GET", "HEAD"].includes(req.method)
    ) {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": html.length,
      });
      return res.end(html);
    }
    res.writeHead(404).end();
  });
  server.on("upgrade", (req, socket) => {
    req.publicOrigin = origin;
    if (!app || closing || req.url !== "/api/office") socket.destroy();
  });
  server.listen(port, host);
  await once(server, "listening");
  try {
    app = await openApplication(server, {
      production: true,
      root,
      lanPort,
      local,
    });
  } catch (e) {
    server.close();
    throw e;
  }
  return {
    bootstrap: app.bootstrap,
    close() {
      if (!closing)
        closing = (async () => {
          const stopped = new Promise((resolve) => server.close(resolve));
          server.closeAllConnections();
          await app.close();
          await stopped;
        })();
      return closing;
    },
  };
}
