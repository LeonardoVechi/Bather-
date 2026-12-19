import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  randomUUID,
} from "node:crypto";
import {
  mkdir,
  readFile,
  writeFile,
  readdir,
  rename,
  stat,
} from "node:fs/promises";
import { join } from "node:path";
import { original, validateLayout } from "../src/layout.ts";
const tables = ["members", "messages", "audit", "policy", "office_layout"];
const pattern = /^bather-\d{4}-\d\d-\d\d-(auto|manual)-[a-f0-9-]{36}\.bkp$/;
const day = () => new Date().toISOString().slice(0, 10);
const header = Buffer.from("BATHER01");
async function key(root, create = false) {
  const path = join(root, "backup.key");
  try {
    return await readFile(path);
  } catch (e) {
    if (e.code !== "ENOENT" || !create) throw e;
    const secret = randomBytes(32);
    await writeFile(path, secret, { mode: 0o600, flag: "wx" });
    return secret;
  }
}
async function decode(root, bytes) {
  if (!bytes.subarray(0, 8).equals(header)) throw Error("Formato inválido");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    await key(root),
    bytes.subarray(8, 20),
  );
  cipher.setAuthTag(bytes.subarray(20, 36));
  const data = JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(36)),
      cipher.final(),
    ]).toString(),
  );
  if (
    tables.some((t) => !Array.isArray(data[t])) ||
    !data.members.some((m) => m.enabled && m.admin) ||
    validateLayout(data.office_layout[0]?.data)
  )
    throw Error("Conteúdo inválido");
  return data;
}
export async function restoreIntoEmpty(db, root, file) {
  const data = await decode(root, await readFile(file));
  await db.transaction(async (tx) => {
    if ((await tx.query("SELECT 1 FROM members LIMIT 1")).rows.length)
      throw Error("Use um banco novo");
    for (const t of tables) {
      await tx.query("DELETE FROM " + t);
      for (let i = 0; i < data[t].length; i += 250)
        await tx.query(
          "INSERT INTO " +
            t +
            " SELECT * FROM jsonb_populate_recordset(NULL::" +
            t +
            ",$1::jsonb)",
          [JSON.stringify(data[t].slice(i, i + 250))],
        );
    }
    await tx.query(
      "SELECT setval('messages_id_seq',COALESCE(MAX(id),0)+1,false) FROM messages",
    );
  });
}
export async function openBackups(db, root) {
  const dir = join(root, "backups");
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const files = async () => (await readdir(dir)).filter((f) => pattern.test(f));
  async function save(mode) {
    const data = await db.transaction(async (tx) => {
      const snapshot = {};
      for (const t of tables)
        snapshot[t] = (await tx.query("SELECT * FROM " + t)).rows;
      if (!snapshot.office_layout.length)
        snapshot.office_layout.push({ singleton: true, data: original });
      return snapshot;
    });
    if (!data.members.some((m) => m.enabled && m.admin)) return;
    const secret = await key(root, !(await files()).length);
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", secret, iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(data)),
      cipher.final(),
    ]);
    const bytes = Buffer.concat([header, iv, cipher.getAuthTag(), encrypted]);
    const file = join(
      dir,
      "bather-" + day() + "-" + mode + "-" + randomUUID() + ".bkp",
    );
    await writeFile(file + ".tmp", bytes, { mode: 0o600, flag: "wx" });
    await decode(root, await readFile(file + ".tmp"));
    await rename(file + ".tmp", file);
  }
  let working = Promise.resolve();
  async function create(mode) {
    const next = working.then(async () => {
      if (
        mode === "auto" &&
        (await files()).some((f) => f.startsWith("bather-" + day() + "-auto-"))
      )
        return;
      await save(mode);
    });
    working = next.catch(() => {});
    return next;
  }
  const automatic = () =>
    create("auto").catch(() =>
      console.error(
        "Falha no backup diário. Confira a chave e o armazenamento.",
      ),
    );
  await automatic();
  const timer = setInterval(automatic, 15 * 60 * 1000);
  timer.unref();
  async function run({ op, file }) {
    if (op === "create") await create("manual");
    else if (op === "verify" || op === "export") {
      if (typeof file !== "string" || !pattern.test(file))
        throw Error("Arquivo inválido");
      const bytes = await readFile(join(dir, file));
      await decode(root, bytes);
      return op === "verify"
        ? { ok: true }
        : { bytes: bytes.toString("base64") };
    } else if (op !== "list") throw Error("Operação inválida");
    const history = await Promise.all(
      (await files()).map(async (file) => {
        const s = await stat(join(dir, file));
        return { file, size: s.size, date: s.mtimeMs };
      }),
    );
    return { history: history.sort((a, b) => b.date - a.date) };
  }
  return {
    run,
    automatic,
    close: async () => {
      clearInterval(timer);
      await working;
    },
  };
}
