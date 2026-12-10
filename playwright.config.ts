import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { browserName: "chromium" },
  projects: [
    { name: "vite-proxy", use: { baseURL: "http://127.0.0.1:5173" } },
    { name: "express-build", use: { baseURL: "http://127.0.0.1:3000" } },
  ],
  webServer: [
    {
      command: "npm run start --workspace server",
      env: { CLIENT_DIST_DIR: resolve("client/dist") },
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
