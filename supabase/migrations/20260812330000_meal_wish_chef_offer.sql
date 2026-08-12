-- Meal wishes: who offers to cook + optional description
alter table meal_wishes
  add column if not exists chef_pitch text,
  add column if not exists offering_to_cook boolean not null default true;
