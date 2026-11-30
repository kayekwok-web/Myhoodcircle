-- Free-text category typed by the organiser when they choose "Other".
alter table user_activities
  add column if not exists category_other text not null default '';
