-- Step 5: venue photos and tournaments/events that admins add and customers see.
-- Run once, after 0004. Nothing here removes data.

-- Photos: one public bucket (anyone can view; only admins can add or remove files).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venue-media', 'venue-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create policy venue_media_admin_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'venue-media' and public.is_admin());
create policy venue_media_admin_update on storage.objects for update to anon, authenticated
  using (bucket_id = 'venue-media' and public.is_admin()) with check (bucket_id = 'venue-media' and public.is_admin());
create policy venue_media_admin_delete on storage.objects for delete to anon, authenticated
  using (bucket_id = 'venue-media' and public.is_admin());

-- A venue's photos, in order. The first one is the cover shown on cards.
alter table public.venues add column photo_urls text[] not null default '{}';

-- Tournaments and events.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  location_id text not null references public.locations (id),
  venue_id text references public.venues (id) on delete set null,
  sport_code text,
  title_en text not null check (length(title_en) between 1 and 80),
  title_ta text check (length(title_ta) <= 80),
  description_en text check (length(description_en) <= 600),
  description_ta text check (length(description_ta) <= 600),
  starts_on date not null,
  ends_on date,
  start_hour int check (start_hour between 0 and 23),
  image_url text,
  status text not null default 'published' check (status in ('draft', 'published', 'cancelled')),
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);
create index events_listing on public.events (location_id, starts_on) where status = 'published';

alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to anon, authenticated;
-- Customers see published events that have not finished; admins see and change everything.
create policy read_published on public.events for select using (status = 'published' and coalesce(ends_on, starts_on) >= current_date);
create policy admin_all on public.events for all using (public.is_admin()) with check (public.is_admin());
create trigger log_admin_write after insert or update or delete on public.events for each row execute function public.log_admin_write();
