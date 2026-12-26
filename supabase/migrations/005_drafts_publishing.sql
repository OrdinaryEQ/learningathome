-- Additive, safe to rerun. Run after 004.
begin;
create table if not exists public.topic_drafts (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.topic_drafts enable row level security;
revoke all on public.topic_drafts from public, anon, authenticated;
grant select, insert, update, delete on public.topic_drafts to authenticated;
drop policy if exists drafts_admin on public.topic_drafts;
create policy drafts_admin on public.topic_drafts to authenticated using (public.is_admin()) with check (public.is_admin());

-- Live content now changes only through the functions below.
revoke update (name, description, difficulty, lesson, objectives, published, archived_at) on public.topics from authenticated;

create or replace function public.admin_load_topic(p_slug text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  return (select jsonb_build_object('name', t.name, 'description', t.description, 'difficulty', t.difficulty, 'lesson', t.lesson,
    'subject', s.name, 'category', c.name, 'unit', coalesce(u.name, ''),
    'objectives', to_jsonb(t.objectives),
    'grades', coalesce((select jsonb_agg(grade order by grade) from public.topic_grades where topic_id = t.id), '[]'),
    'prerequisites', coalesce((select jsonb_agg(p.slug) from public.topic_prerequisites x join public.topics p on p.id = x.prerequisite_id where x.topic_id = t.id), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'pool', q.pool, 'kind', q.kind, 'difficulty', q.difficulty, 'prompt', q.prompt,
        'options', to_jsonb(coalesce(q.options, '{}')), 'answer', array_to_string(k.accepted, '|'), 'explanation', k.explanation) order by q.pool desc, q.difficulty)
      from public.questions q left join public.answer_keys k on k.question_id = q.id where q.topic_id = t.id), '[]'))
    from public.topics t join public.categories c on c.id = t.category_id join public.subjects s on s.id = c.subject_id
    left join public.units u on u.id = t.unit_id where t.slug = p_slug);
end $$;

create or replace function public.admin_publish(p_slug text) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  d jsonb; q jsonb; errs text[] := '{}'; s uuid; c uuid; u uuid; t uuid; qid uuid; opts text[]; uslug text;
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  select data into d from public.topic_drafts where slug = p_slug for update;
  if d is null then raise exception 'Save a draft first'; end if;
  select id into t from public.topics where slug = p_slug;
  select id into s from public.subjects where name = d->>'subject';
  if s is null then errs := errs || 'choose an existing subject'::text; end if;
  if exists (select 1 from unnest(array['name','description','difficulty','category','unit']) f where trim(coalesce(d->>f, '')) = '')
    then errs := errs || 'title, description, difficulty, category and unit are required'::text; end if;
  if length(trim(coalesce(d->>'lesson', ''))) < 200 then errs := errs || 'lesson needs at least 200 characters'::text; end if;
  if jsonb_array_length(coalesce(d->'grades', '[]')) = 0 then errs := errs || 'pick at least one grade'::text; end if;
  if jsonb_array_length(coalesce(d->'objectives', '[]')) not between 3 and 5 then errs := errs || 'give 3 to 5 objectives'::text; end if;
  if (select count(*) from jsonb_array_elements(d->'questions') x where x->>'pool' = 'practice') < 8
    or (select count(*) from jsonb_array_elements(d->'questions') x where x->>'pool' = 'assessment') < 8
    then errs := errs || 'need 8 practice and 8 assessment questions'::text; end if;
  if exists (select 1 from jsonb_array_elements(d->'questions') x where trim(coalesce(x->>'prompt', '')) = ''
      or trim(coalesce(x->>'answer', '')) = '' or trim(coalesce(x->>'explanation', '')) = ''
      or (x->>'kind' = 'choice' and (jsonb_array_length(x->'options') < 2 or not (x->'options') ? (x->>'answer')))
      or (x->>'kind' = 'number' and x->>'answer' !~ '^-?(\d+(\.\d+)?|\.\d+)(\|-?(\d+(\.\d+)?|\.\d+))*$'))
    then errs := errs || 'every question needs a prompt, a valid answer (matching a choice, or a number) and an explanation'::text; end if;
  if exists (select 1 from public.questions old where old.topic_id = t
      and not exists (select 1 from jsonb_array_elements(d->'questions') x where x->>'id' = old.id::text))
    then errs := errs || 'published questions cannot be removed (student history)'::text; end if;
  if exists (select 1 from jsonb_array_elements(d->'questions') x join public.questions old on old.id::text = x->>'id' where old.topic_id is distinct from t)
    then errs := errs || 'a question id belongs to another topic (change or remove the "id" in imported JSON)'::text; end if;
  if exists (select 1 from jsonb_array_elements_text(coalesce(d->'prerequisites', '[]')) p
      where not exists (select 1 from public.topics where slug = p and published and slug <> p_slug))
    then errs := errs || 'prerequisites must be other published topics'::text; end if;
  if cardinality(errs) > 0 then raise exception 'Cannot publish: %', array_to_string(errs, '; '); end if;

  select id into c from public.categories where subject_id = s and name = trim(d->>'category') limit 1;
  if c is null then insert into public.categories(subject_id, name) values (s, trim(d->>'category')) returning id into c; end if;
  uslug := lower(regexp_replace(trim(d->>'unit'), '\s+', '-', 'g'));
  insert into public.units(category_id, name, slug) values (c, trim(d->>'unit'), uslug) on conflict (category_id, slug) do nothing;
  select id into u from public.units where category_id = c and slug = uslug;

  if t is null then
    insert into public.topics(category_id, unit_id, name, slug, description, difficulty, lesson, published)
    values (c, u, d->>'name', p_slug, d->>'description', d->>'difficulty', d->>'lesson', false) returning id into t;
  end if;
  for q in select * from jsonb_array_elements(d->'questions') loop
    qid := (q->>'id')::uuid;
    opts := case when q->>'kind' = 'choice' then array(select jsonb_array_elements_text(q->'options')) end;
    insert into public.questions(id, topic_id, pool, kind, difficulty, prompt, options)
    values (qid, t, q->>'pool', q->>'kind', (q->>'difficulty')::int, q->>'prompt', opts)
    on conflict (id) do update set pool = excluded.pool, kind = excluded.kind, difficulty = excluded.difficulty, prompt = excluded.prompt, options = excluded.options;
    insert into public.answer_keys values (qid, string_to_array(q->>'answer', '|'), q->>'explanation')
    on conflict (question_id) do update set accepted = excluded.accepted, explanation = excluded.explanation;
  end loop;
  delete from public.topic_grades where topic_id = t;
  insert into public.topic_grades select t, g::smallint from jsonb_array_elements_text(d->'grades') g on conflict do nothing;
  delete from public.topic_prerequisites where topic_id = t;
  insert into public.topic_prerequisites select t, id from public.topics
    where slug in (select jsonb_array_elements_text(coalesce(d->'prerequisites', '[]')));
  update public.topics set category_id = c, unit_id = u, name = d->>'name', description = d->>'description', difficulty = d->>'difficulty',
    lesson = d->>'lesson', objectives = array(select jsonb_array_elements_text(d->'objectives')), published = true, archived_at = null where id = t;
  delete from public.topic_drafts where slug = p_slug;
end $$;

create or replace function public.admin_hide_topic(p_slug text, p_archive boolean) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  update public.topics set published = false, archived_at = case when p_archive then now() end where slug = p_slug;
end $$;

revoke all on function public.admin_load_topic(text), public.admin_publish(text), public.admin_hide_topic(text, boolean) from public, anon;
grant execute on function public.admin_load_topic(text), public.admin_publish(text), public.admin_hide_topic(text, boolean) to authenticated;
commit;
