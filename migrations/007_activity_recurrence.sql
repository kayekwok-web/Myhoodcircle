-- Organiser-posted repeating activities: a simple "every N weeks/months" rule plus an end date.
alter table user_activities
  add column if not exists recurrence jsonb,
  add column if not exists recurrence_ends_on text;
