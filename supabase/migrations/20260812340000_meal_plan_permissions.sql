-- Meal plans: only creator or household manager can edit/delete; chefs can update progress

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
