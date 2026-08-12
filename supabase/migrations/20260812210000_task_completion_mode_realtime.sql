-- Task completion mode, skipped status, file proof, realtime sync
alter table tasks add column if not exists completion_mode text not null default 'all'
  check (completion_mode in ('any', 'all'));

alter table tasks drop constraint if exists tasks_proof_type_check;
alter table tasks add constraint tasks_proof_type_check
  check (proof_type in ('photo', 'text', 'none', 'file', 'media'));

alter table task_assignees drop constraint if exists task_assignees_status_check;
alter table task_assignees add constraint task_assignees_status_check
  check (status in ('pending', 'in_progress', 'completed', 'approved', 'skipped'));

do $$ begin alter publication supabase_realtime add table tasks; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table task_assignees; exception when duplicate_object then null; end $$;
