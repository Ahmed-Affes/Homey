-- User-set presence modes: invisible, dnd, sleeping, etc.
alter table profiles
  add column if not exists presence_mode text not null default 'online'
  check (presence_mode in ('online', 'invisible', 'dnd', 'sleeping'));

create index if not exists profiles_presence_mode_idx on profiles (household_id, presence_mode);
