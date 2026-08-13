-- Notifications, push subscriptions, and profile prefs

alter table profiles
  add column if not exists push_enabled boolean not null default false,
  add column if not exists email_notifications boolean not null default true;

alter table notifications
  add column if not exists type text,
  add column if not exists household_id uuid references households(id) on delete cascade,
  add column if not exists metadata jsonb default '{}'::jsonb;

create table if not exists push_subscriptions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz default now()
);

alter table push_subscriptions enable row level security;

drop policy if exists "Users manage own push subscriptions" on push_subscriptions;
create policy "Users manage own push subscriptions"
  on push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Service role inserts notifications; users read/update own
drop policy if exists "System/Users can insert notifications" on notifications;
drop policy if exists "Authenticated can insert notifications" on notifications;
create policy "Authenticated can insert notifications"
  on notifications for insert with check (auth.role() = 'authenticated');

drop policy if exists "Users can delete own notifications" on notifications;
create policy "Users can delete own notifications"
  on notifications for delete using (user_id = auth.uid());

do $$
begin
  alter publication supabase_realtime add table notifications;
exception when duplicate_object then null;
end $$;
