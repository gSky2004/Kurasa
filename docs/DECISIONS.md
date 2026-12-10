# Decisions

- Use Node.js 24 LTS and one npm workspace for both packages.
- Use an optional local PostgreSQL 17 Compose service. CI uses an isolated PostgreSQL service. Runtime database configuration comes from DATABASE_URL.
- Keep liveness separate from readiness. Vite proxies /api during development to keep browser requests same-origin.
- Start versioned domain migrations with identity in Phase 2.

- Support a same-origin built deployment by setting CLIENT_DIST_DIR. Hosting and the final origin configuration will be reviewed before production deployment.
- Scope the patched esbuild version to Drizzle Kit's @esbuild-kit/core-utils dependency. Remove the override after upgrading to a Drizzle Kit release that resolves GHSA-67mh-4wv8-2f99 upstream.
