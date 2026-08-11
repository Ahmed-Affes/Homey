-- Migration: signup profile type (adult/child), DM policies, leave/kick, realtime
-- Apply via Supabase CLI: supabase db push
-- Or paste into Supabase Dashboard → SQL Editor

-- ---------------------------------------------------------------------------
-- Signup: respect adult (member) vs child from auth metadata
-- Owner/admin are assigned when creating or joining a household, not at signup.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Household: leave / kick members
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Private chat: conversation_members (backup for client-side DM inserts)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Realtime: live household member sync (safe if already enabled)
-- ---------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table profiles;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table household_members;
exception
  when duplicate_object then null;
end $$;
