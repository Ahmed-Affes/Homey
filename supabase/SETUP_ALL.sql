-- HOMEY — run this entire file in Supabase SQL Editor (safe to re-run)
-- Dashboard → SQL → New query → paste → Run

-- 0) Profile columns required before signup trigger (Google OAuth)
alter table profiles
  add column if not exists role_setup_complete boolean not null default false;

alter table profiles
  add column if not exists push_enabled boolean not null default false,
  add column if not exists email_notifications boolean not null default true;

alter table profiles
  add column if not exists last_seen_at timestamptz;

update profiles set role_setup_complete = true where role_setup_complete = false;

-- 1) Signup trigger — maps Google name/picture + email/password metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  signup_role text := coalesce(new.raw_user_meta_data->>'role', '');
  has_signup_role boolean := signup_role in ('admin', 'member', 'child');
  display_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Member'
  );
  avatar text := coalesce(
    nullif(new.raw_user_meta_data->>'avatar_url', ''),
    nullif(new.raw_user_meta_data->>'picture', '')
  );
begin
  insert into public.profiles (user_id, full_name, avatar_url, role, role_setup_complete)
  values (
    new.id,
    display_name,
    avatar,
    case when has_signup_role then signup_role else 'member' end,
    has_signup_role
  )
  on conflict (user_id) do update set
    full_name = excluded.full_name,
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);

  return new;
exception
  when undefined_column then
    insert into public.profiles (user_id, full_name, avatar_url, role)
    values (
      new.id,
      display_name,
      avatar,
      case when has_signup_role then signup_role else 'member' end
    )
    on conflict (user_id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) Notifications + push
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

drop policy if exists "System/Users can insert notifications" on notifications;
drop policy if exists "Authenticated can insert notifications" on notifications;
create policy "Authenticated can insert notifications"
  on notifications for insert with check (auth.role() = 'authenticated');

drop policy if exists "Users can delete own notifications" on notifications;
create policy "Users can delete own notifications"
  on notifications for delete using (user_id = auth.uid());

-- 4) Household member policies + DM chat
drop policy if exists "Users can leave household" on household_members;
create policy "Users can leave household"
  on household_members for delete using (user_id = auth.uid());

drop policy if exists "Owners and admins can remove members" on household_members;
create policy "Owners and admins can remove members"
  on household_members for delete using (
    user_id != auth.uid()
    and exists (
      select 1 from household_members hm
      where hm.household_id = household_members.household_id
      and hm.user_id = auth.uid()
      and hm.role in ('owner', 'admin')
    )
    and not exists (
      select 1 from household_members target
      where target.household_id = household_members.household_id
      and target.user_id = household_members.user_id
      and target.role = 'owner'
    )
  );

drop policy if exists "Household members can view conversation members" on conversation_members;
create policy "Household members can view conversation members"
  on conversation_members for select using (
    exists (
      select 1 from conversations c
      where c.id = conversation_members.conversation_id
      and is_household_member(c.household_id)
    )
  );

drop policy if exists "Users can join conversations in their household" on conversation_members;
create policy "Users can join conversations in their household"
  on conversation_members for insert with check (
    exists (
      select 1 from conversations c
      where c.id = conversation_members.conversation_id
      and is_household_member(c.household_id)
    )
    and (
      user_id = auth.uid()
      or exists (
        select 1 from profiles p
        where p.user_id = conversation_members.user_id
        and p.household_id = (
          select c2.household_id from conversations c2 where c2.id = conversation_members.conversation_id
        )
      )
    )
  );

-- 5) Realtime (ignore if already added)
do $$ begin alter publication supabase_realtime add table profiles; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table household_members; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table notifications; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table conversations; exception when duplicate_object then null; end $$;

-- 6) Presence last seen
alter table profiles add column if not exists last_seen_at timestamptz;
create index if not exists idx_profiles_last_seen on profiles (last_seen_at desc);

-- 7) Task proof workflow
alter table tasks add column if not exists proof_type text default 'photo'
  check (proof_type in ('photo', 'text', 'none'));
alter table task_assignees add column if not exists completion_note text;
alter table task_assignees drop constraint if exists task_assignees_status_check;
alter table task_assignees add constraint task_assignees_status_check
  check (status in ('pending', 'in_progress', 'completed', 'approved'));
insert into storage.buckets (id, name, public) values ('task-proofs', 'task-proofs', true) on conflict (id) do nothing;

-- 8) Task RLS, multi-proof, storage policies
alter table task_assignees add column if not exists proof_items jsonb not null default '[]'::jsonb;
alter table task_assignees drop constraint if exists task_assignees_status_check;
alter table task_assignees add constraint task_assignees_status_check
  check (status in ('pending', 'in_progress', 'completed', 'approved'));

drop policy if exists "Assignees can update own row" on task_assignees;
create policy "Assignees can update own row"
  on task_assignees for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Task creators can update assignees" on task_assignees;
create policy "Task creators can update assignees"
  on task_assignees for update
  using (exists (select 1 from tasks t where t.id = task_assignees.task_id and t.created_by = auth.uid()))
  with check (exists (select 1 from tasks t where t.id = task_assignees.task_id and t.created_by = auth.uid()));

drop policy if exists "Authenticated users can upload task proofs" on storage.objects;
create policy "Authenticated users can upload task proofs"
  on storage.objects for insert to authenticated with check (bucket_id = 'task-proofs');

drop policy if exists "Anyone can view task proofs" on storage.objects;
create policy "Anyone can view task proofs"
  on storage.objects for select using (bucket_id = 'task-proofs');

-- 9) Chat media (images, voice, location attachments)
alter table messages drop constraint if exists messages_type_check;
alter table messages add constraint messages_type_check
  check (type in ('text', 'image', 'file', 'audio', 'location'));

insert into storage.buckets (id, name, public) values ('chat-media', 'chat-media', true) on conflict (id) do nothing;

drop policy if exists "Authenticated users can upload chat media" on storage.objects;
create policy "Authenticated users can upload chat media"
  on storage.objects for insert to authenticated with check (bucket_id = 'chat-media');

drop policy if exists "Anyone can view chat media" on storage.objects;
create policy "Anyone can view chat media"
  on storage.objects for select using (bucket_id = 'chat-media');

-- 10) Task completion modes, file proof, skipped status, realtime
alter table tasks add column if not exists completion_mode text not null default 'all'
  check (completion_mode in ('any', 'all'));

alter table tasks drop constraint if exists tasks_proof_type_check;
alter table tasks add constraint tasks_proof_type_check
  check (proof_type in ('photo', 'text', 'none', 'file', 'media', 'audio'));

alter table task_assignees drop constraint if exists task_assignees_status_check;
alter table task_assignees add constraint task_assignees_status_check
  check (status in ('pending', 'in_progress', 'completed', 'approved', 'skipped'));

do $$ begin alter publication supabase_realtime add table tasks; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table task_assignees; exception when duplicate_object then null; end $$;

-- 11) Creator/admin CRUD policies for lists, events, tasks
drop policy if exists "Household members can update lists" on lists;
drop policy if exists "Creators and admins can update lists" on lists;
create policy "Creators and admins can update lists"
  on lists for update
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = lists.household_id
        and p.role in ('owner', 'admin')
    )
  )
  with check (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = lists.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Creators and admins can delete lists" on lists;
create policy "Creators and admins can delete lists"
  on lists for delete
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = lists.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Admins can delete tasks" on tasks;
drop policy if exists "Admins/owners can delete tasks" on tasks;
drop policy if exists "Creators and admins can delete tasks" on tasks;
create policy "Creators and admins can delete tasks"
  on tasks for delete
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = tasks.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Household members can update events" on events;
drop policy if exists "Creators and admins can update events" on events;
create policy "Creators and admins can update events"
  on events for update
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = events.household_id
        and p.role in ('owner', 'admin')
    )
  )
  with check (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = events.household_id
        and p.role in ('owner', 'admin')
    )
  );

-- List items: need level (priority)
alter table list_items
  add column if not exists priority text default 'medium'
  check (priority in ('low', 'medium', 'high'));

-- Meal planning + pantry list type (run 20260812250000_meal_plans.sql for full migration)
-- Wish votes (20260812260000)
create table if not exists meal_wish_votes (
  id uuid primary key default uuid_generate_v4(),
  wish_id uuid references meal_wishes(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique (wish_id, user_id)
);

alter table meal_wish_votes enable row level security;

drop policy if exists "Household members can view wish votes" on meal_wish_votes;
create policy "Household members can view wish votes"
  on meal_wish_votes for select
  using (
    exists (
      select 1 from meal_wishes w
      where w.id = wish_id and is_household_member(w.household_id)
    )
  );

drop policy if exists "Members can vote on wishes" on meal_wish_votes;
create policy "Members can vote on wishes"
  on meal_wish_votes for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from meal_wishes w
      where w.id = wish_id and is_household_member(w.household_id)
    )
  );

drop policy if exists "Members can remove own vote" on meal_wish_votes;
create policy "Members can remove own vote"
  on meal_wish_votes for delete
  using (user_id = auth.uid());

do $$
begin
  alter publication supabase_realtime add table meal_wish_votes;
exception when duplicate_object then null;
end $$;

-- List shopping claims (20260812270000)
alter table list_items
  add column if not exists claimed_by uuid references auth.users(id) on delete set null,
  add column if not exists claimed_at timestamptz;

alter table lists
  add column if not exists active_shopper_id uuid references auth.users(id) on delete set null,
  add column if not exists shopping_started_at timestamptz;

create index if not exists list_items_claimed_by_idx on list_items (claimed_by) where claimed_by is not null;
create index if not exists lists_active_shopper_idx on lists (active_shopper_id) where active_shopper_id is not null;

-- Task overdue penalties & history (20260812280000)
alter table tasks
  add column if not exists overdue_at timestamptz,
  add column if not exists penalty_applied_at timestamptz,
  add column if not exists archived_at timestamptz;

alter table task_assignees
  add column if not exists penalty_points integer default 0;

create index if not exists tasks_overdue_idx on tasks (household_id, overdue_at) where overdue_at is not null;
create index if not exists tasks_archived_idx on tasks (household_id, archived_at) where archived_at is not null;

-- Presence modes (20260812290000)
alter table profiles
  add column if not exists presence_mode text not null default 'online'
  check (presence_mode in ('online', 'away', 'invisible', 'dnd', 'sleeping'));

create index if not exists profiles_presence_mode_idx on profiles (household_id, presence_mode);

-- Message soft-delete (20260812300000)
alter table messages add column if not exists deleted_at timestamptz;

drop policy if exists "Senders can soft-delete own messages" on messages;
create policy "Senders can soft-delete own messages"
  on messages for update
  using (
    sender_id = auth.uid()
    and deleted_at is null
    and exists (
      select 1 from conversations c
      where c.id = messages.conversation_id
      and is_household_member(c.household_id)
    )
  )
  with check (sender_id = auth.uid());

-- Message hide for me (20260812320000)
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

-- Meal wish chef offers (20260812330000)
alter table meal_wishes
  add column if not exists chef_pitch text,
  add column if not exists offering_to_cook boolean not null default true;

-- Meal plan permissions (20260812340000) — drop legacy broad policies first
drop policy if exists "Household members can view meal plans" on meal_plans;
drop policy if exists "Household members can manage meal plans" on meal_plans;

drop policy if exists "Household members can insert meal plans" on meal_plans;
create policy "Household members can insert meal plans"
  on meal_plans for insert
  with check (
    is_household_member(household_id)
    and created_by = auth.uid()
  );

drop policy if exists "Creators and admins can update meal plans" on meal_plans;
create policy "Creators and admins can update meal plans"
  on meal_plans for update
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = meal_plans.household_id
        and p.role in ('owner', 'admin')
    )
  )
  with check (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = meal_plans.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Chefs can update assigned meals" on meal_plans;
create policy "Chefs can update assigned meals"
  on meal_plans for update
  using (chef_id = auth.uid())
  with check (chef_id = auth.uid());

drop policy if exists "Members can volunteer as chef" on meal_plans;
create policy "Members can volunteer as chef"
  on meal_plans for update
  using (chef_id is null and is_household_member(household_id))
  with check (chef_id = auth.uid() and is_household_member(household_id));

drop policy if exists "Creators and admins can delete meal plans" on meal_plans;
create policy "Creators and admins can delete meal plans"
  on meal_plans for delete
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = meal_plans.household_id
        and p.role in ('owner', 'admin')
    )
  );

-- Reward periods (parents/owner announce winners)
alter table households
  add column if not exists reward_period_type text not null default 'manual'
    check (reward_period_type in ('manual', 'weekly', 'biweekly', 'monthly')),
  add column if not exists reward_period_start timestamptz default now();

create table if not exists reward_period_results (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  period_start timestamptz not null,  
  period_end timestamptz not null default now(),
  winners jsonb not null default '[]'::jsonb,
  announced_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

alter table reward_period_results enable row level security;

drop policy if exists "Household members can view reward period results" on reward_period_results;
create policy "Household members can view reward period results"
  on reward_period_results for select
  using (is_household_member(household_id));

drop policy if exists "Owners and admins can insert reward period results" on reward_period_results;
create policy "Owners and admins can insert reward period results"
  on reward_period_results for insert
  with check (
    exists (
      select 1 from household_members hm
      where hm.household_id = reward_period_results.household_id
        and hm.user_id = auth.uid()
        and hm.role in ('owner', 'admin')
    )
  );

alter table profiles
  add column if not exists gender text
  check (gender is null or gender in ('female', 'male', 'other', 'prefer_not_to_say'));

-- Task proof audio + parent-only chore creation
alter table tasks drop constraint if exists tasks_proof_type_check;
alter table tasks add constraint tasks_proof_type_check
  check (proof_type in ('photo', 'text', 'none', 'file', 'media', 'audio'));

drop policy if exists "Household members can create tasks" on tasks;
drop policy if exists "Parents can create tasks" on tasks;
create policy "Parents can create tasks"
  on tasks for insert
  with check (
    exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = tasks.household_id
        and p.role in ('owner', 'admin')
    )
  );

-- Family memories album (photos, videos, voice — private household storage)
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
  on memory_entries for select using (is_household_member(household_id));

drop policy if exists "Household members create memories" on memory_entries;
create policy "Household members create memories"
  on memory_entries for insert
  with check (is_household_member(household_id) and created_by = auth.uid());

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
language sql stable security invoker
as $$
  select * from memory_entries
  where household_id = h_id
    and extract(month from memory_date) = extract(month from current_date)
    and extract(day from memory_date) = extract(day from current_date)
    and extract(year from memory_date) < extract(year from current_date)
  order by memory_date desc limit 50;
$$;

-- Favorites + random memory (20260813140000)
alter table memory_entries
  add column if not exists is_favorite boolean not null default false;

create index if not exists memory_entries_favorites_idx
  on memory_entries (household_id, is_favorite desc, memory_date desc)
  where is_favorite = true;

create or replace function get_random_memory(h_id uuid)
returns setof memory_entries
language sql stable security invoker
as $$
  select * from memory_entries
  where household_id = h_id
  order by random()
  limit 1;
$$;
