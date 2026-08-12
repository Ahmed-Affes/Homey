-- Lists & events UPDATE/DELETE + task delete for creators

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
