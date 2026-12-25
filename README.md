# Learn at Home Education (core release)

## Setup
1. Create a Supabase project.
2. Authentication settings: enable anonymous sign-ins and email; add your site URL to the redirect URLs.
3. SQL editor: run `supabase/migrations/001_init.sql`, then `supabase/seed.sql` (once each).
4. `cp .env.example .env`, fill in the project URL and anon key (never the service-role key).
5. `npm install && npm run dev`

## Deploy
Set `VITE_BASE` (for example `/repo-name/`), run `npm run build`, host `dist/`.

## Test (not yet run)
- As a guest, answer correctly and incorrectly, stop, reopen the browser, resume: mastery persists.
- 3 correct in a row raises difficulty; reaching 100 completes; reset affects only that topic.
- Call `submit_answer` twice for one question: the second fails.
- Selecting from `answer_keys` with the anon key returns nothing.
- With a second user, confirm you cannot read the first user's rows.
- Add an email as a guest, verify, and confirm the user id and progress are unchanged.

## Not built yet
English, Science, Spanish and 25 more topics; dashboard, history, profiles, bookmarks,
practice history and hints; password recovery; filters, previous/next links, subject pages; LaTeX; dark mode; Tailwind and TypeScript.
Schema is simplified: lesson text is on `topics`, options are an array on `questions`.
