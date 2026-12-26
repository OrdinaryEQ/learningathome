-- Additive and safe to rerun. Run after 001, 002 and seed.sql.
begin;

create table if not exists public.grades (
  level smallint primary key check (level between 0 and 12), -- 0 = Kindergarten
  name text not null,
  band text not null check (band in ('Elementary','Middle School','High School'))
);
insert into public.grades
select g, case when g = 0 then 'Kindergarten' else 'Grade ' || g end,
  case when g <= 5 then 'Elementary' when g <= 8 then 'Middle School' else 'High School' end
from generate_series(0, 12) g
on conflict (level) do nothing;

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  slug text not null,
  description text not null default '',
  position int not null default 0,
  published boolean not null default true,
  unique (category_id, slug),
  unique (id, category_id)
);

alter table public.topics
  add column if not exists unit_id uuid,
  add column if not exists position int not null default 0,
  add column if not exists objectives text[] not null default '{}';

-- A topic's unit must belong to the topic's category.
alter table public.topics drop constraint if exists topics_unit_in_category;
alter table public.topics add constraint topics_unit_in_category
  foreign key (unit_id, category_id) references public.units(id, category_id);
create index if not exists topics_unit_position on public.topics(unit_id, position);

create table if not exists public.topic_grades (
  topic_id uuid not null references public.topics(id) on delete cascade,
  grade smallint not null references public.grades(level),
  primary key (topic_id, grade)
);
create index if not exists topic_grades_grade on public.topic_grades(grade);

create table if not exists public.topic_prerequisites (
  topic_id uuid not null references public.topics(id) on delete cascade,
  prerequisite_id uuid not null references public.topics(id) on delete cascade,
  primary key (topic_id, prerequisite_id),
  check (topic_id <> prerequisite_id)
);
create index if not exists topic_prerequisites_reverse on public.topic_prerequisites(prerequisite_id);

create or replace function public.reject_prerequisite_cycle()
returns trigger language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if exists (
    with recursive chain(id) as (
      select new.prerequisite_id
      union
      select p.prerequisite_id from public.topic_prerequisites p join chain c on p.topic_id = c.id
    ) select 1 from chain where id = new.topic_id
  ) then raise exception 'Prerequisite cycle'; end if;
  return new;
end $$;
drop trigger if exists topic_prerequisites_no_cycle on public.topic_prerequisites;
create trigger topic_prerequisites_no_cycle before insert or update on public.topic_prerequisites
  for each row execute function public.reject_prerequisite_cycle();

alter table public.grades enable row level security;
alter table public.units enable row level security;
alter table public.topic_grades enable row level security;
alter table public.topic_prerequisites enable row level security;
revoke all on public.grades, public.units, public.topic_grades, public.topic_prerequisites from public, anon, authenticated;
grant select on public.grades, public.units, public.topic_grades, public.topic_prerequisites to anon, authenticated;

drop policy if exists grades_read on public.grades;
create policy grades_read on public.grades for select to anon, authenticated using (true);
drop policy if exists units_read on public.units;
create policy units_read on public.units for select to anon, authenticated using (published);
drop policy if exists topic_grades_read on public.topic_grades;
create policy topic_grades_read on public.topic_grades for select to anon, authenticated
  using (exists (select 1 from public.topics t where t.id = topic_id and t.published));
drop policy if exists topic_prerequisites_read on public.topic_prerequisites;
create policy topic_prerequisites_read on public.topic_prerequisites for select to anon, authenticated
  using (exists (select 1 from public.topics t where t.id = topic_id and t.published)
    and exists (select 1 from public.topics t where t.id = prerequisite_id and t.published));

-- Connect the seeded topic without changing its ID.
insert into public.units(category_id, name, slug, position)
select category_id, 'Linear Equations', 'linear-equations', 1 from public.topics where slug = 'linear-equations'
on conflict (category_id, slug) do nothing;

update public.topics t set unit_id = u.id, position = 1,
  objectives = array['Solve linear equations in one variable','Check a solution by substitution']
from public.units u
where t.slug = 'linear-equations' and t.unit_id is null
  and u.category_id = t.category_id and u.slug = 'linear-equations';

insert into public.topic_grades
select id, g from public.topics cross join (values (8), (9)) v(g) where slug = 'linear-equations'
on conflict do nothing;

commit;
