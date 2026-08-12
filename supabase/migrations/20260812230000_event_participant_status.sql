alter table event_participants add column if not exists status text not null default 'invited'
  check (status in ('invited', 'accepted', 'declined'));
