import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { hashPassword, newToken } from "../src/auth/identity.js";
import { createAuthRouter } from "../src/auth/routes.js";
import { createAccount, createAuthService } from "../src/auth/service.js";
import { createDatabase } from "../src/db/index.js";
import { sessions, users } from "../src/db/schema.js";

const origin = "http://127.0.0.1:5173";
const password = "a long test password";
const root = "/api/v1/auth";
const clientPhone = "+255754123450";
const serverPhone = "+255754123451";

describe.skipIf(!process.env.DATABASE_URL)("account and session integration", () => {
  let database: ReturnType<typeof createDatabase>;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    database = createDatabase(process.env.DATABASE_URL!);
    app = createApp(database.check, undefined, createAuthRouter(
      createAuthService(database.db, await hashPassword(newToken())), { origins: [origin], secure: false },
    ));
  });
  afterAll(async () => { await database?.close(); });

  it("enforces origins, roles, session expiration, logout and provisioning", async () => {
    const agent = request.agent(app);
    const post = (path: string, body: object) => agent.post(root + path).set("Origin", origin).send(body);
    await agent.post(root + "/register").set("Origin", "https://other.example").send({}).expect(403);
    await post("/register", { name: "Reader", phone: clientPhone, password, role: "SERVER" }).expect(400);
    const registered = await post("/register", { name: "Reader", phone: "0754 123 450", password }).expect(201);
    expect(registered.body.data).toMatchObject({ phone: clientPhone, role: "CLIENT", phoneVerifiedAt: null });
    expect(registered.body.data.passwordHash).toBeUndefined();
    const [stored] = await database.db.select().from(users).where(eq(users.phone, clientPhone));
    expect(stored.passwordHash.startsWith("$argon2id$")).toBe(true);
    await post("/register", { name: "Duplicate", phone: clientPhone, password }).expect(409);
    await post("/login", { phone: clientPhone, password: "bad password" }).expect(401);
    const login = await post("/login", { phone: clientPhone, password }).expect(200);
    expect(login.headers["set-cookie"][0]).toContain("HttpOnly");
    const rawCookie = login.headers["set-cookie"][0].split(";")[0];
    const [storedSession] = await database.db.select().from(sessions).where(eq(sessions.userId, stored.id));
    expect(storedSession.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rawCookie).not.toContain(storedSession.tokenHash);
    await agent.get(root + "/me").expect(200);
    await agent.get(root + "/server").expect(403);
    await database.db.update(sessions).set({ expiresAt: new Date(0) }).where(eq(sessions.id, storedSession.id));
    await agent.get(root + "/me").expect(401);
    const renewed = await post("/login", { phone: clientPhone, password }).expect(200);
    await post("/logout", {}).expect(204);
    await request(app).get(root + "/me").set("Cookie", renewed.headers["set-cookie"][0].split(";")[0]).expect(401);
    await createAccount(database.db, { phone: serverPhone, name: "Seller", password }, "SERVER");
    await post("/login", { phone: serverPhone, password }).expect(200);
    const seller = await agent.get(root + "/server").expect(200);
    expect(seller.body.data.role).toBe("SERVER");
    const secureApp = createApp(database.check, undefined, createAuthRouter(
      createAuthService(database.db, await hashPassword(newToken())),
      { origins: ["https://books.example"], secure: true },
    ));
    const secureLogin = await request(secureApp).post(root + "/login")
      .set("Origin", "https://books.example").send({ phone: serverPhone, password }).expect(200);
    expect(secureLogin.headers["set-cookie"][0]).toMatch(/^__Host-kurasa_session=.*;.*HttpOnly; Secure; SameSite=Lax/);
  }, 20_000);
});
