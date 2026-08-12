-- Prevent duplicate buys: item claims + active shopper on a list
alter table list_items
  add column if not exists claimed_by uuid references auth.users(id) on delete set null,
  add column if not exists claimed_at timestamptz;

alter table lists
  add column if not exists active_shopper_id uuid references auth.users(id) on delete set null,
  add column if not exists shopping_started_at timestamptz;

create index if not exists list_items_claimed_by_idx on list_items (claimed_by) where claimed_by is not null;
create index if not exists lists_active_shopper_idx on lists (active_shopper_id) where active_shopper_id is not null;

do $$ begin alter publication supabase_realtime add table list_items; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table lists; exception when duplicate_object then null; end $$;
