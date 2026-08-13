-- Vote on dinner wishes (family picks what to eat)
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

do $$ begin alter publication supabase_realtime add table meal_wish_votes; exception when duplicate_object then null; end $$;
