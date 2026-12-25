# Learn at Home Education — v1.2.0-alpha.1

React + Supabase learning platform. v1.2 Pass 1 is a frontend redesign.

## v1.2 Pass 1 status

### Implemented
- Shared design system, SVG icons, desktop sidebar and mobile tab bar.
- Dashboard, Explore, My Learning, Progress, Achievements, Settings and topic pages.
- Subject, search and difficulty filtering with breadcrumbs.
- No database or dependency changes.

### Partially implemented
- Curriculum: the seed still holds one topic (Linear equations). The broader K–12 curriculum is **not** built.
- Hierarchy is Subject → Category → Topic; there are no units.
- Grade, weekly goal and text size are stored only on the device; grade does not filter content.
- Achievements are calculated from saved activity and are not stored.

### Planned
- Pass 2: curriculum content, units, grade data and grade filtering.
- Pass 3: interactive lessons. Pass 4: streaks, lesson completion, personalization.
- Pass 5: persistence of preferences. Pass 6: testing and release.

## Requirements

- Node.js 18 or newer
- A Supabase project
- Anonymous sign-ins enabled in Supabase Authentication
- Email/password sign-in enabled if learners should be able to upgrade guest accounts

## Supabase setup

### New Supabase project

1. In **Authentication → Providers**, enable **Anonymous sign-ins** and **Email**.
2. In **Authentication → URL Configuration**, add your local development URL (usually `http://localhost:5173`) and your deployed site URL to the allowed redirect URLs.
3. In the SQL Editor, run these files once and in this order:
   - `supabase/migrations/001_init.sql`
   - `supabase/seed.sql`
   - `supabase/migrations/002_platform_features.sql`

### Existing project already running beta.1

If you have already applied `001_init.sql` and `seed.sql`, **do not run them again**. Run only `supabase/migrations/002_platform_features.sql`, once. Migration 002 creates the profile, bookmark, and practice-history tables and the logged-practice RPC. It is not designed to be run repeatedly.

Do not expose a Supabase service-role key in the frontend. The app uses only the project's public anon/publishable key.

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` to your Supabase project URL.
3. Set `VITE_SUPABASE_ANON_KEY` to your Supabase anon/publishable key.
4. Install dependencies and start the development server:

   ```bash
   npm install
   npm run dev
   ```

If the Supabase variables are missing, the app displays setup guidance instead of initializing an invalid client.

## Build and deploy

```bash
npm install
npm run build
npm run preview
```

For a repository hosted under a path (for example, `https://example.github.io/repo-name/`), set `VITE_BASE=/repo-name/` during the build. For a domain-root deployment, use `VITE_BASE=/`. The production build is written to `dist/`.

## Implemented behavior and security notes

- Guest users receive a Supabase anonymous identity. Their progress is saved to that user and is available on the same browser/device while the session remains available; it does not automatically sync to another device.
- A guest can add an email, verify it, then set a password. The account page refreshes the Supabase session after returning from the email-confirmation flow so the updated non-anonymous account state is recognized.
- Signing in to a separate existing account switches to that account. It does not merge the guest account's progress.
- Topic mastery is stored separately for each user/topic pair. Practice checking does not change mastery.
- Assessment answer keys are protected by RLS and are not selectable by the browser client. Correctness and mastery updates are handled by server-side RPC functions.
- The frontend accepts optional video embeds only from HTTPS YouTube/Vimeo player URLs.
- The browser uses the public anon/publishable key. Never use a service-role key in a Vite environment variable.

## Suggested verification checklist

Test against a non-production Supabase project before public deployment:

1. Confirm the homepage loads and the Linear Equations topic opens.
2. Check that subject tiles, search and difficulty chips filter Explore.
3. As a guest, start an assessment, answer correctly and incorrectly, stop, reload, and resume.
4. Confirm mastery remains between 0 and 100 and is independent per topic/user.
5. Confirm reaching 100% completes the session and reset affects only the selected topic.
6. Confirm practice feedback works and practice attempts do not change mastery; confirm practice history appears on the dashboard.
7. Add and remove a bookmark, then reload.
8. Add an email to a guest account, verify it, return to the app, and confirm the account page recognizes the upgraded account before setting a password. Confirm the same user ID and progress remain.
9. Sign in to a separate existing account and confirm the UI warns that guest progress is not merged.
10. Confirm `answer_keys` and `scoring` cannot be selected directly and one user cannot read another user's progress.
11. Test missing/invalid environment variables, mobile layout, keyboard navigation, and the deployed base path.

## Further limitations

- Practice cycles through available questions; history records the first answer per question.
- The assessment algorithm needs live Supabase testing and educational calibration.
- `.github/workflows/deploy.yml` deploys on pushes to `development/v1.1-beta`.
