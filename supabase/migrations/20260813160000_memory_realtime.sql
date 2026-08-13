-- Enable realtime for family album live sync
do $$ begin alter publication supabase_realtime add table memory_entries; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table memory_albums; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table memory_album_items; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table memory_comments; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table memory_reactions; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table memory_person_tags; exception when duplicate_object then null; end $$;
