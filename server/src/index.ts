import { hashPassword, newToken } from "./auth/identity.js";
import { createBookRouter } from "./books/routes.js";
import { createBookStorage } from "./books/storage.js";
import { createAuthRouter } from "./auth/routes.js";
import { createAuthService } from "./auth/service.js";
import { createStorefrontRouter } from "./storefront/routes.js";
import { createApp } from "./app.js";
import { readConfig } from "./config.js";
import { createDatabase } from "./db/index.js";

const config = readConfig(process.env);
const database = config.DATABASE_URL ? createDatabase(config.DATABASE_URL) : undefined;
const service = database ? createAuthService(database.db, await hashPassword(newToken())) : undefined;
const policy = {
  secure: config.NODE_ENV === "production",
  origins: config.APP_ORIGIN ? [config.APP_ORIGIN] : ["http://127.0.0.1:5173", `http://127.0.0.1:${config.PORT}`],
};
const auth = service ? createAuthRouter(service, policy) : undefined;
const storage = config.SUPABASE_URL && config.SUPABASE_STORAGE_SECRET
  ? createBookStorage(config.SUPABASE_URL, config.SUPABASE_STORAGE_SECRET, config.SUPABASE_FULL_BUCKET, config.SUPABASE_ASSETS_BUCKET)
  : undefined;
const seller = database && service ? createBookRouter(database.db, service, policy, storage) : undefined;
const storefront = database ? createStorefrontRouter(database.db, {
  name: config.STORE_NAME,
  authorName: config.STORE_AUTHOR_NAME,
  authorBioEn: config.STORE_AUTHOR_BIO_EN,
  authorBioSw: config.STORE_AUTHOR_BIO_SW,
  whatsapp: config.STORE_WHATSAPP,
}, storage) : undefined;
const server = createApp(database?.check, config.CLIENT_DIST_DIR, auth, seller, storefront).listen(config.PORT, config.HOST, () => {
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
