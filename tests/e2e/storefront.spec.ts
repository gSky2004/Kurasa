import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { Pool } from "pg";

test("a reader filters the published catalogue, changes language and reads a sample", async ({ page }, info) => {
  const title = `Sunrise over the coast ${info.project.name}`;
  const slug = `reader-test-${info.project.name}`;
  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const { rows: [book] } = await db.query(
      "INSERT INTO books (title, description, price_tzs, status) VALUES ($1, $2, 0, 'PUBLISHED') RETURNING id",
      [title, "A test fixture for the public catalogue."],
    );
    const { rows: [category] } = await db.query("INSERT INTO categories (name, slug) VALUES ($1, $2) RETURNING id", [slug, slug]);
    await db.query("INSERT INTO book_categories (book_id, category_id) VALUES ($1, $2)", [book.id, category.id]);
    await db.query(
      "INSERT INTO book_versions (book_id, edition, pdf_key, sample_key, file_bytes, page_count, sample_pages) VALUES ($1, 1, $2, $3, 100, 3, 2)",
      [book.id, "full-" + slug, "sample-" + slug],
    );
    await db.query("INSERT INTO books (title, description, price_tzs) VALUES ($1, 'Private draft fixture', 0)", ["Hidden Sunrise " + slug]);
  } finally { await db.end(); }
  const pdf = await PDFDocument.create();
  pdf.addPage(); pdf.addPage();
  const sample = Buffer.from(await pdf.save());
  await page.route("**/assets/sample", (route) => route.fulfill({ contentType: "application/pdf", body: sample }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Find your next read" })).toBeVisible();
  await page.getByRole("link", { name: "Browse books" }).click();
  await page.getByRole("combobox", { name: "Category" }).selectOption(slug);
  await page.getByRole("searchbox", { name: "Search books" }).fill("sunrise");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText("Hidden Sunrise " + slug, { exact: true })).toHaveCount(0);
  await page.getByRole("heading", { name: title, exact: true }).click();
  await expect(page.getByRole("link", { name: "Share on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me/);
  await page.getByRole("combobox", { name: "Language" }).selectOption("sw");
  await expect(page.locator("html")).toHaveAttribute("lang", "sw");
  await page.getByRole("button", { name: "Soma sampuli ya bure" }).click();
  await expect(page.getByRole("img", { name: "Ukurasa wa sampuli 1" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Inayofuata" }).click();
  await expect(page.getByRole("img", { name: "Ukurasa wa sampuli 2" })).toBeVisible({ timeout: 15_000 });
});
