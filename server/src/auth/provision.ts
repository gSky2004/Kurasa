import { createDatabase } from "../db/index.js";
import { readConfig } from "../config.js";
import { registerInput } from "./identity.js";
import { createAccount } from "./service.js";

async function main() {
  const config = readConfig(process.env);
  if (!config.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const input = registerInput.safeParse({
    name: process.env.KURASA_SERVER_NAME,
    phone: process.env.KURASA_SERVER_PHONE,
    password: process.env.KURASA_SERVER_PASSWORD,
    email: process.env.KURASA_SERVER_EMAIL || undefined,
  });
  if (!input.success) throw new Error("Invalid provisioning inputs");
  const database = createDatabase(config.DATABASE_URL);
  try {
    const account = await createAccount(database.db, input.data, "SERVER");
    if (!account) throw new Error("Account creation refused");
    console.info("SERVER account created");
  } finally {
    await database.close();
  }
}

main().catch(() => {
  console.error("SERVER provisioning failed. Check inputs, migrations and whether the phone is already registered.");
  process.exitCode = 1;
});
