# Alpha.4.2.1 — fixes and verification

## Scope
A small stabilization pass on alpha.4.2. No curriculum records, topic IDs, Supabase schema, or existing migrations were changed. No database migration was added.

## Bugs addressed
- JSON imports containing numeric, object, or malformed string question IDs could throw at `.toLowerCase()` or reach the database with invalid IDs. They now produce a clear validation error.
- Missing IDs are generated as UUIDs and validated before draft save.
- Duplicate IDs are detected case-insensitively.
- Malformed question objects/options are rejected safely.
- Choice answers must match one of the normalized options.
- Numeric answers are checked against the numeric format accepted by the publish function.
- SQL verification previously returned only a partial set of checks and could omit missing objects. It now stops with an explicit error for missing required objects and reports individual checks for RLS, grants, policies, triggers, and admin RPC security configuration.

## Files changed
- `src/topicJson.js` — defensive validation and normalization.
- `tests/topicJson.test.js` — expanded tests.
- `supabase/tests/verify.sql` — stricter read-only database verification.
- `README.md` — corrected migration guidance, admin instructions, CMS limits, and verification steps.
- `CHANGELOG.md` — alpha.4.2.1 release notes.
- `FIXES_IN_THIS_PASS.md` — this report.
- `package.json` and `package-lock.json` — version updated to 1.2.0-alpha.4.2.1.

## Migration instructions
No new migration. Alpha.4.2.1 uses the same database baseline as alpha.4.2: migrations 001-006. Do not run migration 006 unless migrations 001-005 are already applied. Do not rerun the seed scripts on an existing database. Run `supabase/tests/verify.sql` only after confirming the migration sequence.

## Tests actually executed
- `npm test`: 7 tests passed.
- File-level inspection of migrations 004-006 and the CMS RPC call paths.

## Not executed
- `npm ci`: not yet completed in this environment; dependencies are not currently present in `node_modules`.
- `npm run build`: not run because dependencies are unavailable.
- `supabase/tests/verify.sql`: not run against a live Supabase database.
- Browser workflow, role/RLS integration, and student-history preservation tests: not run against a real database.

## Existing CMS limitation retained
Publishing still requires at least 8 practice and 8 assessment questions. The current seeded topics do not all meet this threshold, so edits to those topics cannot be published until their question banks meet the requirement. Published questions are intentionally not removable through the current editor because student history may reference them.

## Readiness
- Local JSON validation tests: verified.
- Local app build: unverified.
- Supabase integration: unverified; use a disposable project or a backup before testing.
- Production deployment: not ready until the build and database/browser checks pass.
