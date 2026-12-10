CREATE TYPE "public"."book_status" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED');--> statement-breakpoint
CREATE TABLE "book_categories" (
	"book_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	CONSTRAINT "book_categories_book_id_category_id_pk" PRIMARY KEY("book_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "book_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"edition" integer NOT NULL,
	"pdf_key" text NOT NULL,
	"sample_key" text,
	"file_bytes" integer NOT NULL,
	"page_count" integer NOT NULL,
	"sample_pages" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_versions_pdf_key_unique" UNIQUE("pdf_key"),
	CONSTRAINT "book_versions_sample_key_unique" UNIQUE("sample_key"),
	CONSTRAINT "book_versions_edition_unique" UNIQUE("book_id","edition"),
	CONSTRAINT "book_versions_positive_metadata" CHECK ("book_versions"."edition" > 0 AND "book_versions"."file_bytes" > 0 AND "book_versions"."page_count" > 0),
	CONSTRAINT "book_versions_sample_range" CHECK ("book_versions"."sample_pages" >= 0 AND "book_versions"."sample_pages" < "book_versions"."page_count"
    AND (("book_versions"."sample_pages" = 0) = ("book_versions"."sample_key" IS NULL)))
);
--> statement-breakpoint
CREATE TABLE "books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"price_tzs" bigint NOT NULL,
	"status" "book_status" DEFAULT 'DRAFT' NOT NULL,
	"cover_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "books_cover_key_unique" UNIQUE("cover_key"),
	CONSTRAINT "books_price_nonnegative" CHECK ("books"."price_tzs" >= 0)
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "book_categories" ADD CONSTRAINT "book_categories_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_categories" ADD CONSTRAINT "book_categories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_versions" ADD CONSTRAINT "book_versions_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "book_categories_category_idx" ON "book_categories" USING btree ("category_id");