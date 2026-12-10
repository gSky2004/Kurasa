import { createHash, randomBytes } from "node:crypto";
import { argon2id, hash, verify } from "argon2";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { z } from "zod";

const phone = z.string().trim().max(40).transform((value, context) => {
  const parsed = parsePhoneNumberFromString(value, { defaultCountry: "TZ", extract: false });
  if (parsed?.country !== "TZ" || !parsed.isValid()) {
    context.addIssue({ code: "custom", message: "Enter a valid Tanzanian phone number" });
    return z.NEVER;
  }
  return parsed.number;
});

export const loginInput = z.object({ phone, password: z.string().min(1).max(128) }).strict();
export const registerInput = loginInput.extend({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254).optional(),
  password: z.string().min(12).max(128),
});

export const hashPassword = (password: string) =>
  hash(password, { type: argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
export const verifyPassword = (encoded: string, password: string) => verify(encoded, password);
export const newToken = () => randomBytes(32).toString("base64url");
export const tokenDigest = (token: string) => createHash("sha256").update(token).digest("hex");
export const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1_000;
