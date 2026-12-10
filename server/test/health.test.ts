import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { createDatabase } from "../src/db/index.js";

describe("foundation API", () => {
  it("reports liveness independently of PostgreSQL", async () => {
    await request(createApp()).get("/api/v1/health").expect(200, { data: { status: "ok" } });
  });

  it("reports unavailable readiness when the database is not configured", async () => {
    await request(createApp()).get("/api/v1/health/ready").expect(503);
  });

  it("withholds connection error details", async () => {
    const app = createApp(async () => { throw new Error("private connection detail"); });
    await request(app).get("/api/v1/health/ready").expect(503, {
      error: { code: "NOT_READY", message: "Service unavailable" },
    });
  });

  it("returns a consistent JSON 404", async () => {
    await request(createApp()).get("/api/v1/missing").expect(404, {
      error: { code: "NOT_FOUND", message: "Route not found" },
    });
  });

  it("rejects invalid configuration", () => {
    expect(() => readConfig({ PORT: "70000", DATABASE_URL: "https://example.com" }))
      .toThrow("Invalid environment configuration: PORT, DATABASE_URL");
  });

  it.skipIf(!process.env.DATABASE_URL)("checks real PostgreSQL through Drizzle and pg", async () => {
    const { DATABASE_URL } = readConfig(process.env);
    if (!DATABASE_URL) throw new Error("DATABASE_URL is required for this test");
    const database = createDatabase(DATABASE_URL);
    try {
      await request(createApp(database.check)).get("/api/v1/health/ready")
        .expect(200, { data: { status: "ready" } });
    } finally {
      await database.close();
    }
  });
});
