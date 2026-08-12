-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table
create table if not exists profiles (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade unique not null,
  full_name text not null,
  avatar_url text,
  birthday date,
  role text not null default 'member' check (role in ('owner','admin','member','child','guest')),
  household_id uuid,
  role_setup_complete boolean not null default false,
  created_at timestamptz default now()
);

-- Households table
create table if not exists households (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  owner_id uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);

-- Add foreign key constraint from profiles to households
do $$ 
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_household_id_fkey') then
    alter table profiles add constraint profiles_household_id_fkey
      foreign key (household_id) references households(id) on delete set null;
  end if;
end $$;

-- Household Members junction table
create table if not exists household_members (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null default 'member' check (role in ('owner','admin','member','child','guest')),
  joined_at timestamptz default now(),
  unique(household_id, user_id)
);

-- Conversations table
create table if not exists conversations (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  type text not null check (type in ('group','private')),
  name text,
  created_at timestamptz default now()
);

-- Conversation Members table
create table if not exists conversation_members (
  conversation_id uuid references conversations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  primary key (conversation_id, user_id)
);

-- Messages table
create table if not exists messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid references conversations(id) on delete cascade not null,
  sender_id uuid references auth.users(id) on delete set null,
  content text,
  type text not null default 'text' check (type in ('text','image','file')),
  file_url text,
  reply_to uuid references messages(id) on delete set null,
  created_at timestamptz default now()
);

-- Tasks table
create table if not exists tasks (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  title text not null,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  due_date timestamptz,
  priority text default 'medium' check (priority in ('low','medium','high')),
  recurring_rule text,
  status text default 'pending' check (status in ('pending','in_progress','completed','approved')),
  points integer default 0,
  created_at timestamptz default now()
);

-- Task Assignees table
create table if not exists task_assignees (
  task_id uuid references tasks(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  status text default 'pending' check (status in ('pending','completed','approved')),
  completed_at timestamptz,
  photo_proof_url text,
  primary key (task_id, user_id)
);

-- Events table
create table if not exists events (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  title text not null,
  description text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  location text,
  color text default '#6366f1',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- Event Participants table
create table if not exists event_participants (
  event_id uuid references events(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  primary key (event_id, user_id)
);

-- Lists table
create table if not exists lists (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  title text not null,
  type text default 'custom' check (type in ('shopping','pantry','custom')),
  created_by uuid references auth.users(id) on delete set null,
  active_shopper_id uuid references auth.users(id) on delete set null,
  shopping_started_at timestamptz,
  created_at timestamptz default now()
);

-- List Items table
create table if not exists list_items (
  id uuid primary key default uuid_generate_v4(),
  list_id uuid references lists(id) on delete cascade not null,
  title text not null,
  quantity text,
  is_checked boolean default false,
  assigned_to uuid references auth.users(id) on delete set null,
  category text,
  priority text default 'medium' check (priority in ('low', 'medium', 'high')),
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz default now()
);

-- Notifications table
create table if not exists notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  body text,
  link text,
  is_read boolean default false,
  created_at timestamptz default now()
);

-- Points Transactions table
create table if not exists points_transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  points integer not null,
  reason text,
  created_at timestamptz default now()
);

-- Rewards table
create table if not exists rewards (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  title text not null,
  points_cost integer not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- Documents table
create table if not exists documents (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  title text not null,
  file_url text not null,
  folder text,
  expiry_date date,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- Helper function to check if user belongs to household
create or replace function is_household_member(h_id uuid)
returns boolean as $$
begin
  return exists (
    select 1 from household_members
    where household_id = h_id and user_id = auth.uid()
  );
end;
$$ language plpgsql security definer;

-- Enable RLS on all tables
alter table profiles enable row level security;
alter table households enable row level security;
alter table household_members enable row level security;
alter table conversations enable row level security;
alter table conversation_members enable row level security;
alter table messages enable row level security;
alter table tasks enable row level security;
alter table task_assignees enable row level security;
alter table events enable row level security;
alter table event_participants enable row level security;
alter table lists enable row level security;
alter table list_items enable row level security;
alter table notifications enable row level security;
alter table points_transactions enable row level security;
alter table rewards enable row level security;
alter table documents enable row level security;

-- Policies for Profiles
create policy "Users can view profiles in their household or own profile"
  on profiles for select using (
    user_id = auth.uid() or is_household_member(household_id)
  );

create policy "Users can insert their own profile"
  on profiles for insert with check (user_id = auth.uid());

create policy "Users can update their own profile"
  on profiles for update using (user_id = auth.uid());

-- Allow anyone to look up a household by invite code or membership
drop policy if exists "Household members can view their household" on households;
create policy "Anyone can view households by invite code or membership"
  on households for select using (true);

create policy "Authenticated users can create a household"
  on households for insert with check (auth.role() = 'authenticated');

create policy "Owners and admins can update household"
  on households for update using (
    exists (
      select 1 from household_members
      where household_id = households.id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
    )
  );

-- Policies for Household Members
create policy "Household members can view fellow members"
  on household_members for select using (is_household_member(household_id));

create policy "Authenticated users can join household"
  on household_members for insert with check (user_id = auth.uid());

create policy "Owners/admins can manage household members"
  on household_members for update using (
    exists (
      select 1 from household_members hm
      where hm.household_id = household_members.household_id
      and hm.user_id = auth.uid()
      and hm.role in ('owner', 'admin')
    )
  );

create policy "Users can leave household"
  on household_members for delete using (user_id = auth.uid());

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

-- Policies for Tasks
create policy "Household members can view tasks"
  on tasks for select using (is_household_member(household_id));

create policy "Household members can create tasks"
  on tasks for insert with check (is_household_member(household_id));

create policy "Household members can update tasks"
  on tasks for update using (is_household_member(household_id));

create policy "Admins/owners can delete tasks"
  on tasks for delete using (
    exists (
      select 1 from household_members
      where household_id = tasks.household_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
    )
  );

-- Policies for Task Assignees
create policy "Task assignees viewable by household members"
  on task_assignees for select using (
    exists (
      select 1 from tasks t where t.id = task_assignees.task_id and is_household_member(t.household_id)
    )
  );

create policy "Household members can manage task assignees"
  on task_assignees for all using (
    exists (
      select 1 from tasks t where t.id = task_assignees.task_id and is_household_member(t.household_id)
    )
  );

-- Policies for Events
create policy "Household members can view events"
  on events for select using (is_household_member(household_id));

create policy "Household members can create events"
  on events for insert with check (is_household_member(household_id));

create policy "Household members can update events"
  on events for update using (is_household_member(household_id));

create policy "Event creators or admins can delete events"
  on events for delete using (
    created_by = auth.uid() or exists (
      select 1 from household_members
      where household_id = events.household_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
    )
  );

-- Policies for Event Participants
create policy "Event participants viewable by household members"
  on event_participants for select using (
    exists (
      select 1 from events e where e.id = event_participants.event_id and is_household_member(e.household_id)
    )
  );

create policy "Household members can manage event participants"
  on event_participants for all using (
    exists (
      select 1 from events e where e.id = event_participants.event_id and is_household_member(e.household_id)
    )
  );

-- Policies for Lists & List Items
create policy "Household members can view lists"
  on lists for select using (is_household_member(household_id));

create policy "Household members can create lists"
  on lists for insert with check (is_household_member(household_id));

create policy "Household members can view list items"
  on list_items for select using (
    exists (
      select 1 from lists l where l.id = list_items.list_id and is_household_member(l.household_id)
    )
  );

create policy "Household members can insert list items"
  on list_items for insert with check (
    exists (
      select 1 from lists l where l.id = list_items.list_id and is_household_member(l.household_id)
    )
  );

create policy "Household members can update list items"
  on list_items for update using (
    exists (
      select 1 from lists l where l.id = list_items.list_id and is_household_member(l.household_id)
    )
  );

create policy "Household members can delete list items"
  on list_items for delete using (
    exists (
      select 1 from lists l where l.id = list_items.list_id and is_household_member(l.household_id)
    )
  );

-- Policies for Conversation Members (also adds household leave/kick delete policies above in household section)
create policy "Household members can view conversation members"
  on conversation_members for select using (
    exists (
      select 1 from conversations c
      where c.id = conversation_members.conversation_id
      and is_household_member(c.household_id)
    )
  );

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

-- Policies for Messages & Conversations
create policy "Household members can view conversations"
  on conversations for select using (is_household_member(household_id));

create policy "Household members can create conversations"
  on conversations for insert with check (is_household_member(household_id));

create policy "Conversation members can view messages"
  on messages for select using (
    exists (
      select 1 from conversations c where c.id = messages.conversation_id and is_household_member(c.household_id)
    )
  );

create policy "Conversation members can insert messages"
  on messages for insert with check (
    exists (
      select 1 from conversations c where c.id = messages.conversation_id and is_household_member(c.household_id)
    )
  );

-- Policies for Notifications
create policy "Users can view own notifications"
  on notifications for select using (user_id = auth.uid());

create policy "System/Users can insert notifications"
  on notifications for insert with check (auth.role() = 'authenticated');

create policy "Users can update own notifications"
  on notifications for update using (user_id = auth.uid());

-- Policies for Points Transactions
create policy "Authenticated users can view points transactions"
  on points_transactions for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert points transactions"
  on points_transactions for insert with check (auth.role() = 'authenticated');

-- Automatic Profile Creation Trigger on Auth Signup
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
