-- Run this in Supabase SQL Editor if your database was created before these policies existed.
-- Prefer: supabase/migrations/20260811120000_signup_role_and_household_policies.sql

-- Household: leave / kick
drop policy if exists "Users can leave household" on household_members;
create policy "Users can leave household"
  on household_members for delete using (user_id = auth.uid());

drop policy if exists "Owners and admins can remove members" on household_members;
create policy "Owners and admins can remove members"
  on household_members for delete using (
    user_id != auth.uid()
    and exists (
      select 1 from household_members hm
      where hm.household_id = household_members.household_id
      and hm.user_id = auth.uid()
      and hm.role in ('owner', 'admin')
    )
    and not exists (
      select 1 from household_members target
      where target.household_id = household_members.household_id
      and target.user_id = household_members.user_id
      and target.role = 'owner'
    )
  );

-- Private chat: conversation_members (fixes 1-to-1 DMs)
drop policy if exists "Household members can view conversation members" on conversation_members;
create policy "Household members can view conversation members"
  on conversation_members for select using (
    exists (
      select 1 from conversations c
      where c.id = conversation_members.conversation_id
      and is_household_member(c.household_id)
    )
  );

drop policy if exists "Users can join conversations in their household" on conversation_members;
create policy "Users can join conversations in their household"
  on conversation_members for insert with check (
    exists (
      select 1 from conversations c
      where c.id = conversation_members.conversation_id
      and is_household_member(c.household_id)
    )
    and (
      user_id = auth.uid()
      or exists (
        select 1 from profiles p
        where p.user_id = conversation_members.user_id
        and p.household_id = (
          select c2.household_id from conversations c2 where c2.id = conversation_members.conversation_id
        )
      )
    )
  );

-- Signup profile type (adult vs child) from auth metadata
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

-- Enable realtime for live household sync (run once per table)
alter publication supabase_realtime add table profiles;
alter publication supabase_realtime add table household_members;
