import { sql } from "drizzle-orm";
import { bigint, check, integer, primaryKey, unique, index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const accountRole = pgEnum("account_role", ["CLIENT", "SERVER"]);

export const users = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  phone: text().notNull().unique(),
  email: text(),
  passwordHash: text("password_hash").notNull(),
  role: accountRole().notNull().default("CLIENT"),
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid().primaryKey().defaultRandom(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("sessions_user_id_idx").on(table.userId), index("sessions_expires_at_idx").on(table.expiresAt)]);

export const bookStatus = pgEnum("book_status", ["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const books = pgTable("books", {
  id: uuid().primaryKey().defaultRandom(),
  title: text().notNull(),
  description: text().notNull(),
  priceTzs: bigint("price_tzs", { mode: "bigint" }).notNull(),
  status: bookStatus().notNull().default("DRAFT"),
  coverKey: text("cover_key").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [check("books_price_nonnegative", sql`${table.priceTzs} >= 0`)]);

export const categories = pgTable("categories", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  slug: text().notNull().unique(),
});

export const bookCategories = pgTable("book_categories", {
  bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
}, (table) => [
  primaryKey({ columns: [table.bookId, table.categoryId] }),
  index("book_categories_category_idx").on(table.categoryId),
]);

export const bookVersions = pgTable("book_versions", {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "restrict" }),
  edition: integer().notNull(),
  pdfKey: text("pdf_key").notNull().unique(),
  sampleKey: text("sample_key").unique(),
  fileBytes: integer("file_bytes").notNull(),
  pageCount: integer("page_count").notNull(),
  samplePages: integer("sample_pages").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("book_versions_edition_unique").on(table.bookId, table.edition),
  check("book_versions_positive_metadata", sql`${table.edition} > 0 AND ${table.fileBytes} > 0 AND ${table.pageCount} > 0`),
  check("book_versions_sample_range", sql`${table.samplePages} >= 0 AND ${table.samplePages} < ${table.pageCount}
    AND ((${table.samplePages} = 0) = (${table.sampleKey} IS NULL))`),
]);
