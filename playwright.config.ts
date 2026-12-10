import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://127.0.0.1:5173", browserName: "chromium" },
  webServer: [
    {
      command: "npm run start --workspace server",
      url: "http://127.0.0.1:3000/api/v1/health/ready",
      timeout: 30_000,
    },
    {
      command: "npm run dev --workspace client",
      url: "http://127.0.0.1:5173",
      timeout: 30_000,
    },
  ],
});
