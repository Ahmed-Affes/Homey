-- Add priority column for list items (need level: low / medium / high)
alter table list_items
  add column if not exists priority text default 'medium'
  check (priority in ('low', 'medium', 'high'));
