-- Events can name a venue that is not in the app's list (typed by the admin).
-- Run in the Supabase SQL Editor.
alter table public.events add column if not exists venue_name text;
