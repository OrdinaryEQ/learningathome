-- Read-only structural and privilege checks. Run after migrations 001-006.
-- The first block deliberately stops with a clear error if a required object is missing.
do $$
declare
  required_tables text[] := array['answer_keys','user_roles','topic_drafts','audit_log','topics','questions','topic_grades','topic_prerequisites'];
  item text;
begin
  foreach item in array required_tables loop
    if to_regclass('public.' || item) is null then
      raise exception 'Verification cannot continue: required table public.% is missing. Check migration order.', item;
    end if;
  end loop;
  if to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.admin_publish(text)') is null
     or to_regprocedure('public.admin_hide_topic(text,boolean)') is null
     or to_regprocedure('public.admin_load_topic(text)') is null
     or to_regprocedure('public.check_topic_draft()') is null then
    raise exception 'Verification cannot continue: one or more required admin functions are missing. Check migrations 004-006.';
  end if;
end $$;

with checks(label, ok) as (
  select 'RLS enabled: answer_keys', coalesce((select relrowsecurity from pg_class where oid = 'public.answer_keys'::regclass), false)
  union all select 'RLS enabled: user_roles', coalesce((select relrowsecurity from pg_class where oid = 'public.user_roles'::regclass), false)
  union all select 'RLS enabled: topic_drafts', coalesce((select relrowsecurity from pg_class where oid = 'public.topic_drafts'::regclass), false)
  union all select 'RLS enabled: audit_log', coalesce((select relrowsecurity from pg_class where oid = 'public.audit_log'::regclass), false)
  union all select 'RLS enabled: topics', coalesce((select relrowsecurity from pg_class where oid = 'public.topics'::regclass), false)
  union all select 'RLS enabled: questions', coalesce((select relrowsecurity from pg_class where oid = 'public.questions'::regclass), false)
  union all select 'Authenticated cannot SELECT answer_keys', not has_table_privilege('authenticated','public.answer_keys','SELECT')
  union all select 'Anonymous cannot SELECT answer_keys', not has_table_privilege('anon','public.answer_keys','SELECT')
  union all select 'Authenticated cannot INSERT user_roles', not has_table_privilege('authenticated','public.user_roles','INSERT')
  union all select 'Authenticated cannot UPDATE topics.lesson directly', not has_column_privilege('authenticated','public.topics','lesson','UPDATE')
  union all select 'Anonymous cannot execute admin_publish', not has_function_privilege('anon','public.admin_publish(text)','EXECUTE')
  union all select 'Anonymous cannot execute admin_hide_topic', not has_function_privilege('anon','public.admin_hide_topic(text,boolean)','EXECUTE')
  union all select 'Draft policy is admin-guarded', exists (
    select 1 from pg_policies where schemaname='public' and tablename='topic_drafts'
      and policyname='drafts_admin' and coalesce(qual,'') ilike '%is_admin%'
      and coalesce(with_check,'') ilike '%is_admin%'
  )
  union all select 'Admin topic read policy exists', exists (
    select 1 from pg_policies where schemaname='public' and tablename='topics'
      and policyname='topics_admin_read' and coalesce(qual,'') ilike '%is_admin%'
  )
  union all select 'Admin audit read policy exists', exists (
    select 1 from pg_policies where schemaname='public' and tablename='audit_log'
      and policyname='audit_admin_read' and coalesce(qual,'') ilike '%is_admin%'
  )
  union all select 'Draft validation trigger exists', exists (
    select 1 from pg_trigger where tgrelid='public.topic_drafts'::regclass
      and tgname='topic_drafts_check' and not tgisinternal
  )
  union all select 'Admin RPCs are SECURITY DEFINER with a fixed search_path', (
    select count(*) = 4 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='public' and p.proname in ('is_admin','admin_load_topic','admin_publish','admin_hide_topic')
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') ilike '%search_path=pg_catalog, public, pg_temp%'
  )
)
select label as check, ok from checks order by label;
