-- Additive, safe to rerun. Run after 005. Changes no existing rows.
begin;
-- Duplicate or missing question ids would merge or break questions at publish.
create or replace function public.check_topic_draft() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if jsonb_typeof(new.data->'questions') is distinct from 'array' then raise exception 'Draft needs a questions list'; end if;
  if exists (select 1 from jsonb_array_elements(new.data->'questions') q
      where coalesce(q->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    then raise exception 'Every question needs a valid id'; end if;
  if (select count(*) <> count(distinct lower(q->>'id')) from jsonb_array_elements(new.data->'questions') q)
    then raise exception 'Duplicate question ids'; end if;
  return new;
end $$;
drop trigger if exists topic_drafts_check on public.topic_drafts;
create trigger topic_drafts_check before insert or update on public.topic_drafts
  for each row execute function public.check_topic_draft();

-- Previously reported success for a topic that did not exist.
create or replace function public.admin_hide_topic(p_slug text, p_archive boolean) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  update public.topics set published = false, archived_at = case when p_archive then now() end where slug = p_slug;
  if not found then raise exception 'This topic has never been published'; end if;
end $$;
revoke all on function public.admin_hide_topic(text, boolean) from public, anon;
grant execute on function public.admin_hide_topic(text, boolean) to authenticated;
commit;
