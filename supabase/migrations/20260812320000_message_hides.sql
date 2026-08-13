-- Hide messages for self only (Messenger-style "Delete for me")
create table if not exists message_hides (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  message_id uuid references messages(id) on delete cascade not null,
  hidden_at timestamptz default now(),
  unique (user_id, message_id)
);

create index if not exists message_hides_user_idx on message_hides (user_id);

alter table message_hides enable row level security;

drop policy if exists "Users manage own message hides" on message_hides;
create policy "Users manage own message hides"
  on message_hides for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
