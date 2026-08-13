-- Per-user memory favorites (each household member stars their own picks)

create table if not exists memory_user_favorites (
  memory_id uuid not null references memory_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (memory_id, user_id)
);

create index if not exists memory_user_favorites_user_idx
  on memory_user_favorites (user_id, created_at desc);

alter table memory_user_favorites enable row level security;

create policy "Household members can view favorites"
  on memory_user_favorites for select
  using (
    exists (
      select 1 from memory_entries m
      join profiles p on p.household_id = m.household_id
      where m.id = memory_user_favorites.memory_id
        and p.user_id = auth.uid()
    )
  );

create policy "Users manage their own favorites"
  on memory_user_favorites for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Best-effort backfill: treat legacy is_favorite as uploader's pick
insert into memory_user_favorites (memory_id, user_id)
select id, created_by from memory_entries
where is_favorite = true
on conflict do nothing;
