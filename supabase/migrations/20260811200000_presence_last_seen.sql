-- Online presence: last seen timestamp on profiles
alter table profiles
  add column if not exists last_seen_at timestamptz;

create index if not exists idx_profiles_last_seen on profiles (last_seen_at desc);
