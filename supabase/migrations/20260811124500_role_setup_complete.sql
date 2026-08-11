-- Track whether the user picked their family role (required for Google OAuth signups)
alter table profiles
  add column if not exists role_setup_complete boolean not null default false;

-- Existing accounts already in use — skip onboarding
update profiles set role_setup_complete = true where role_setup_complete = false;

create or replace function public.handle_new_user()
returns trigger as $$
declare
  signup_role text := new.raw_user_meta_data->>'role';
  has_signup_role boolean := signup_role in ('admin', 'member', 'child');
begin
  insert into public.profiles (user_id, full_name, avatar_url, role, role_setup_complete)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    case when has_signup_role then signup_role else 'member' end,
    has_signup_role
  );
  return new;
end;
$$ language plpgsql security definer;
