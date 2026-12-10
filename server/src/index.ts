import { hashPassword, newToken } from "./auth/identity.js";
import { createAuthRouter } from "./auth/routes.js";
import { createAuthService } from "./auth/service.js";
import { createApp } from "./app.js";
import { readConfig } from "./config.js";
import { createDatabase } from "./db/index.js";

const config = readConfig(process.env);
const database = config.DATABASE_URL ? createDatabase(config.DATABASE_URL) : undefined;
const auth = database ? createAuthRouter(createAuthService(database.db, await hashPassword(newToken())), {
  secure: config.NODE_ENV === "production",
  origins: config.APP_ORIGIN ? [config.APP_ORIGIN] : ["http://127.0.0.1:5173", `http://127.0.0.1:${config.PORT}`],
}) : undefined;
const server = createApp(database?.check, config.CLIENT_DIST_DIR, auth).listen(config.PORT, config.HOST, () => {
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
