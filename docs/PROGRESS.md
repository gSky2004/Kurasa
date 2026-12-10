# Progress

## Phase 1 — Foundation

Implemented and verified on the phase-1-foundation branch. Awaiting owner review. Phase 2 is under implementation.

### Review follow-up

- The browser connection check uses AbortController and a timer. The retry test removes AbortSignal.any and AbortSignal.timeout before loading the page.
- Express can serve the built frontend via CLIENT_DIST_DIR while retaining the API on the same origin. Playwright checks both this mode and the Vite development proxy.
- Linux and Windows CI each passed a clean lockfile install, both builds, six API tests with PostgreSQL 17, and four Chromium tests.
- Drizzle Kit read the empty schema successfully and reported no changes. Phase 1 adds no domain migrations.
- Production-only and full dependency audits reported zero vulnerabilities. The lockfile contains the patched esbuild release for the Drizzle Kit development dependency. See DECISIONS.md for the scoped override.

[Verified CI run](https://github.com/gSky2004/Kurasa/actions/runs/48567724466) on commit 8af66a6.

The owner's specific Windows workspace and local database, physical Android hardware, and production hosting remain UNTESTED. The next phase is authentication and authorization, beginning with the identity schema review.

## Phase 2 — Authentication and Authorization

Core identity flow implemented and verified on the phase-2-authentication branch. Awaiting review. Verified account recovery is blocked pending a verified email or SMS delivery channel and credentials.

- CLIENT registration, Tanzanian phone normalization, Argon2id login, seven-day digest-backed sessions, logout, and backend role checks.
- Seller provisioning CLI creates SERVER accounts without exposing a public registration route. Registration leaves contact verification timestamps null.
- The first versioned migration adds users and sessions with a unique normalized phone, unique session digest, role enum, and indexed foreign key and expiry.
- [Linux and Windows CI](https://github.com/gSky2004/Kurasa/actions/runs/48569323650) installed the committed lockfile, applied the migration twice on disposable PostgreSQL 17, built both packages, exercised the seller provisioning command, and passed seven API and six Chromium tests per OS. npm audit reported zero vulnerabilities in the Linux audit job.
- Local workstation migration and production HTTPS deployment remain UNTESTED. The cookie setting for HTTPS was tested by the API suite.

Phase 3 is book management and storage. Recovery remains open for a verified delivery integration.

## Phase 3 — Book management and storage

Implementation is in review on phase-3-book-management. Migration and tests are pending. Live Supabase storage requires development credentials.
