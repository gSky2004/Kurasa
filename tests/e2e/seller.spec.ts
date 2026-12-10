import { expect, test } from "@playwright/test";

test("a seller signs in and creates a category and a book", async ({ page }, info) => {
  const title = `Catalogue book ${info.project.name}`;
  await page.goto("/#/login");
  await page.getByLabel("Phone number").fill("0754123454");
  await page.getByLabel("Password").fill("disposable test fixture only");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Manage books" }).click();
  await page.getByLabel("Category name").fill(info.project.name);
  await page.getByLabel("URL slug").fill(info.project.name);
  await page.getByRole("button", { name: "Save category" }).click();
  await expect(page.getByText("Category saved.")).toBeVisible();
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByLabel("Description").fill("A seller's test draft.");
  await page.getByRole("checkbox", { name: info.project.name, exact: true }).check();
  await page.getByRole("button", { name: "Create book" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});
