-- Favorites for family album highlights

alter table memory_entries
  add column if not exists is_favorite boolean not null default false;

create index if not exists memory_entries_favorites_idx
  on memory_entries (household_id, is_favorite desc, memory_date desc)
  where is_favorite = true;

create or replace function get_random_memory(h_id uuid)
returns setof memory_entries
language sql
stable
security invoker
as $$
  select *
  from memory_entries
  where household_id = h_id
  order by random()
  limit 1;
$$;
