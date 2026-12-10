import { createApp } from "./app.js";
import { readConfig } from "./config.js";
import { createDatabase } from "./db/index.js";

const config = readConfig(process.env);
const database = config.DATABASE_URL ? createDatabase(config.DATABASE_URL) : undefined;
const server = createApp(database?.check, config.CLIENT_DIST_DIR).listen(config.PORT, config.HOST, () => {
  console.info(JSON.stringify({ event: "server_started", port: config.PORT }));
});

server.once("error", async () => {
  console.error(JSON.stringify({ event: "server_start_failed" }));
  process.exitCode = 1;
  await database?.close();
});

function shutdown() {
  server.close(async (error) => {
    if (error) process.exitCode = 1;
    try {
      await database?.close();
    } catch {
      console.error(JSON.stringify({ event: "database_shutdown_failed" }));
      process.exitCode = 1;
    }
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
