create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 50)
);
create table public.bookmarks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);
create table public.practice_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  attempted int not null default 0 check (attempted >= 0),
  correct int not null default 0 check (correct >= 0 and correct <= attempted),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create table public.practice_answers (
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  is_correct boolean not null,
  primary key (session_id, question_id)
);
alter table public.profiles enable row level security;
alter table public.bookmarks enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.practice_answers enable row level security;
revoke all on public.profiles, public.bookmarks, public.practice_sessions, public.practice_answers from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
grant select on public.practice_sessions to authenticated;
create policy profiles_own on public.profiles to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy bookmarks_own on public.bookmarks to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy practice_own_read on public.practice_sessions for select to authenticated using (user_id = auth.uid());

-- Grades through check_practice and records the first answer per question. Never touches mastery.
create function public.check_practice_logged(p_session uuid, p_question uuid, p_answer text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  result jsonb := public.check_practice(p_question, p_answer);
  t uuid;
begin
  select topic_id into t from public.questions where id = p_question;
  insert into public.practice_sessions(id, user_id, topic_id) values (p_session, auth.uid(), t) on conflict (id) do nothing;
  perform 1 from public.practice_sessions where id = p_session and user_id = auth.uid() and topic_id = t for update;
  if not found then raise exception 'Invalid practice session'; end if;
  insert into public.practice_answers values (p_session, p_question, (result->>'correct')::boolean) on conflict do nothing;
  if found then
    update public.practice_sessions set
      attempted = attempted + 1,
      correct = correct + (result->>'correct')::boolean::int,
      updated_at = now(),
      completed_at = case when attempted + 1 >= (select count(*) from public.questions where topic_id = t and pool = 'practice') then now() end
    where id = p_session;
  end if;
  return result;
end $$;
revoke all on function public.check_practice_logged(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.check_practice_logged(uuid, uuid, text) to authenticated;
