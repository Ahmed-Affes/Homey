-- Migration: allow parent/admin role at signup + preserve roles on household join
-- Apply via Supabase Dashboard → SQL Editor, or: supabase db push

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (user_id, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    case
      when new.raw_user_meta_data->>'role' in ('admin', 'member', 'child')
        then new.raw_user_meta_data->>'role'
      else 'member'
    end
  );
  return new;
end;
$$ language plpgsql security definer;
