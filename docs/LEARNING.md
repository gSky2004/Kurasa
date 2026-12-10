# Learning notes

- Vite proxies browser requests to Express during development. Inspect /api/v1/health/ready in the browser Network panel.
- Liveness checks the HTTP process. Readiness checks the Drizzle and pg connection with SELECT 1.
- npm ci installs from the committed lockfile. Vitest and Supertest exercise the API, and Playwright checks the full path from Chromium through PostgreSQL.
