# Database

Phase 1 configures PostgreSQL, pg, Drizzle ORM and Drizzle Kit. The readiness probe runs SELECT 1, which returns one row without creating or reading a table. No domain migrations apply in Phase 1. Phase 2 reviews the identity schema before generating and applying its first migration.

Use UUID keys, foreign keys, TIMESTAMPTZ and versioned SQL. Store whole-TZS amounts in PostgreSQL BIGINT, use TypeScript bigint for arithmetic, and return decimal strings in JSON. Apply migrations to a development database first.
