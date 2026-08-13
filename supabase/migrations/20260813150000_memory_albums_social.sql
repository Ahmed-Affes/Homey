-- Albums, social features, location, privacy, and sharing

alter table memory_entries
  add column if not exists story text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists location_name text,
  add column if not exists search_tags text[] not null default '{}',
  add column if not exists content_hash text;

create index if not exists memory_entries_content_hash_idx
  on memory_entries (household_id, content_hash)
  where content_hash is not null;

create index if not exists memory_entries_location_idx
  on memory_entries (household_id)
  where latitude is not null and longitude is not null;

create index if not exists memory_entries_search_tags_idx
  on memory_entries using gin (search_tags);

-- Custom albums (event, year, person, milestone)
create table if not exists memory_albums (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid not null references households(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  album_type text not null default 'event'
    check (album_type in ('event', 'year', 'person', 'milestone', 'auto')),
  cover_memory_id uuid references memory_entries(id) on delete set null,
  year int,
  person_user_id uuid references auth.users(id) on delete set null,
  visibility text not null default 'household'
    check (visibility in ('household', 'members', 'password')),
  password_hash text,
  is_milestone boolean not null default false,
  milestone_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists memory_albums_household_idx
  on memory_albums (household_id, created_at desc);

create table if not exists memory_album_access (
  album_id uuid not null references memory_albums(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (album_id, user_id)
);

create table if not exists memory_album_items (
  album_id uuid not null references memory_albums(id) on delete cascade,
  memory_id uuid not null references memory_entries(id) on delete cascade,
  added_by uuid references auth.users(id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (album_id, memory_id)
);

create index if not exists memory_album_items_memory_idx on memory_album_items (memory_id);

create table if not exists memory_person_tags (
  memory_id uuid not null references memory_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tagged_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (memory_id, user_id)
);

create table if not exists memory_comments (
  id uuid primary key default uuid_generate_v4(),
  memory_id uuid not null references memory_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists memory_comments_memory_idx
  on memory_comments (memory_id, created_at asc);

create table if not exists memory_reactions (
  memory_id uuid not null references memory_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('heart', 'laugh', 'sad', 'wow')),
  created_at timestamptz not null default now(),
  primary key (memory_id, user_id)
);

create table if not exists memory_share_links (
  id uuid primary key default uuid_generate_v4(),
  household_id uuid not null references households(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  memory_id uuid references memory_entries(id) on delete cascade,
  album_id uuid references memory_albums(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  expires_at timestamptz,
  password_hash text,
  view_count int not null default 0,
  created_at timestamptz not null default now(),
  check (memory_id is not null or album_id is not null)
);

-- RLS
alter table memory_albums enable row level security;
alter table memory_album_access enable row level security;
alter table memory_album_items enable row level security;
alter table memory_person_tags enable row level security;
alter table memory_comments enable row level security;
alter table memory_reactions enable row level security;
alter table memory_share_links enable row level security;

drop policy if exists "Household members view albums" on memory_albums;
create policy "Household members view albums"
  on memory_albums for select
  using (is_household_member(household_id));

drop policy if exists "Household members create albums" on memory_albums;
create policy "Household members create albums"
  on memory_albums for insert
  with check (is_household_member(household_id) and created_by = auth.uid());

drop policy if exists "Creators and parents manage albums" on memory_albums;
create policy "Creators and parents manage albums"
  on memory_albums for update
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = memory_albums.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Creators and parents delete albums" on memory_albums;
create policy "Creators and parents delete albums"
  on memory_albums for delete
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = memory_albums.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Household members view album access" on memory_album_access;
create policy "Household members view album access"
  on memory_album_access for select
  using (
    exists (
      select 1 from memory_albums a
      where a.id = album_id and is_household_member(a.household_id)
    )
  );

drop policy if exists "Album managers set access" on memory_album_access;
create policy "Album managers set access"
  on memory_album_access for all
  using (
    exists (
      select 1 from memory_albums a
      join profiles p on p.household_id = a.household_id and p.user_id = auth.uid()
      where a.id = album_id
        and (a.created_by = auth.uid() or p.role in ('owner', 'admin'))
    )
  );

drop policy if exists "Household members view album items" on memory_album_items;
create policy "Household members view album items"
  on memory_album_items for select
  using (
    exists (
      select 1 from memory_albums a
      where a.id = album_id and is_household_member(a.household_id)
    )
  );

drop policy if exists "Household members manage album items" on memory_album_items;
create policy "Household members manage album items"
  on memory_album_items for all
  using (
    exists (
      select 1 from memory_albums a
      where a.id = album_id and is_household_member(a.household_id)
    )
  );

drop policy if exists "Household members view person tags" on memory_person_tags;
create policy "Household members view person tags"
  on memory_person_tags for select
  using (
    exists (
      select 1 from memory_entries m
      where m.id = memory_id and is_household_member(m.household_id)
    )
  );

drop policy if exists "Household members tag people" on memory_person_tags;
create policy "Household members tag people"
  on memory_person_tags for all
  using (
    exists (
      select 1 from memory_entries m
      where m.id = memory_id and is_household_member(m.household_id)
    )
  );

drop policy if exists "Household members view comments" on memory_comments;
create policy "Household members view comments"
  on memory_comments for select
  using (
    exists (
      select 1 from memory_entries m
      where m.id = memory_id and is_household_member(m.household_id)
    )
  );

drop policy if exists "Household members comment" on memory_comments;
create policy "Household members comment"
  on memory_comments for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from memory_entries m
      where m.id = memory_id and is_household_member(m.household_id)
    )
  );

drop policy if exists "Authors delete own comments" on memory_comments;
create policy "Authors delete own comments"
  on memory_comments for delete
  using (user_id = auth.uid());

drop policy if exists "Household members view reactions" on memory_reactions;
create policy "Household members view reactions"
  on memory_reactions for select
  using (
    exists (
      select 1 from memory_entries m
      where m.id = memory_id and is_household_member(m.household_id)
    )
  );

drop policy if exists "Household members react" on memory_reactions;
create policy "Household members react"
  on memory_reactions for all
  using (
    user_id = auth.uid()
    and exists (
      select 1 from memory_entries m
      where m.id = memory_id and is_household_member(m.household_id)
    )
  );

drop policy if exists "Creators view share links" on memory_share_links;
create policy "Creators view share links"
  on memory_share_links for select
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles p
      where p.user_id = auth.uid()
        and p.household_id = memory_share_links.household_id
        and p.role in ('owner', 'admin')
    )
  );

drop policy if exists "Household members create share links" on memory_share_links;
create policy "Household members create share links"
  on memory_share_links for insert
  with check (
    is_household_member(household_id) and created_by = auth.uid()
  );

drop policy if exists "Creators delete share links" on memory_share_links;
create policy "Creators delete share links"
  on memory_share_links for delete
  using (created_by = auth.uid());

-- Auto-group photos by date clusters (events within 2 days)
create or replace function get_memory_date_clusters(h_id uuid)
returns table (
  cluster_start date,
  cluster_end date,
  memory_count bigint,
  memory_ids uuid[]
)
language sql
stable
security invoker
as $$
  with ordered as (
    select id, memory_date,
      memory_date - (row_number() over (order by memory_date, id))::int as grp
    from memory_entries
    where household_id = h_id
  ),
  clusters as (
    select grp, min(memory_date) as cluster_start, max(memory_date) as cluster_end,
      count(*) as memory_count, array_agg(id order by memory_date desc) as memory_ids
    from ordered
    group by grp
    having count(*) >= 2
  )
  select cluster_start, cluster_end, memory_count, memory_ids
  from clusters
  order by cluster_start desc
  limit 30;
$$;
