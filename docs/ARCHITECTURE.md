# Architecture

One npm workspace contains a React/Vite/Tailwind client and an Express/TypeScript server. During development Vite proxies relative /api requests to Express. For a built deployment, Express can serve the compiled client from CLIENT_DIST_DIR and handle /api on the same origin. Express exposes /api/v1, uses Zod for environment validation, and checks PostgreSQL via Drizzle and the pg pool. Liveness checks the HTTP process. Readiness checks PostgreSQL as well.

Business modules will remain in the server. Later boundaries include identity, catalogue, payments, library, and administration. Supabase private object storage and AzamPay connect to the server. Production hosting and cookie configuration require review before launch.
