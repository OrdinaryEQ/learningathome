# 1.2.0-alpha.1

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

# 1.1.0-beta.2

Fixes:
- Corrected the subject filter so the selected subject actually filters topics.
- Refreshes the Supabase session after the account page loads, outside the auth-state callback, so an email-verified guest account can be recognized as non-anonymous before setting a password.
- Clarified guest progress persistence and the email-verification upgrade flow.
- Prevented overlapping bookmark writes and added a dashboard save-session guard.
- Added non-negative and internally consistent counters to the practice-session table in migration 002.
- Rewrote README setup and scope notes to match implemented features and distinguish a fresh database from an existing beta.1 database.

Database instructions:
- Fresh project: run `001_init.sql`, then `seed.sql`, then `002_platform_features.sql`, each once.
- Existing beta.1 project where 001 and seed were already applied: run **only** `002_platform_features.sql`, once.
- `001_init.sql` and `seed.sql` are unchanged from beta.1.

Dependency:
- Updated the Vite range to `^6.4.6` to match the security-updated version used in the Codespace review. Run `npm install` to generate/update the local lockfile.

Verification:
- Static source checks and archive integrity are checked for this package. A live Supabase integration test is not possible without the project's credentials/database.

Still to do:
- Expand the curriculum beyond the single seeded Linear Equations topic.
- Add broader subject/category pages, navigation, and richer filters.
- Complete live Supabase integration and educational calibration testing.
