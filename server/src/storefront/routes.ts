import { and, asc, desc, eq, exists, ilike, inArray, or, sql } from "drizzle-orm";
import express, { type ErrorRequestHandler } from "express";
import { z } from "zod";
import type { Database } from "../auth/service.js";
import { bookCategories, books, bookVersions, categories } from "../db/schema.js";
import { BookError } from "../books/files.js";

export type StoreInfo = {
  name: string; authorName?: string; authorBioEn?: string; authorBioSw?: string; whatsapp?: string;
};
const pageSize = 12;
const filters = z.object({
  q: z.string().trim().max(100).default(""),
  category: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
}).strict();
const published = eq(books.status, "PUBLISHED");
const metadata = {
  id: books.id, title: books.title, description: books.description, priceTzs: books.priceTzs,
  hasCover: sql<boolean>`${books.coverKey} IS NOT NULL`,
};

export function createStorefrontRouter(db: Database, info: StoreInfo, storage?: { readAsset(key: string): Promise<Uint8Array> }) {
  const router = express.Router();
  const latestVersion = (bookId: string) => db.select({
    samplePages: bookVersions.samplePages, sampleKey: bookVersions.sampleKey,
  }).from(bookVersions).where(eq(bookVersions.bookId, bookId)).orderBy(desc(bookVersions.edition)).limit(1);
  const categoryFields = { id: categories.id, slug: categories.slug, name: categories.name };
  function validBookId(input: unknown) {
    const result = z.uuid().safeParse(input);
    if (!result.success) throw new BookError(404, "NOT_FOUND", "Book not found.");
    return result.data;
  }

  router.get("/", (_req, res) => res.json({ data: info }));
  router.get("/categories", async (_req, res) => {
    const result = await db.selectDistinct(categoryFields).from(categories)
      .innerJoin(bookCategories, eq(bookCategories.categoryId, categories.id))
      .innerJoin(books, eq(bookCategories.bookId, books.id)).where(published).orderBy(asc(categories.name));
    res.json({ data: result });
  });
  router.get("/books", async (req, res) => {
    const parsed = filters.safeParse(req.query);
    if (!parsed.success) throw new BookError(400, "INVALID_FILTER", "Invalid catalogue filter.");
    const { q, category, page } = parsed.data;
    const escaped = q.replace(/[\\%_]/g, (char) => "\\" + char);
    const match = `%${escaped}%`;
    const categoryFilter = category ? exists(db.select({ id: bookCategories.bookId }).from(bookCategories)
      .innerJoin(categories, eq(bookCategories.categoryId, categories.id))
      .where(and(eq(bookCategories.bookId, books.id), eq(categories.slug, category)))) : undefined;
    const rows = await db.select(metadata).from(books).where(and(
      published, q ? or(ilike(books.title, match), ilike(books.description, match)) : undefined, categoryFilter,
    )).orderBy(desc(books.createdAt), desc(books.id)).limit(pageSize + 1).offset((page - 1) * pageSize);
    const visible = rows.slice(0, pageSize);
    const tags = visible.length ? await db.select({ ...categoryFields, bookId: bookCategories.bookId }).from(bookCategories)
      .innerJoin(categories, eq(categories.id, bookCategories.categoryId))
      .where(inArray(bookCategories.bookId, visible.map((book) => book.id))).orderBy(asc(categories.name)) : [];
    const grouped = Map.groupBy(tags, (tag) => tag.bookId);
    res.json({
      data: visible.map((book) => ({ ...book, priceTzs: book.priceTzs.toString(),
        categories: grouped.get(book.id)?.map(({ bookId: _, ...tag }) => tag) ?? [],
      })),
      meta: { page, hasNext: rows.length > pageSize },
    });
  });
  router.get("/books/:id", async (req, res) => {
    const bookId = validBookId(req.params.id);
    const [book] = await db.select(metadata).from(books).where(and(eq(books.id, bookId), published)).limit(1);
    if (!book) throw new BookError(404, "NOT_FOUND", "Book not found.");
    const [[latest], tags] = await Promise.all([
      latestVersion(bookId),
      db.select(categoryFields).from(bookCategories).innerJoin(categories, eq(categories.id, bookCategories.categoryId))
        .where(eq(bookCategories.bookId, bookId)).orderBy(asc(categories.name)),
    ]);
    res.json({ data: { ...book, priceTzs: book.priceTzs.toString(), samplePages: latest?.samplePages ?? 0, categories: tags } });
  });
  router.get("/books/:id/assets/:kind", async (req, res) => {
    const bookId = validBookId(req.params.id);
    const kind = req.params.kind;
    if (kind !== "cover" && kind !== "sample") throw new BookError(404, "NOT_FOUND", "Book asset not found.");
    const [book] = await db.select({ coverKey: books.coverKey }).from(books).where(and(eq(books.id, bookId), published)).limit(1);
    if (!book) throw new BookError(404, "NOT_FOUND", "Book not found.");
    const key = kind === "cover" ? book.coverKey : (await latestVersion(bookId))[0]?.sampleKey;
    if (!key) throw new BookError(404, "NOT_FOUND", "Book asset not found.");
    if (!storage) throw new BookError(503, "ASSET_UNAVAILABLE", "Book asset is unavailable.");
    const bytes = await storage.readAsset(key);
    res.type(kind === "cover" ? "image/jpeg" : "application/pdf");
    if (kind === "sample") {
      res.set("Content-Disposition", 'attachment; filename="sample.pdf"');
      res.set("Content-Security-Policy", "sandbox");
    }
    res.send(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  });

  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (error instanceof BookError) {
      res.status(error.status).json({ error: { code: error.code, message: error.message } });
      return;
    }
    next(error);
  };
  router.use(handleError);
  return router;
}
