# Fixes in this pass

## Database and Supabase

- Replaced the invalid `GRANT EXECUTE ON FUNCTION` statement with explicit function signatures.
- Explicitly granted read access only to published learning content and the authenticated user's own progress rows; RLS remains enabled.
- Explicitly denied client table access to `answer_keys` and `scoring`.
- Restricted execution of internal helper functions; only the five intended RPC entry points are executable by authenticated users.
- Hardened `SECURITY DEFINER` function search paths and schema-qualified database objects.
- Added server-side checks for missing questions/answer keys/scoring rows, wrong question/session combinations, unauthenticated calls, and oversized answers.
- Added data constraints for mastery, assessment counters, difficulty, question types, and answer-key content.
- Improved practice checking to return explicit errors for invalid or unavailable practice questions.

## Frontend

- Avoided initializing the Supabase client with empty environment variables; the app now displays setup guidance instead.
- Made anonymous session initialization safe when multiple components request it at once.
- Load mastery only after the guest/authenticated session is initialized, and handle query errors.
- Added explicit handling for missing assessment/practice RPC results.
- Improved answer form state, input length limits, disabled states, and feedback announcements.
- Improved assessment reload/resume and stop/reset error handling.
- Improved account form validation and clarified that signing into another account does not merge guest progress.
- Validated optional video embeds against HTTPS YouTube/Vimeo embed hosts and paths.
- Added small-screen and keyboard-focus styling.

## Seed and documentation

- Added a further hard-difficulty assessment question. The seed now contains 2 practice questions and 13 assessment questions for Linear Equations.
- Rewrote the README with setup, deployment, security, and verification instructions.

## Verification status

- `package.json` parses as valid JSON.
- The JSX/JavaScript source passed TypeScript's syntax transpilation check.
- The seed question count and RPC grant signatures were checked with local scripts.
- A full Vite production build and live Supabase migration/integration tests were **not** run because dependency installation could not complete in this environment and no Supabase project credentials/database were provided.
