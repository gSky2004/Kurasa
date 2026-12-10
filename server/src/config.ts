import { z } from "zod";

const environment = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ORIGIN: z.url({ protocol: /^https?$/ }).optional(),
  SUPABASE_URL: z.url({ protocol: /^https$/ }).optional(),
  SUPABASE_STORAGE_SECRET: z.string().min(1).optional(),
  SUPABASE_FULL_BUCKET: z.string().min(1).default("kurasa-books-private"),
  SUPABASE_ASSETS_BUCKET: z.string().min(1).default("kurasa-assets-private"),
  STORE_NAME: z.string().trim().min(1).max(100).default("Kurasa"),
  STORE_AUTHOR_NAME: z.string().trim().min(1).max(120).optional(),
  STORE_AUTHOR_BIO_EN: z.string().trim().min(1).max(4_000).optional(),
  STORE_AUTHOR_BIO_SW: z.string().trim().min(1).max(4_000).optional(),
  STORE_WHATSAPP: z.string().regex(/^[1-9][0-9]{7,14}$/).optional(),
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
  if (Boolean(config.SUPABASE_URL) !== Boolean(config.SUPABASE_STORAGE_SECRET)) {
    throw new Error("Set both Supabase Storage configuration values");
  }
  if (config.SUPABASE_FULL_BUCKET === config.SUPABASE_ASSETS_BUCKET) {
    throw new Error("Full PDFs and book assets require separate buckets");
  }
  return config;
}
