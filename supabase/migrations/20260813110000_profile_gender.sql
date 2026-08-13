alter table profiles
  add column if not exists gender text
  check (gender is null or gender in ('female', 'male', 'other', 'prefer_not_to_say'));
