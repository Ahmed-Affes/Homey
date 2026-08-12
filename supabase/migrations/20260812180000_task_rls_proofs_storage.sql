-- Task assignee updates + multi-proof + storage policies

alter table task_assignees add column if not exists proof_items jsonb not null default '[]'::jsonb;

alter table task_assignees drop constraint if exists task_assignees_status_check;
alter table task_assignees add constraint task_assignees_status_check
  check (status in ('pending', 'in_progress', 'completed', 'approved'));

drop policy if exists "Assignees can update own row" on task_assignees;
create policy "Assignees can update own row"
  on task_assignees for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Task creators can update assignees" on task_assignees;
create policy "Task creators can update assignees"
  on task_assignees for update
  using (
    exists (
      select 1 from tasks t
      where t.id = task_assignees.task_id and t.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from tasks t
      where t.id = task_assignees.task_id and t.created_by = auth.uid()
    )
  );

insert into storage.buckets (id, name, public)
values ('task-proofs', 'task-proofs', true)
on conflict (id) do nothing;

drop policy if exists "Household members can upload task proofs" on storage.objects;
drop policy if exists "Authenticated users can upload task proofs" on storage.objects;
drop policy if exists "Anyone can view task proofs" on storage.objects;

create policy "Authenticated users can upload task proofs"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'task-proofs');

create policy "Anyone can view task proofs"
  on storage.objects for select
  using (bucket_id = 'task-proofs');
