-- Meal planning system
create table if not exists meal_plans (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  meal_date date not null,
  meal_type text not null default 'dinner' check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  dish_name text not null,
  notes text,
  chef_id uuid references auth.users(id) on delete set null,
  requested_by uuid references auth.users(id) on delete set null,
  status text default 'planned' check (status in ('planned', 'cooking', 'done', 'skipped')),
  ingredients jsonb default '[]'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  unique (household_id, meal_date, meal_type)
);

create table if not exists meal_wishes (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid references households(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  wish_date date,
  meal_type text default 'dinner' check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  wish_text text not null,
  created_at timestamptz default now()
);

alter table meal_plans enable row level security;
alter table meal_wishes enable row level security;

drop policy if exists "Household members can view meal plans" on meal_plans;
create policy "Household members can view meal plans"
  on meal_plans for select
  using (is_household_member(household_id));

drop policy if exists "Household members can manage meal plans" on meal_plans;
create policy "Household members can manage meal plans"
  on meal_plans for all
  using (is_household_member(household_id))
  with check (is_household_member(household_id));

drop policy if exists "Household members can view meal wishes" on meal_wishes;
create policy "Household members can view meal wishes"
  on meal_wishes for select
  using (is_household_member(household_id));

drop policy if exists "Household members can manage own wishes" on meal_wishes;
create policy "Household members can manage own wishes"
  on meal_wishes for insert
  with check (is_household_member(household_id) and user_id = auth.uid());

drop policy if exists "Household members can update own wishes" on meal_wishes;
create policy "Household members can update own wishes"
  on meal_wishes for update
  using (user_id = auth.uid());

drop policy if exists "Household members can delete wishes" on meal_wishes;
create policy "Household members can delete wishes"
  on meal_wishes for delete
  using (is_household_member(household_id));

do $$ begin alter publication supabase_realtime add table meal_plans; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table meal_wishes; exception when duplicate_object then null; end $$;

-- Pantry list type for inventory (distinct from tasks)
alter table lists drop constraint if exists lists_type_check;
alter table lists add constraint lists_type_check check (type in ('shopping', 'pantry', 'custom'));
