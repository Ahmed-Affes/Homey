-- Reward periods: parents/owners choose cycle and announce winners manually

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
