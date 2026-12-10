import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

export function createDatabase(connectionString: string) {
  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 2_000,
    query_timeout: 2_000,
  });

  pool.on("error", () => {
    console.error(JSON.stringify({ event: "database_idle_connection_error" }));
  });

  const db = drizzle(pool);

  return {
    db,
    async check() {
      await db.execute(sql`select 1`);
    },
    close: () => pool.end(),
  };
}
