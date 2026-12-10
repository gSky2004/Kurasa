# Database

Phase 1 configures PostgreSQL, pg, Drizzle ORM and Drizzle Kit. The readiness probe runs SELECT 1, which returns one row without creating or reading a table. No domain migrations apply in Phase 1. Phase 2 reviews the identity schema before generating and applying its first migration.

Use UUID keys, foreign keys, TIMESTAMPTZ and versioned SQL. Store whole-TZS amounts in PostgreSQL BIGINT, use TypeScript bigint for arithmetic, and return decimal strings in JSON. Apply migrations to a development database first.

## Identity design

A user has zero or more sessions. Each session belongs to one user through a foreign key with cascading deletion. Normalized E.164 phone numbers and session token digests are unique. UUIDs identify both records. Session expiry and creation dates use TIMESTAMPTZ. Verification timestamps start null. Password reset token storage is deferred until a verified delivery channel is configured and tested.

The first generated SQL migration is [0000_many_stranger.sql](../server/drizzle/0000_many_stranger.sql). It creates the two-value role enum, the users and sessions tables, and indexes for user session lookup and expiry. Drizzle's migration journal prevents applying the same migration twice.

## Catalogue design

A book has many immutable PDF editions and can belong to many categories through book_categories. The join table's composite primary key prevents duplicate assignments. An edition number must be unique per book. A book row lock serializes edition numbering and publishing decisions. Book prices are nonnegative BIGINT amounts in TZS and are serialized as decimal strings. The database stores object keys and file metadata. Supabase stores PDF bytes and cover bytes.

The [catalogue migration](../server/drizzle/0001_round_leo.sql) was generated against the committed identity migration.
