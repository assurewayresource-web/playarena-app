-- Step 7: a map link per venue (Google Maps share link). Players' Directions button opens it.
-- Run once, after 0006. Adds one optional column; nothing is removed.
alter table public.venues add column map_url text check (map_url is null or (map_url ~ '^https://[^ ]+$' and char_length(map_url) <= 500));
