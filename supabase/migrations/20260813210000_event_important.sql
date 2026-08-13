-- Important / milestone events (birthdays, graduations, etc.)
alter table events add column if not exists is_important boolean not null default false;
alter table events add column if not exists event_kind text not null default 'general'
  check (event_kind in ('general', 'birthday'));
alter table events add column if not exists birthday_user_id uuid references auth.users(id) on delete cascade;

create unique index if not exists events_household_birthday_user_idx
  on events (household_id, birthday_user_id)
  where event_kind = 'birthday' and birthday_user_id is not null;

create index if not exists events_household_important_idx
  on events (household_id, is_important)
  where is_important = true;
