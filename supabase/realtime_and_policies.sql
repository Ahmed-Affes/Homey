-- Run this in Supabase SQL Editor if your database was created before these policies existed.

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

-- Enable realtime for live household sync (run once per table)
alter publication supabase_realtime add table profiles;
alter publication supabase_realtime add table household_members;
