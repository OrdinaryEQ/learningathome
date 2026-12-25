-- Learn at Home Education: initial schema and secure RPCs.
-- Run this migration once in a new Supabase project before running seed.sql.

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  name text not null
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  slug text unique not null,
  description text not null,
  difficulty text not null,
  lesson text not null,
  video_url text,
  published boolean not null default true
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  pool text not null check (pool in ('practice', 'assessment')),
  kind text not null check (kind in ('choice', 'number', 'text')),
  difficulty int not null check (difficulty between 1 and 3),
  prompt text not null,
  options text[],
  hint text,
  check (kind <> 'choice' or coalesce(cardinality(options), 0) >= 2)
);
create index questions_topic_pool_idx on public.questions(topic_id, pool);

-- Answer keys intentionally have no client-facing SELECT policy or table grant.
create table public.answer_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  accepted text[] not null check (cardinality(accepted) > 0),
  explanation text not null
);

create table public.scoring (
  difficulty int primary key check (difficulty between 1 and 3),
  gain int not null check (gain > 0),
  loss int not null check (loss > 0)
);
insert into public.scoring(difficulty, gain, loss)
values (1, 3, 2), (2, 5, 3), (3, 8, 5);

create table public.user_topic_mastery (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  mastery_score int not null default 0 check (mastery_score between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

create table public.assessment_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  starting_mastery int not null check (starting_mastery between 0 and 100),
  ending_mastery int not null check (ending_mastery between 0 and 100),
  level int not null check (level between 1 and 3),
  level_since int not null default 0 check (level_since >= 0),
  current_question uuid references public.questions(id) on delete set null,
  questions_answered int not null default 0 check (questions_answered >= 0),
  correct_answers int not null default 0 check (correct_answers >= 0 and correct_answers <= questions_answered),
  status text not null default 'active' check (status in ('active', 'stopped', 'completed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create unique index assessment_sessions_one_active_idx
  on public.assessment_sessions(user_id, topic_id) where status = 'active';

create table public.question_attempts (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.assessment_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  submitted_answer text,
  is_correct boolean not null,
  difficulty int not null check (difficulty between 1 and 3),
  mastery_change int not null,
  created_at timestamptz not null default now()
);
create index question_attempts_session_idx on public.question_attempts(session_id, id desc);

-- RLS is enabled everywhere. User-owned tables are readable only by their owner.
alter table public.subjects enable row level security;
alter table public.categories enable row level security;
alter table public.topics enable row level security;
alter table public.questions enable row level security;
alter table public.answer_keys enable row level security;
alter table public.scoring enable row level security;
alter table public.user_topic_mastery enable row level security;
alter table public.assessment_sessions enable row level security;
alter table public.question_attempts enable row level security;

create policy subjects_public_read on public.subjects for select to anon, authenticated using (true);
create policy categories_public_read on public.categories for select to anon, authenticated using (true);
create policy topics_published_read on public.topics for select to anon, authenticated using (published);
create policy questions_published_read on public.questions for select to anon, authenticated
  using (exists (select 1 from public.topics t where t.id = topic_id and t.published));
create policy mastery_owner_read on public.user_topic_mastery for select to authenticated using (user_id = auth.uid());
create policy sessions_owner_read on public.assessment_sessions for select to authenticated using (user_id = auth.uid());
create policy attempts_owner_read on public.question_attempts for select to authenticated using (user_id = auth.uid());

-- Explicit grants make the intended PostgREST access clear. RLS remains the row-level boundary.
grant usage on schema public to anon, authenticated;
grant select on public.subjects, public.categories, public.topics, public.questions to anon, authenticated;
grant select on public.user_topic_mastery, public.assessment_sessions, public.question_attempts to authenticated;
revoke all on public.answer_keys, public.scoring from anon, authenticated;
revoke insert, update, delete on all tables in schema public from anon, authenticated;

create or replace function public.is_right(k text, accepted text[], submitted text)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog, public, pg_temp
as $$
declare
  normalized text := lower(regexp_replace(trim(coalesce(submitted, '')), E'\\s+', ' ', 'g'));
begin
  if k = 'number' then
    if normalized !~ '^-?(\d+(\.\d+)?|\.\d+)$' then
      return false;
    end if;
    return exists (
      select 1 from unnest(accepted) as candidate(value)
      where candidate.value ~ '^-?(\d+(\.\d+)?|\.\d+)$'
        and candidate.value::numeric = normalized::numeric
    );
  end if;
  return exists (
    select 1 from unnest(accepted) as candidate(value)
    where lower(regexp_replace(trim(candidate.value), E'\\s+', ' ', 'g')) = normalized
  );
end;
$$;

create or replace function public.session_state(p_session uuid)
returns jsonb
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select jsonb_build_object('session', to_jsonb(a), 'question', to_jsonb(q))
  from public.assessment_sessions a
  left join public.questions q on q.id = a.current_question
  where a.id = $1 and a.user_id = auth.uid();
$$;

create or replace function public.pick_question(p_session uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  update public.assessment_sessions a
  set current_question = (
    select q.id
    from public.questions q
    left join (
      select question_id, count(*) as attempt_count, max(id) as last_attempt_id
      from public.question_attempts
      where question_attempts.session_id = $1
      group by question_id
    ) used on used.question_id = q.id
    where q.topic_id = a.topic_id and q.pool = 'assessment'
    order by coalesce(used.attempt_count, 0), abs(q.difficulty - a.level), used.last_attempt_id nulls first, random()
    limit 1
  )
  where a.id = $1 and a.status = 'active';
$$;

create or replace function public.start_assessment(p_topic uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  current_mastery int;
  active_session_id uuid;
begin
  if current_user_id is null then raise exception 'Sign in required'; end if;
  if not exists (select 1 from public.topics where id = p_topic and published)
     or not exists (select 1 from public.questions where topic_id = p_topic and pool = 'assessment') then
    raise exception 'No assessment is available for this topic';
  end if;

  insert into public.user_topic_mastery(user_id, topic_id)
  values (current_user_id, p_topic) on conflict (user_id, topic_id) do nothing;

  select mastery_score into current_mastery
  from public.user_topic_mastery
  where user_id = current_user_id and topic_id = p_topic;

  if current_mastery >= 100 then
    raise exception 'Topic already mastered. Reset mastery to try again.';
  end if;

  insert into public.assessment_sessions(user_id, topic_id, starting_mastery, ending_mastery, level)
  values (current_user_id, p_topic, current_mastery, current_mastery,
    case when current_mastery < 40 then 1 when current_mastery < 75 then 2 else 3 end)
  on conflict do nothing;

  select id into active_session_id
  from public.assessment_sessions
  where user_id = current_user_id and topic_id = p_topic and status = 'active';

  if active_session_id is null then raise exception 'Could not create or resume the assessment session'; end if;
  if (select current_question from public.assessment_sessions where id = active_session_id) is null then
    perform public.pick_question(active_session_id);
  end if;
  return public.session_state(active_session_id);
end;
$$;

create or replace function public.submit_answer(p_session uuid, p_question uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  assessment public.assessment_sessions;
  question_row public.questions;
  answer_row public.answer_keys;
  is_correct_answer boolean;
  mastery_delta int;
  previous_mastery int;
  new_mastery int;
  recent_count int;
  recent_correct int;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_answer is null or length(p_answer) > 500 then raise exception 'Answer must be 1 to 500 characters'; end if;

  select * into assessment
  from public.assessment_sessions
  where id = p_session and user_id = auth.uid()
  for update;
  if not found or assessment.status <> 'active' then raise exception 'Assessment is not active'; end if;
  if assessment.current_question is distinct from p_question then
    raise exception 'Question already answered or no longer current. Reload the assessment.';
  end if;

  select * into question_row
  from public.questions
  where id = p_question and topic_id = assessment.topic_id and pool = 'assessment';
  if not found then raise exception 'Assessment question is unavailable'; end if;

  select * into answer_row from public.answer_keys where question_id = p_question;
  if not found then raise exception 'Answer key is missing for this question'; end if;

  is_correct_answer := public.is_right(question_row.kind, answer_row.accepted, p_answer);
  select case when is_correct_answer then gain else -loss end into mastery_delta
  from public.scoring where difficulty = question_row.difficulty;
  if mastery_delta is null then raise exception 'Scoring configuration is missing'; end if;

  select mastery_score into previous_mastery
  from public.user_topic_mastery
  where user_id = assessment.user_id and topic_id = assessment.topic_id
  for update;
  if previous_mastery is null then raise exception 'Topic mastery record is missing'; end if;

  new_mastery := least(100, greatest(0, previous_mastery + mastery_delta));
  update public.user_topic_mastery
  set mastery_score = new_mastery, updated_at = now()
  where user_id = assessment.user_id and topic_id = assessment.topic_id;

  insert into public.question_attempts(session_id, user_id, question_id, submitted_answer, is_correct, difficulty, mastery_change)
  values (assessment.id, assessment.user_id, question_row.id, p_answer, is_correct_answer, question_row.difficulty, new_mastery - previous_mastery);

  assessment.questions_answered := assessment.questions_answered + 1;
  select count(*), count(*) filter (where is_correct)
  into recent_count, recent_correct
  from (
    select is_correct
    from public.question_attempts
    where session_id = assessment.id
    order by id desc
    limit least(4, assessment.questions_answered - assessment.level_since)
  ) recent_answers;

  if recent_count >= 3 and recent_correct = recent_count and assessment.level < 3 then
    assessment.level := assessment.level + 1;
    assessment.level_since := assessment.questions_answered;
  elsif recent_count >= 3 and recent_correct <= 1 and assessment.level > 1 then
    assessment.level := assessment.level - 1;
    assessment.level_since := assessment.questions_answered;
  end if;

  update public.assessment_sessions
  set questions_answered = assessment.questions_answered,
      correct_answers = correct_answers + case when is_correct_answer then 1 else 0 end,
      ending_mastery = new_mastery,
      level = assessment.level,
      level_since = assessment.level_since,
      current_question = null,
      status = case when new_mastery = 100 then 'completed' else 'active' end,
      completed_at = case when new_mastery = 100 then now() else null end
  where id = assessment.id;

  perform public.pick_question(assessment.id);
  return public.session_state(assessment.id) || jsonb_build_object(
    'result', jsonb_build_object(
      'correct', is_correct_answer,
      'answer', answer_row.accepted[1],
      'explanation', answer_row.explanation,
      'mastery', new_mastery
    )
  );
end;
$$;

create or replace function public.stop_assessment(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.assessment_sessions
  set status = 'stopped', completed_at = now(), current_question = null
  where id = p_session and user_id = auth.uid() and status = 'active';
  if not found then raise exception 'No active assessment session found'; end if;
  return public.session_state(p_session);
end;
$$;

create or replace function public.reset_mastery(p_topic uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.assessment_sessions
  set status = 'stopped', completed_at = now(), current_question = null
  where topic_id = p_topic and user_id = auth.uid() and status = 'active';
  update public.user_topic_mastery
  set mastery_score = 0, updated_at = now()
  where topic_id = p_topic and user_id = auth.uid();
end;
$$;

create or replace function public.check_practice(p_question uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  question_row public.questions;
  answer_row public.answer_keys;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_answer is null or length(p_answer) > 500 then raise exception 'Answer must be 1 to 500 characters'; end if;

  select * into question_row
  from public.questions
  where id = p_question and pool = 'practice';
  if not found then raise exception 'Practice question is unavailable'; end if;
  if not exists (select 1 from public.topics where id = question_row.topic_id and published) then
    raise exception 'Practice topic is unavailable';
  end if;

  select * into answer_row from public.answer_keys where question_id = p_question;
  if not found then raise exception 'Answer key is missing for this question'; end if;

  return jsonb_build_object(
    'correct', public.is_right(question_row.kind, answer_row.accepted, p_answer),
    'answer', answer_row.accepted[1],
    'explanation', answer_row.explanation
  );
end;
$$;

-- Only the public RPC entry points are callable by authenticated users.
revoke all on function public.is_right(text, text[], text) from public, anon, authenticated;
revoke all on function public.session_state(uuid) from public, anon, authenticated;
revoke all on function public.pick_question(uuid) from public, anon, authenticated;
revoke all on function public.start_assessment(uuid) from public, anon, authenticated;
revoke all on function public.submit_answer(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.stop_assessment(uuid) from public, anon, authenticated;
revoke all on function public.reset_mastery(uuid) from public, anon, authenticated;
revoke all on function public.check_practice(uuid, text) from public, anon, authenticated;

grant execute on function public.start_assessment(uuid) to authenticated;
grant execute on function public.submit_answer(uuid, uuid, text) to authenticated;
grant execute on function public.stop_assessment(uuid) to authenticated;
grant execute on function public.reset_mastery(uuid) to authenticated;
grant execute on function public.check_practice(uuid, text) to authenticated;
