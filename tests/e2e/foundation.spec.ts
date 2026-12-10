import { expect, test } from "@playwright/test";

test("the browser reaches PostgreSQL through the configured frontend origin", async ({ page }) => {
  await page.goto("/#/status");
  await expect(page.getByRole("heading", { name: "Kurasa" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Connected to the Kurasa service.");
});

test("readiness and retry work without newer AbortSignal methods", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(AbortSignal, "any");
    Reflect.deleteProperty(AbortSignal, "timeout");
  });
  await page.route("**/api/v1/health/ready", (route) => route.fulfill({ status: 503 }), { times: 1 });

  await page.goto("/#/status");
  await expect(page.getByRole("status")).toHaveText("The Kurasa service is unavailable.");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("status")).toHaveText("Connected to the Kurasa service.");
});
