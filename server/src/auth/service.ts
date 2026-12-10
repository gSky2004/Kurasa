import { and, eq, gt } from "drizzle-orm";
import type { z } from "zod";
import type { createDatabase } from "../db/index.js";
import { sessions, users } from "../db/schema.js";
import { hashPassword, newToken, sessionLifetimeMs, tokenDigest, verifyPassword, type registerInput } from "./identity.js";

export type Database = ReturnType<typeof createDatabase>["db"];
type Registration = z.output<typeof registerInput>;
const publicFields = {
  id: users.id, name: users.name, phone: users.phone, email: users.email, role: users.role,
  phoneVerifiedAt: users.phoneVerifiedAt, emailVerifiedAt: users.emailVerifiedAt,
};
export type Identity = Pick<typeof users.$inferSelect, keyof typeof publicFields>;

export async function createAccount(db: Database, input: Registration, role: Identity["role"]) {
  const { password, ...profile } = input;
  const [user] = await db.insert(users)
    .values({ ...profile, role, passwordHash: await hashPassword(password) })
    .onConflictDoNothing({ target: users.phone }).returning(publicFields);
  return user;
}

export function createAuthService(db: Database, dummyHash: string) {
  return {
    register: (input: Registration) => createAccount(db, input, "CLIENT"),

    async login(phone: string, password: string) {
      const [row] = await db.select({ ...publicFields, passwordHash: users.passwordHash })
        .from(users).where(eq(users.phone, phone)).limit(1);
      const valid = await verifyPassword(row?.passwordHash ?? dummyHash, password);
      if (!row || !valid) return undefined;
      const { passwordHash: _passwordHash, ...user } = row;
      const token = newToken();
      await db.insert(sessions).values({
        userId: user.id, tokenHash: tokenDigest(token), expiresAt: new Date(Date.now() + sessionLifetimeMs),
      });
      return { user, token };
    },

    async authenticate(token: string) {
      const [user] = await db.select(publicFields).from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(and(eq(sessions.tokenHash, tokenDigest(token)), gt(sessions.expiresAt, new Date())))
        .limit(1);
      return user;
    },

    async logout(token: string) {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenDigest(token)));
    },
  };
}
