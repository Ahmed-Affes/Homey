-- Enable realtime for live chat messages
do $$ begin alter publication supabase_realtime add table messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table conversations; exception when duplicate_object then null; end $$;
