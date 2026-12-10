import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import express, { type ErrorRequestHandler, type Request } from "express";
import { z } from "zod";
import { requireRole } from "../auth/routes.js";
import type { createAuthService, Database } from "../auth/service.js";
import { bookCategories, books, bookVersions, categories } from "../db/schema.js";
import { BookError, maxCoverBytes, maxPdfBytes, preparePdf, validateCover } from "./files.js";
import type { BookStorage, Bucket } from "./storage.js";

const uuid = z.uuid();
const bookInput = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().min(1).max(8_000),
  priceTzs: z.string().regex(/^(0|[1-9][0-9]{0,18})$/).transform(BigInt)
    .refine((amount) => amount <= 9_223_372_036_854_775_807n),
  categoryIds: z.array(uuid).max(20).refine((ids) => new Set(ids).size === ids.length),
}).strict();
const categoryInput = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();
const versionFields = {
  id: bookVersions.id, bookId: bookVersions.bookId, edition: bookVersions.edition,
  fileBytes: bookVersions.fileBytes, pageCount: bookVersions.pageCount, samplePages: bookVersions.samplePages,
  createdAt: bookVersions.createdAt,
};
const serializeBook = ({ coverKey, priceTzs, ...book }: typeof books.$inferSelect) =>
  ({ ...book, priceTzs: priceTzs.toString(), hasCover: Boolean(coverKey) });

function validated<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new BookError(400, "INVALID_INPUT", "Check the submitted catalogue fields.");
  return result.data;
}
function id(request: Request) { return validated(uuid, request.params.id); }
function notFound(): never { throw new BookError(404, "NOT_FOUND", "Catalogue item not found."); }
function conflict(message: string): never { throw new BookError(409, "CATALOGUE_CONFLICT", message); }

export function createBookRouter(
  db: Database,
  service: ReturnType<typeof createAuthService>,
  policy: { origins: string[]; secure: boolean },
  storage?: BookStorage,
) {
  const router = express.Router();
  router.use(requireRole(service, policy, "SERVER"));
  router.use((request, response, next) => {
    if (request.method !== "GET" && request.method !== "HEAD" && !policy.origins.includes(request.get("origin") ?? "")) {
      response.status(403).json({ error: { code: "ORIGIN_DENIED", message: "Request origin is not allowed" } });
      return;
    }
    next();
  });
  const json = express.json({ limit: "24kb" });
  const lockBook = async (tx: Pick<Database, "select">, bookId: string) => {
    const [book] = await tx.select().from(books).where(eq(books.id, bookId)).for("update");
    if (!book) return notFound();
    if (book.status === "ARCHIVED") conflict("Archived books cannot be changed.");
    return book;
  };
  const ensureCategories = async (tx: Pick<Database, "select">, ids: string[]) => {
    if (!ids.length) return;
    const rows = await tx.select({ id: categories.id }).from(categories)
      .where(inArray(categories.id, ids)).orderBy(categories.id).for("key share");
    if (rows.length !== ids.length) throw new BookError(400, "INVALID_CATEGORY", "A selected category does not exist.");
  };
  function configuredStorage() {
    if (!storage) throw new BookError(503, "STORAGE_UNAVAILABLE", "Development book storage is not configured.");
    return storage;
  }
  function fileParser(type: string, limit: number) {
    return express.raw({ type, limit, inflate: false });
  }
  function fileBody(request: Request, contentType: string) {
    if (!request.is(contentType) || !Buffer.isBuffer(request.body)) {
      throw new BookError(415, "INVALID_FILE_TYPE", "Send the expected file type.");
    }
    return request.body as Buffer;
  }
  async function cleanup(store: BookStorage, bucket: Bucket, key: string) {
    try { await store.remove(bucket, key); }
    catch { console.error(JSON.stringify({ event: "book_storage_cleanup_failed" })); }
  }

  router.get("/categories", async (_req, res) => {
    res.json({ data: await db.select().from(categories).orderBy(categories.name) });
  });
  router.post("/categories", json, async (req, res) => {
    const [category] = await db.insert(categories).values(validated(categoryInput, req.body))
      .onConflictDoNothing({ target: categories.slug }).returning();
    if (!category) conflict("That category slug is already in use.");
    res.status(201).json({ data: category });
  });
  router.put("/categories/:id", json, async (req, res) => {
    const categoryId = id(req);
    const payload = validated(categoryInput, req.body);
    const row = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(categories).where(eq(categories.id, categoryId)).for("update");
      if (!current) return notFound();
      const [updated] = await tx.update(categories).set(payload).where(eq(categories.id, categoryId)).returning();
      return updated;
    });
    res.json({ data: row });
  });
  router.delete("/categories/:id", async (req, res) => {
    const [removed] = await db.delete(categories).where(eq(categories.id, id(req))).returning({ id: categories.id });
    if (!removed) notFound();
    res.status(204).end();
  });

  router.get("/books", async (_req, res) => {
    const [results, links, versions] = await Promise.all([
      db.select().from(books).orderBy(desc(books.createdAt)),
      db.select().from(bookCategories),
      db.select(versionFields).from(bookVersions).orderBy(desc(bookVersions.edition)),
    ]);
    const groupedLinks = Map.groupBy(links, (row) => row.bookId);
    const groupedVersions = Map.groupBy(versions, (row) => row.bookId);
    res.json({ data: results.map((book) => ({
      ...serializeBook(book),
      categoryIds: groupedLinks.get(book.id)?.map((link) => link.categoryId) ?? [],
      versions: groupedVersions.get(book.id) ?? [],
    })) });
  });
  router.post("/books", json, async (req, res) => {
    const { categoryIds, ...input } = validated(bookInput, req.body);
    const book = await db.transaction(async (tx) => {
      await ensureCategories(tx, categoryIds);
      const [created] = await tx.insert(books).values(input).returning();
      if (categoryIds.length) await tx.insert(bookCategories).values(categoryIds.map((categoryId) => ({ bookId: created.id, categoryId })));
      return created;
    });
    res.status(201).json({ data: serializeBook(book) });
  });
  router.put("/books/:id", json, async (req, res) => {
    const bookId = id(req);
    const { categoryIds, ...input } = validated(bookInput, req.body);
    const book = await db.transaction(async (tx) => {
      await lockBook(tx, bookId);
      await ensureCategories(tx, categoryIds);
      const [updated] = await tx.update(books).set(input).where(eq(books.id, bookId)).returning();
      await tx.delete(bookCategories).where(eq(bookCategories.bookId, bookId));
      if (categoryIds.length) await tx.insert(bookCategories).values(categoryIds.map((categoryId) => ({ bookId, categoryId })));
      return updated;
    });
    res.json({ data: serializeBook(book) });
  });
  router.post("/books/:id/status", json, async (req, res) => {
    const bookId = id(req);
    const { status } = validated(z.object({ status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) }).strict(), req.body);
    const book = await db.transaction(async (tx) => {
      const current = await lockBook(tx, bookId);
      if (status === "PUBLISHED") {
        const [version] = await tx.select({ id: bookVersions.id }).from(bookVersions).where(eq(bookVersions.bookId, bookId)).limit(1);
        if (!current.coverKey || !version) conflict("Add a cover and an edition before publishing.");
      }
      const [updated] = await tx.update(books).set({ status }).where(eq(books.id, bookId)).returning();
      return updated;
    });
    res.json({ data: serializeBook(book) });
  });

  router.put("/books/:id/cover", fileParser("image/jpeg", maxCoverBytes), async (req, res) => {
    const bookId = id(req);
    const store = configuredStorage();
    const bytes = fileBody(req, "image/jpeg");
    validateCover(bytes);
    await db.transaction((tx) => lockBook(tx, bookId));
    const key = `covers/${randomUUID()}.jpg`;
    await store.put("assets", key, bytes, "image/jpeg");
    try {
      const oldKey = await db.transaction(async (tx) => {
        const book = await lockBook(tx, bookId);
        await tx.update(books).set({ coverKey: key }).where(eq(books.id, bookId));
        return book.coverKey;
      });
      if (oldKey) await cleanup(store, "assets", oldKey);
    } catch (error) {
      if (error instanceof BookError) await cleanup(store, "assets", key);
      throw error;
    }
    res.status(204).end();
  });

  router.post("/books/:id/versions", fileParser("application/pdf", maxPdfBytes), async (req, res) => {
    const bookId = id(req);
    const store = configuredStorage();
    const samplePages = validated(z.string().regex(/^\d{1,2}$/).transform(Number).refine((n) => n <= 20), req.query.samplePages ?? "0");
    const bytes = fileBody(req, "application/pdf");
    await db.transaction((tx) => lockBook(tx, bookId));
    const { pageCount, sample } = await preparePdf(bytes, samplePages);
    if (sample && sample.byteLength > maxPdfBytes) throw new BookError(422, "SAMPLE_TOO_LARGE", "Choose fewer sample pages.");
    const key = randomUUID();
    const pdfKey = `books/${key}.pdf`;
    const sampleKey = sample ? `samples/${key}.pdf` : null;
    await store.put("full", pdfKey, bytes, "application/pdf");
    if (sample && sampleKey) {
      try { await store.put("assets", sampleKey, sample, "application/pdf"); }
      catch (error) { await cleanup(store, "full", pdfKey); throw error; }
    }
    try {
      const version = await db.transaction(async (tx) => {
        await lockBook(tx, bookId);
        const [latest] = await tx.select({ edition: bookVersions.edition }).from(bookVersions)
          .where(eq(bookVersions.bookId, bookId)).orderBy(desc(bookVersions.edition)).limit(1);
        const [created] = await tx.insert(bookVersions).values({
          bookId, edition: (latest?.edition ?? 0) + 1, pdfKey, sampleKey,
          pageCount, samplePages, fileBytes: bytes.byteLength,
        }).returning(versionFields);
        return created;
      });
      res.status(201).json({ data: version });
    } catch (error) {
      if (error instanceof BookError) {
        await cleanup(store, "full", pdfKey);
        if (sampleKey) await cleanup(store, "assets", sampleKey);
      }
      throw error;
    }
  });

  router.get("/books/:id/cover", async (req, res) => {
    const [book] = await db.select({ coverKey: books.coverKey }).from(books).where(eq(books.id, id(req)));
    if (!book?.coverKey) return notFound();
    res.json({ data: { url: await configuredStorage().preview(book.coverKey, false) } });
  });
  router.get("/books/:id/versions/:versionId/sample", async (req, res) => {
    const [version] = await db.select({ sampleKey: bookVersions.sampleKey }).from(bookVersions)
      .where(and(eq(bookVersions.bookId, id(req)), eq(bookVersions.id, validated(uuid, req.params.versionId))));
    if (!version?.sampleKey) return notFound();
    res.json({ data: { url: await configuredStorage().preview(version.sampleKey, true) } });
  });

  const handleBookError: ErrorRequestHandler = (error, _req, res, next) => {
    if (error instanceof BookError) {
      res.status(error.status).json({ error: { code: error.code, message: error.message } });
      return;
    }
    if (error?.code === "23505" || error?.cause?.code === "23505") {
      res.status(409).json({ error: { code: "CATALOGUE_CONFLICT", message: "A matching catalogue item already exists." } });
      return;
    }
    next(error);
  };
  router.use(handleBookError);
  return router;
}
