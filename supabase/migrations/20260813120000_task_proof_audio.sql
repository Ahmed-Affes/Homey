-- Allow voice/audio as task completion proof; parents-only task creation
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
