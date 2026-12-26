# Learn at Home changelog

## 1.2.0-alpha.4.2.1

### Fixed
- Malformed non-string and invalid-format question IDs now produce validation errors instead of throwing during JSON import.
- Missing question IDs are generated and checked against the UUID format required by PostgreSQL.
- Duplicate UUIDs are detected case-insensitively.
- Choice answers must match a non-empty choice; numeric answers are checked before saving a draft.
- Question prompts, explanations, and imported topic text are trimmed consistently.
- Expanded automated coverage for malformed IDs, malformed question objects, invalid choice answers, and numeric answers.
- Replaced the permissive SQL verification query with explicit required-object checks and individual RLS, privilege, policy, trigger, SECURITY DEFINER, and fixed-search-path checks.

### Database
- No new migration. Existing migration sequence 001-006 is unchanged.
- The publish function's existing 8-practice/8-assessment requirement remains in force. Existing seeded topics below that threshold cannot publish edits until their question banks are expanded.

### Verification
- `npm test`: 7 tests passed in the isolated project directory.
- SQL verification script reviewed but not executed against Supabase; database access was not available.
- Production build remains unverified until dependencies can be installed and `npm run build` completes.
