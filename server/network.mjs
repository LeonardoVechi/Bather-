import { audit } from "./team.mjs";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";
import { BlockList } from "node:net";
import { X509Certificate } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { trusted } from "./origin.mjs";

export function wifi(interfaces = networkInterfaces()) {
  return Object.entries(interfaces)
    .filter(([name]) => /^wi-?fi( \d+)?$/i.test(name))
    .flatMap(([, ips]) => ips || [])
    .find(
      (ip) =>
        ip.family === "IPv4" &&
        !ip.internal &&
        ip.cidr &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address),
    );
}
export function localRange(ip) {
  const range = new BlockList();
  range.addSubnet(ip.address, Math.max(24, Number(ip.cidr.split("/")[1])));
  return range;
}
async function certificate(folder, address) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const key = join(folder, address + ".key"),
    cert = join(folder, address + ".crt");
  const load = async () => ({
    key: await readFile(key),
    cert: await readFile(cert),
  });
  try {
    const pair = await load();
    const x = new X509Certificate(pair.cert);
    if (x.checkIP(address) && Date.parse(x.validTo) > Date.now() + 86400000)
      return pair;
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const config = join(folder, "request.cnf");
  await writeFile(config, "[req]\ndistinguished_name=dn\n[dn]\n");
  const exe =
    process.platform === "win32"
      ? join(
          process.env.ProgramFiles || "C:/Program Files",
          "Git",
          "usr",
          "bin",
          "openssl.exe",
        )
      : "openssl";
  await promisify(execFile)(
    exe,
    [
      "req",
      "-config",
      config,
      "-x509",
      "-nodes",
      "-newkey",
      "rsa:2048",
      "-sha256",
      "-days",
      "90",
      "-subj",
      "/CN=Bather " + address,
      "-addext",
      "subjectAltName=IP:" + address,
      "-addext",
      "basicConstraints=critical,CA:FALSE",
      "-addext",
      "extendedKeyUsage=serverAuth",
      "-keyout",
      key,
      "-out",
      cert,
    ],
    { windowsHide: true },
  );
  return load();
}
export function network(auth, share, folder, getIP = wifi, port = 8443) {
  let server,
    info,
    working = false,
    expiry,
    closed = false;
  const sockets = new Set();
  function stop() {
    clearInterval(expiry);
    server?.close();
    for (const socket of sockets) socket.destroy();
    sockets.clear();
    info = server = undefined;
  }
  async function start() {
    const ip = getIP();
    if (!ip) throw Error("wifi");
    const { address } = ip,
      range = localRange(ip);
    const html = await readFile(join(process.cwd(), "dist", "index.html"));
    const pair = await certificate(folder, address);
    if (closed) throw Error("closed");
    const app = createServer({ ...pair, minVersion: "TLSv1.2" }, (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (!trusted(req, false)) {
        res.writeHead(403);
        return res.end();
      }
      if (req.url === "/" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(html);
      }
      if (
        /^\/api\/(me|register|login|profile|logout|logout-all|invite|team|password|recover|sessions)$/.test(
          req.url,
        )
      )
        return auth.handle(req, res);
      res.writeHead(404);
      res.end();
    });
    app.on("connection", (socket) => {
      if (!range.check(socket.remoteAddress)) return socket.destroy();
      sockets.add(socket);
      socket.once("close", () => sockets.delete(socket));
    });
    app.on("upgrade", (req, socket) => {
      if (req.url !== "/api/office") socket.destroy();
    });
    share(app);
    await new Promise((resolve, reject) => {
      app.once("error", reject);
      app.listen(port, address, resolve);
    });
    server = app;
    if (closed) {
      stop();
      return;
    }
    info = {
      certificate: pair.cert.toString("base64"),
      url: "https://" + address + ":" + app.address().port,
      fingerprint: new X509Certificate(pair.cert).fingerprint256,
    };
    expiry = setInterval(() => {
      if (getIP()?.cidr !== ip.cidr) stop();
    }, 5000);
  }
  async function handle(req, res) {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    const send = (status, data) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    try {
      const actor =
        !req.socket.encrypted &&
        trusted(req, req.method !== "GET") &&
        (await auth.session(req.headers.cookie));
      if (!actor?.admin)
        return send(403, { error: "Acesso reservado ao administrador local." });
      if (req.method === "POST") {
        if (working)
          return send(409, { error: "Aguarde a operação em andamento." });
        working = true;
        try {
          if (req.url === "/api/network/start" && !info) {
            await start();
            await audit(auth.db, actor.email, "Rede local ativada");
          }
          if (req.url === "/api/network/stop") {
            stop();
            await audit(auth.db, actor.email, "Rede local desativada");
          }
        } finally {
          working = false;
        }
      }
      send(200, { ...info, address: getIP()?.address });
    } catch (e) {
      send(500, {
        error:
          e.code === "EADDRINUSE"
            ? "Porta " + port + " ocupada."
            : e.code === "ENOENT"
              ? "Execute npm run build e verifique o OpenSSL do Git."
              : "Não foi possível iniciar o HTTPS. Verifique o Wi-Fi e o certificado.",
      });
    }
  }
  return {
    handle,
    close() {
      closed = true;
      stop();
    },
  };
}
