-- Profile onboarding completion flag
alter table profiles add column if not exists profile_setup_complete boolean not null default false;

-- Backfill users who already filled gender + birthday
update profiles
set profile_setup_complete = true
where profile_setup_complete = false
  and birthday is not null
  and gender is not null;

-- App ratings (one per user, editable)
create table if not exists app_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade unique,
  rating smallint not null check (rating >= 1 and rating <= 5),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists app_ratings_user_id_idx on app_ratings(user_id);

alter table app_ratings enable row level security;

drop policy if exists "Users manage own app rating" on app_ratings;
create policy "Users manage own app rating"
  on app_ratings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
