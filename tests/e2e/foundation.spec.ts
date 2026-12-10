import { expect, test } from "@playwright/test";

test("the browser reaches PostgreSQL through Vite and Express", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Kurasa" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Connected to the Kurasa service.");
});
