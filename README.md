# Learn at Home 1.2.0-alpha.4.2.1

This is a stabilization release based on alpha.4.2. It does not change the database schema or add a migration. The existing migrations 001-006 remain the database baseline.

## Supabase database setup

Back up the project before applying migrations. Run SQL files in the order below only when the corresponding objects are not already present.

| Situation | Required order |
|---|---|
| Empty Supabase project | `001_init.sql`, `002_platform_features.sql`, `seed.sql`, `003_curriculum_architecture.sql`, `curriculum_seed.sql`, `004_admin_content.sql`, `005_drafts_publishing.sql`, `006_alpha_4_2_fixes.sql` |
| Existing project with 001, 002 and `seed.sql` applied | `003_curriculum_architecture.sql`, optionally `curriculum_seed.sql` if the four alpha.3 topics have not been seeded, then 004, 005 and 006 |
| Existing project already through 006 | No migration is required for alpha.4.2.1 |

Do not rerun `001_init.sql`, `002_platform_features.sql`, `seed.sql`, or `curriculum_seed.sql` on an existing database. The seed files are not intended as repeatable migrations. Do not rerun 005 after 006: 005 replaces the corrected `admin_hide_topic` function from 006. If 005 must be reapplied for a deliberate recovery, reapply 006 afterward.

### Check which schema objects exist

Run this read-only query in Supabase SQL Editor. It is a diagnostic, not a formal migration ledger; inspect the result and your previous migration records before deciding what to run.

```sql
select
  to_regclass('public.topics') is not null as has_001_core,
  to_regclass('public.profiles') is not null as has_002_features,
  to_regclass('public.units') is not null as has_003_curriculum,
  to_regclass('public.user_roles') is not null as has_004_admin,
  to_regclass('public.topic_drafts') is not null as has_005_drafts,
  exists (
    select 1 from pg_trigger
    where tgrelid = to_regclass('public.topic_drafts')
      and tgname = 'topic_drafts_check' and not tgisinternal
  ) as has_006_fixes;
```

Object existence is evidence that a migration's objects exist, not proof that every statement in that migration completed. If the state is unclear, stop and inspect before applying SQL. After migrations 001-006, run `supabase/tests/verify.sql`. It stops if required objects are missing and returns individual security checks; every returned `ok` value should be `true`.

## Local development

Copy `.env.example` to `.env.local` and set:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Use only the Supabase publishable/anon key in frontend configuration. Never put a service-role key or database password in `.env.local`, GitHub Pages, or any frontend file.

```bash
npm ci
npm test
npm run dev
npm run build
```

Enable anonymous sign-ins in Supabase if guest accounts are part of the intended experience.

## GitHub Pages deployment

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as GitHub repository Actions secrets. The deployment workflow is configured for the `development/v1.1-beta` branch and `/learningathome/` base path; adjust the workflow and `VITE_BASE` only if the repository or deployment path changes. Enable GitHub Pages for the repository's Actions-based deployment.

## Administrator setup

1. Register a normal account (not an anonymous guest account).
2. In Supabase SQL Editor, assign the administrator role to that account using its exact email:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'
from auth.users
where email = 'you@example.com'
on conflict do nothing;
```

3. Confirm exactly one account was selected before relying on the assignment. Do not expose or grant access to `user_roles` from the public client.
4. Sign in with that account and open `#/admin`.

The role table is intentionally not writable by ordinary authenticated clients. The SQL Editor/database owner is the trusted path for the initial administrator assignment. Admin page visibility is not the security boundary; database RLS and the guarded admin RPC functions enforce access.

## CMS workflow

Create a topic with a unique lowercase hyphenated slug. Fill in its subject, category, unit, grade associations, objectives, lesson, and questions. Save a draft first. Publishing validates the lesson, objectives, grades, question bank, answers, explanations, and prerequisites. Current publishing policy requires at least 8 practice and 8 assessment questions with valid answer keys.

Unpublish and archive hide a topic from normal student discovery without deleting its historical student records. On an archived topic, the Unpublish action clears its archived state and leaves it unpublished. Discard draft removes only the saved draft.

**Existing-curriculum limitation:** the five seeded topics do not all meet the 8+8 publishing threshold. They can be opened and drafted, but publishing edits to those topics requires bringing their question banks up to the current threshold. Do not remove published questions because assessment/practice history may depend on them.

## JSON import and export

Open a topic and expand **Export or import**. Exports include correct answers and explanations; treat exported JSON as private curriculum-authoring data. Import changes only the editor. Save and publish are separate operations. Missing question IDs are generated as UUIDs; supplied IDs must be valid UUIDs and unique within the topic. Choice answers must exactly match one of the non-empty choices; numeric answers must be valid numbers (multiple accepted values may be pipe-separated).

Example shape:

```json
{
  "name": "Halves",
  "description": "Find half of a quantity.",
  "difficulty": "Introductory",
  "subject": "Mathematics",
  "category": "Number Sense",
  "unit": "Fractions",
  "grades": [2],
  "objectives": ["Identify one half", "Divide a quantity into two equal groups", "Solve simple half problems"],
  "prerequisites": [],
  "lesson": "A lesson of at least 200 characters goes here...",
  "questions": [
    {
      "pool": "practice",
      "kind": "number",
      "difficulty": 1,
      "prompt": "What is half of 8?",
      "options": [],
      "answer": "4",
      "explanation": "8 divided by 2 equals 4."
    }
  ]
}
```

## Verification status

`npm test` covers client-side import validation. `supabase/tests/verify.sql` is a read-only structural and privilege check that must be run against a database after migrations 001-006. It does not replace end-to-end testing of administrator and student accounts. Do not treat a successful frontend build as proof that Supabase RLS or RPC behavior is correct.
