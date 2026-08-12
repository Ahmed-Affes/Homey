-- Overdue chores: penalties, history archive
alter table tasks
  add column if not exists overdue_at timestamptz,
  add column if not exists penalty_applied_at timestamptz,
  add column if not exists archived_at timestamptz;

alter table task_assignees
  add column if not exists penalty_points integer default 0;

create index if not exists tasks_overdue_idx on tasks (household_id, overdue_at) where overdue_at is not null;
create index if not exists tasks_archived_idx on tasks (household_id, archived_at) where archived_at is not null;
