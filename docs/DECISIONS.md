# Decisions

- Use Node.js 24 LTS and one npm workspace for both packages.
- Use an optional local PostgreSQL 17 Compose service. CI uses an isolated PostgreSQL service. Runtime database configuration comes from DATABASE_URL.
- Keep liveness separate from readiness. Vite proxies /api during development to keep browser requests same-origin.
- Start versioned domain migrations with identity in Phase 2.
