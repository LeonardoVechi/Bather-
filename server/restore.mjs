import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { mkdtemp } from "node:fs/promises";
import { openAuth } from "./auth.mjs";
import { loadLayout } from "./layout.mjs";
import { restoreIntoEmpty } from "./backups.mjs";
const root = join(process.env.LOCALAPPDATA || homedir(), "Bather");
if (!process.argv[2]) throw Error("Informe o caminho do arquivo .bkp");
const folder = await mkdtemp(join(root, "recuperado-"));
const auth = await openAuth(folder);
try {
  await loadLayout(auth.db);
  await restoreIntoEmpty(auth.db, root, resolve(process.argv[2]));
  await loadLayout(auth.db);
  console.log("Banco recuperado em", folder);
  console.log(
    "Com o servidor parado, preserve a pasta pg com outro nome e renomeie a pasta recuperada para pg.",
  );
} finally {
  await auth.close();
}
