-- Additive, safe to rerun. Run after 001-003.
begin;
create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin')),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;
revoke all on public.user_roles from public, anon, authenticated; -- only the SQL Editor writes here

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false
    and exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.topics add column if not exists archived_at timestamptz;
alter table public.topics drop constraint if exists topics_archived_unpublished;
alter table public.topics add constraint topics_archived_unpublished check (archived_at is null or not published);

drop policy if exists topics_admin_read on public.topics;
create policy topics_admin_read on public.topics for select to authenticated using (public.is_admin());
drop policy if exists topics_admin_update on public.topics;
create policy topics_admin_update on public.topics for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant update (name, description, difficulty, lesson, objectives, published, archived_at) on public.topics to authenticated;

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid, topic_id uuid not null, action text not null,
  at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from public, anon, authenticated;
grant select on public.audit_log to authenticated;
drop policy if exists audit_admin_read on public.audit_log;
create policy audit_admin_read on public.audit_log for select to authenticated using (public.is_admin());

create or replace function public.guard_and_audit_topic() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.published and not old.published and exists (
    select 1 from (values ('practice'), ('assessment')) p(pool)
    where (select count(*) from public.questions q join public.answer_keys k on k.question_id = q.id
      where q.topic_id = new.id and q.pool = p.pool) < 8
  ) then raise exception 'Publishing needs at least 8 practice and 8 assessment questions with answer keys'; end if;
  insert into public.audit_log(actor, topic_id, action) values (auth.uid(), new.id,
    case when new.archived_at is not null and old.archived_at is null then 'archived'
         when new.published and not old.published then 'published'
         when old.published and not new.published then 'unpublished'
         else 'edited' end);
  return new;
end $$;
drop trigger if exists topics_guard_audit on public.topics;
create trigger topics_guard_audit before update on public.topics
  for each row execute function public.guard_and_audit_topic();
commit;
