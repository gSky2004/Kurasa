import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { createDatabase } from "../src/db/index.js";
import { bookCategories, books, bookVersions, categories } from "../src/db/schema.js";
import { createStorefrontRouter } from "../src/storefront/routes.js";

const root = "/api/v1/storefront";
describe.skipIf(!process.env.DATABASE_URL)("public storefront integration", () => {
  let database: ReturnType<typeof createDatabase>;
  beforeAll(() => { database = createDatabase(process.env.DATABASE_URL!); });
  afterAll(async () => { await database?.close(); });

  it("limits public responses and asset reads to published books and eligible keys", async () => {
    const db = database.db;
    const readAsset = vi.fn(async (_key: string) => Uint8Array.of(1, 2, 3));
    const app = createApp(database.check, undefined, undefined, undefined,
      createStorefrontRouter(db, { name: "Kurasa", authorName: "Test Author" }, { readAsset }));
    const [tag, draftTag] = await db.insert(categories).values([
      { name: "Travel", slug: "travel-public-test" }, { name: "Hidden", slug: "hidden-public-test" },
    ]).returning();
    const [live, draft, archived] = await db.insert(books).values([
      { title: "100% Coast", description: "Books about journeys.", priceTzs: 9007199254740993n, status: "PUBLISHED", coverKey: "covers/public-test.jpg" },
      { title: "100X Coast", description: "Draft.", priceTzs: 0n, coverKey: "covers/draft-test.jpg" },
      { title: "Retired Coast", description: "Archive.", priceTzs: 0n, status: "ARCHIVED" },
      { title: "100X Coast live", description: "Wildcard control.", priceTzs: 0n, status: "PUBLISHED" },
    ]).returning();
    await db.insert(bookCategories).values([{ bookId: live.id, categoryId: tag.id }, { bookId: draft.id, categoryId: draftTag.id }]);
    await db.insert(bookVersions).values([
      { bookId: live.id, edition: 1, pdfKey: "books/first-public-test.pdf", sampleKey: "samples/first-public-test.pdf", fileBytes: 100, pageCount: 3, samplePages: 1 },
      { bookId: live.id, edition: 2, pdfKey: "books/second-public-test.pdf", sampleKey: "samples/second-public-test.pdf", fileBytes: 101, pageCount: 3, samplePages: 2 },
    ]);
    await request(app).get(root + "/").expect(200, { data: { name: "Kurasa", authorName: "Test Author" } });
    const list = await request(app).get(root + "/books").query({ q: "100%", category: tag.slug }).expect(200);
    expect(list.body.data).toEqual([expect.objectContaining({ id: live.id, priceTzs: "9007199254740993" })]);
    const literal = await request(app).get(root + "/books").query({ q: "100%" }).expect(200);
    expect(literal.body.data).toEqual([expect.objectContaining({ id: live.id })]);
    expect((await request(app).get(root + "/books").query({ q: "Retired Coast" })).body.data).toEqual([]);
    expect((await request(app).get(root + "/categories")).body.data.map((row: { slug: string }) => row.slug)).not.toContain(draftTag.slug);
    expect((await request(app).get(root + "/books/" + live.id)).body.data.samplePages).toBe(2);
    await request(app).get(root + "/books/" + archived.id).expect(404);
    await request(app).get(root + "/books/" + draft.id + "/assets/cover").expect(404);
    await request(app).get(root + "/books/" + live.id + "/assets/full").expect(404);
    await request(app).get(root + "/books/" + live.id + "/assets/cover").expect(200);
    await request(app).get(root + "/books/" + live.id + "/assets/sample").expect("Content-Type", /application\/pdf/).expect(200);
    expect(readAsset.mock.calls).toEqual([["covers/public-test.jpg"], ["samples/second-public-test.pdf"]]);
    await db.update(books).set({ status: "DRAFT" }).where(eq(books.id, live.id));
    await request(app).get(root + "/books/" + live.id + "/assets/sample").expect(404);
    expect(readAsset).toHaveBeenCalledTimes(2);
    await request(app).get(root + "/books").query({ page: 1001 }).expect(400);
  });
});
