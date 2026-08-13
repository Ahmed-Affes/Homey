-- Role-locked household invite tokens (one reusable link per role per household)
create table if not exists household_invite_tokens (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  token text unique not null,
  role text not null check (role in ('admin', 'member', 'child')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (household_id, role)
);

create index if not exists household_invite_tokens_token_idx on household_invite_tokens(token);
create index if not exists household_invite_tokens_household_idx on household_invite_tokens(household_id);

alter table household_invite_tokens enable row level security;

-- All access goes through server admin client; no client policies
