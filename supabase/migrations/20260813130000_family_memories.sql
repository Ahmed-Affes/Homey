-- Family memories: photos, videos, voice memos with household-scoped private storage

create table if not exists memory_entries (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid not null references households(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video', 'audio')),
  storage_path text not null,
  title text,
  caption text,
  memory_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists memory_entries_household_date_idx
  on memory_entries (household_id, memory_date desc);

create index if not exists memory_entries_household_created_idx
  on memory_entries (household_id, created_at desc);

create index if not exists memory_entries_on_this_day_idx
  on memory_entries (household_id, memory_date);

alter table memory_entries enable row level security;

drop policy if exists "Household members view memories" on memory_entries;
create policy "Household members view memories"
  on memory_entries for select
  using (is_household_member(household_id));

drop policy if exists "Household members create memories" on memory_entries;
create policy "Household members create memories"
  on memory_entries for insert
  with check (
    is_household_member(household_id)
    and created_by = auth.uid()
  );

drop policy if exists "Creators and parents update memories" on memory_entries;
create policy "Creators and parents update memories"
  on memory_entries for update
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = memory_entries.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Creators and parents delete memories" on memory_entries;
create policy "Creators and parents delete memories"
  on memory_entries for delete
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = memory_entries.household_id
        and p.role in ('owner', 'admin')
    )
  );

-- Private bucket — access via signed URLs + household RLS
insert into storage.buckets (id, name, public)
values ('family-memories', 'family-memories', false)
on conflict (id) do update set public = false;

drop policy if exists "Household members upload family memories" on storage.objects;
create policy "Household members upload family memories"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family-memories'
    and exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id::text = (storage.foldername(name))[1]
    )
  );

drop policy if exists "Household members view family memories" on storage.objects;
create policy "Household members view family memories"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'family-memories'
    and exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id::text = (storage.foldername(name))[1]
    )
  );

drop policy if exists "Household members delete family memory files" on storage.objects;
create policy "Household members delete family memory files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'family-memories'
    and exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id::text = (storage.foldername(name))[1]
    )
  );

create or replace function get_memories_on_this_day(h_id uuid)
returns setof memory_entries
language sql
stable
security invoker
as $$
  select *
  from memory_entries
  where household_id = h_id
    and extract(month from memory_date) = extract(month from current_date)
    and extract(day from memory_date) = extract(day from current_date)
    and extract(year from memory_date) < extract(year from current_date)
  order by memory_date desc
  limit 50;
$$;
