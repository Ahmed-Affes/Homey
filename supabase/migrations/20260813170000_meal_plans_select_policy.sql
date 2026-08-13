-- Restore meal_plans SELECT after permissions migration dropped it without replacement.

drop policy if exists "Household members can view meal plans" on meal_plans;
create policy "Household members can view meal plans"
  on meal_plans for select
  using (is_household_member(household_id));
