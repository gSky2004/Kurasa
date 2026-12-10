import { z } from "zod";

const environment = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ORIGIN: z.url({ protocol: /^https?$/ }).optional(),
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CLIENT_DIST_DIR: z.string().min(1).optional(),
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }).optional(),
});

export function readConfig(input: NodeJS.ProcessEnv) {
  const result = environment.safeParse(input);

  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Invalid environment configuration: ${fields.join(", ")}`);
  }

  const config = result.data;
  const origin = config.APP_ORIGIN ? new URL(config.APP_ORIGIN) : undefined;
  if (origin && origin.origin !== config.APP_ORIGIN) throw new Error("APP_ORIGIN must be an exact origin");
  if (config.NODE_ENV === "production" && origin?.protocol !== "https:") {
    throw new Error("Production APP_ORIGIN must be an HTTPS origin");
  }
  return config;
}
