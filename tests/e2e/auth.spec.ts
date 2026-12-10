import { expect, test } from "@playwright/test";

test("a reader registers, signs in and signs out", async ({ page }, info) => {
  const phone = info.project.name === "vite-proxy" ? "0754123452" : "0754123453";
  await page.goto("/#/register");
  await page.getByLabel("Name", { exact: true }).fill("Kurasa Reader");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill("a longer browser test password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill("a longer browser test password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Kurasa Reader" })).toBeVisible();
  await expect(page.getByText(/Unverified/)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
