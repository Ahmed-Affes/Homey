-- Chat media: audio, location, storage bucket
alter table messages drop constraint if exists messages_type_check;
alter table messages add constraint messages_type_check
  check (type in ('text', 'image', 'file', 'audio', 'location'));

insert into storage.buckets (id, name, public)
values ('chat-media', 'chat-media', true)
on conflict (id) do nothing;

drop policy if exists "Authenticated users can upload chat media" on storage.objects;
create policy "Authenticated users can upload chat media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media');

drop policy if exists "Anyone can view chat media" on storage.objects;
create policy "Anyone can view chat media"
  on storage.objects for select
  using (bucket_id = 'chat-media');
