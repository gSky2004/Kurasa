# Kurasa engineering workflow

Read docs/PROGRESS.md and the relevant requirements before each phase. Use docs/PRD.md, ARCHITECTURE.md, DATABASE.md, API.md, and ROADMAP.md as the project reference.

- Complete the authorized phase autonomously. Plan, edit, install, test, fix, and document routine work without asking for individual approvals.
- Ask before remote publication, production deployment, paid services, destructive changes to important data, or real financial transactions. Raise missing credentials and major product, architecture, security, or infrastructure blockers. Continue independent work where possible.
- Keep the PERN TypeScript modular monolith, Drizzle and pg, private Supabase Storage, and AzamPay. Exactly two roles, CLIENT and SERVER.
- Verify payment independently before granting ownership. Use versioned SQL migrations, integer money, server-side authorization, and environment secrets.
- Record decisions and actual verification. Mark unverified behavior UNKNOWN or UNTESTED. End each authorized phase with one structured report and wait for review.
