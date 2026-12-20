import { productionConfig } from "./config.mjs";
import { startProduction } from "./production.mjs";
import { showBootstrap } from "./application.mjs";

try {
  const config = productionConfig();
  const app = await startProduction(config);
  console.log("Bather · produção · " + config.origin.origin);
  showBootstrap(app.bootstrap);
  const stop = () =>
    app.close().catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
} catch (error) {
  console.error(
    error.code === "EADDRINUSE"
      ? "Porta ocupada. Escolha outra com PORT."
      : error.message,
  );
  process.exitCode = 1;
}
