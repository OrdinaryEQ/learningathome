# Learn at Home Education — corrected core prototype

This ZIP contains the corrected core prototype. It is not yet the complete product: the initial seed curriculum still contains only one Mathematics topic (Linear Equations). The dashboard, profiles, bookmarks, practice history, password recovery, and the remaining subjects/topics are future development work.

## Requirements

- Node.js 18 or newer
- A Supabase project
- Anonymous sign-ins enabled in Supabase Authentication
- Email/password sign-in enabled if you want users to upgrade guest accounts

## Supabase setup

1. Create a new Supabase project.
2. In **Authentication → Providers**, enable **Anonymous sign-ins** and **Email**.
3. In **Authentication → URL Configuration**, add the local development URL (usually `http://localhost:5173`) and your eventual deployed site URL to the allowed redirect URLs.
4. Open the Supabase SQL Editor and run `supabase/migrations/001_init.sql` once on the new project.
5. Run `supabase/seed.sql` once after the migration.

> The migration is intended for a fresh project. It creates tables, policies, functions, grants, and indexes. Do not run it repeatedly on an existing database; it is not an incremental migration.

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` to the Supabase project URL.
3. Set `VITE_SUPABASE_ANON_KEY` to the Supabase publishable/anon key. Never put a service-role key in a frontend environment variable.
4. Install and start:

   ```bash
   npm install
   npm run dev
   ```

If the Supabase variables are missing, the app now displays a setup message instead of crashing during client initialization.

## Build and deploy

```bash
npm install
npm run build
npm run preview
```

For a repository hosted under a path (for example, `https://example.github.io/repo-name/`), set `VITE_BASE=/repo-name/` during the build. For a domain-root deployment, use `VITE_BASE=/`.

The production build is written to `dist/`. Deploy that directory to your static host. Configure the same Supabase URL and anon key as build-time environment variables.

## Important implementation notes

- Guest accounts use Supabase anonymous authentication. Progress is tied to that anonymous Supabase user and can persist in the same browser while its auth session remains available. It does not automatically sync to another device.
- Adding an email to the guest identity is intended to preserve the same Supabase user ID. Verify the email before setting the account password.
- Signing in to an existing account switches to that account; it does not merge the current guest's progress into the existing account.
- Topic mastery is stored separately for each user/topic pair.
- Practice checking does not change mastery.
- Assessment answer keys are kept in a table with RLS enabled and no client SELECT policy/grant. The client can only receive assessment correctness/answer feedback after submitting an answer through the RPC.
- The frontend validates optional video embeds against HTTPS YouTube/Vimeo embed hosts before rendering them.
- The assessment RPCs perform answer validation and mastery updates server-side. The frontend anon key is public by design; the service-role key must never be used in the browser.

## Suggested verification checklist

Run these against a non-production Supabase project before deployment:

1. Apply the migration to a fresh project, then apply the seed file.
2. Confirm the homepage loads and the Linear Equations topic opens.
3. As a guest, start an assessment, answer correctly and incorrectly, stop, reload the page, and resume.
4. Confirm mastery remains between 0 and 100 and is independent for each topic/user.
5. Confirm three consecutive correct answers can increase difficulty and repeated incorrect answers can lower it.
6. Confirm reaching 100% completes the session and prevents another attempt until mastery is reset.
7. Confirm reset affects only the selected topic and stops its active assessment.
8. Submit the same assessment question twice; the second submission should be rejected.
9. Confirm practice feedback works and practice attempts do not change mastery.
10. Using the anon/authenticated client, confirm `answer_keys` and `scoring` cannot be selected directly.
11. With a second user, confirm they cannot read the first user's mastery, sessions, or attempts.
12. Add an email to a guest account, verify it, set a password, and confirm the same user ID and progress remain.
13. Sign in to a separate existing account and confirm the UI warns that the guest account's progress is not merged.
14. Test missing environment variables, invalid Supabase credentials, mobile layout, keyboard navigation, and the deployed base path.

## Current scope limitations

- Seed content: Mathematics → Algebra → Linear Equations only.
- No complete dashboard, profile editor, bookmarks, progress history, password reset, topic filters, previous/next topic navigation, or full subject landing pages yet.
- Practice mode cycles through the topic's available practice questions; it does not yet record a separate practice history.
- The content schema is intentionally compact: lesson text is stored on `topics`, and multiple-choice options are stored as an array on `questions`.
- The assessment algorithm is a first implementation and still needs live Supabase integration testing and educational calibration.
