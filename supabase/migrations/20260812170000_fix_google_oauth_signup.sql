-- Fix Google OAuth signup: map name/picture metadata, ensure columns + trigger exist

alter table profiles
  add column if not exists role_setup_complete boolean not null default false;

alter table profiles
  add column if not exists push_enabled boolean not null default false,
  add column if not exists email_notifications boolean not null default true;

alter table profiles
  add column if not exists last_seen_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  signup_role text := coalesce(new.raw_user_meta_data->>'role', '');
  has_signup_role boolean := signup_role in ('admin', 'member', 'child');
  display_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Member'
  );
  avatar text := coalesce(
    nullif(new.raw_user_meta_data->>'avatar_url', ''),
    nullif(new.raw_user_meta_data->>'picture', '')
  );
begin
  insert into public.profiles (user_id, full_name, avatar_url, role, role_setup_complete)
  values (
    new.id,
    display_name,
    avatar,
    case when has_signup_role then signup_role else 'member' end,
    has_signup_role
  )
  on conflict (user_id) do update set
    full_name = excluded.full_name,
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);

  return new;
exception
  when undefined_column then
    insert into public.profiles (user_id, full_name, avatar_url, role)
    values (
      new.id,
      display_name,
      avatar,
      case when has_signup_role then signup_role else 'member' end
    )
    on conflict (user_id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
