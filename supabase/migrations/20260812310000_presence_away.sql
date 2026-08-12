-- Add manual "away" presence mode
alter table profiles drop constraint if exists profiles_presence_mode_check;

alter table profiles add constraint profiles_presence_mode_check
  check (presence_mode in ('online', 'away', 'invisible', 'dnd', 'sleeping'));
