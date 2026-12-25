# Fixes in this pass — v1.1.0-beta.2

- Fixed subject filtering by removing the local-variable shadowing of the selected subject state.
- Refreshes the Supabase session on the account page after the email callback has been processed. The refresh is performed in a separate async effect, not inside `onAuthStateChange`, so the refreshed JWT's `is_anonymous` claim is used by the account UI.
- Clarified guest progress persistence and email verification steps.
- Added bookmark write locking and dashboard auth-session error handling.
- Added practice-session counter constraints to migration 002.
- Updated README and changelog to reflect the actual implemented beta features and correct migration order.

`supabase/migrations/001_init.sql` and `supabase/seed.sql` are intentionally unchanged. Existing beta.1 databases that already ran those files should run only migration 002, once.

Static source/archive checks were performed. Live Supabase integration testing remains outstanding.
