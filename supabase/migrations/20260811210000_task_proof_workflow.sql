-- Task proof workflow: creator publishes, assignees submit proof, creator approves completer only

alter table tasks add column if not exists proof_type text default 'photo'
  check (proof_type in ('photo', 'text', 'none'));

alter table task_assignees add column if not exists completion_note text;

-- Allow in_progress per assignee (drop old check if present, re-add)
alter table task_assignees drop constraint if exists task_assignees_status_check;
alter table task_assignees add constraint task_assignees_status_check
  check (status in ('pending', 'in_progress', 'completed', 'approved'));

-- Optional: public bucket for chore photo proof
insert into storage.buckets (id, name, public)
values ('task-proofs', 'task-proofs', true)
on conflict (id) do nothing;

drop policy if exists "Household members can upload task proofs" on storage.objects;
drop policy if exists "Authenticated users can upload task proofs" on storage.objects;
drop policy if exists "Anyone can view task proofs" on storage.objects;
create policy "Household members can upload task proofs"
  on storage.objects for insert
  with check (
    bucket_id = 'task-proofs'
    and auth.uid() is not null
  );

drop policy if exists "Anyone can view task proofs" on storage.objects;
create policy "Anyone can view task proofs"
  on storage.objects for select
  using (bucket_id = 'task-proofs');
