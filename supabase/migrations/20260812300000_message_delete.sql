-- Soft-delete for chat messages
alter table messages add column if not exists deleted_at timestamptz;

drop policy if exists "Senders can soft-delete own messages" on messages;
create policy "Senders can soft-delete own messages"
  on messages for update
  using (
    sender_id = auth.uid()
    and deleted_at is null
    and exists (
      select 1 from conversations c
      where c.id = messages.conversation_id
      and is_household_member(c.household_id)
    )
  )
  with check (sender_id = auth.uid());
