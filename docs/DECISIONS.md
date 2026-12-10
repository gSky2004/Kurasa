# Decisions

- Use Node.js 24 LTS and one npm workspace for both packages.
- Use an optional local PostgreSQL 17 Compose service. CI uses an isolated PostgreSQL service. Runtime database configuration comes from DATABASE_URL.
- Keep liveness separate from readiness. Vite proxies /api during development to keep browser requests same-origin.
- Start versioned domain migrations with identity in Phase 2.

- Support a same-origin built deployment by setting CLIENT_DIST_DIR. Hosting and the final origin configuration will be reviewed before production deployment.
- Scope the patched esbuild version to Drizzle Kit's @esbuild-kit/core-utils dependency. Remove the override after upgrading to a Drizzle Kit release that resolves GHSA-67mh-4wv8-2f99 upstream.

- Identity uses a seven-day opaque, digest-backed session and a host-only HttpOnly cookie. Configure the exact public HTTPS APP_ORIGIN in production. Mutation origin checks assume same-origin hosting. The per-instance login/registration limiter requires a shared store before scaling to multiple backend instances.
- Recovery remains blocked until a verified delivery channel is selected and configured. Registration records no verification by default. Keep recovery token storage out of the schema until it is used.

- Storefront metadata comes from backend environment variables until seller-managed settings are introduced. Catalogue titles and descriptions remain author-entered text. Storefront navigation and controls are localized into English and Swahili.
- Serve covers and PDF samples through a checked same-origin route. Lazy-load the PDF.js reader when a reader opens a sample. Retain checkout actions for the orders phase and obtain approved legal policy copy before launch.
