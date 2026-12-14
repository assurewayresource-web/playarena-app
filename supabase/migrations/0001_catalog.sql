-- Step 1: places, venues and what can be booked (brief §7). Everything here is public, read-only data.
-- Venue and sport ids are the readable slugs the app already uses.

create table public.locations (
  id text primary key,
  name_en text not null,
  name_ta text not null,
  city text not null default 'Chennai',
  status text not null default 'soon' check (status in ('active', 'soon')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wards (
  id text primary key,
  location_id text not null references public.locations (id),
  number int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sports (
  code text primary key,
  name_en text not null,
  name_ta text not null,
  unit_label text not null check (unit_label in ('Court', 'Table', 'Ring')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.venues (
  id text primary key,
  ward_id text not null references public.wards (id),
  name_en text not null,
  name_ta text not null,
  address_en text not null,
  address_ta text not null,
  lat double precision,
  lng double precision,
  indoor boolean not null default true,
  opens_at time not null default '09:00',
  closes_at time not null default '22:00',
  amenities text[] not null default '{}',
  rating_avg numeric(2, 1) check (rating_avg between 1 and 5),
  rating_count int check (rating_count >= 0),
  rating_source text,
  status text not null default 'draft' check (status in ('draft', 'active', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (closes_at > opens_at)
);

create table public.venue_sports (
  id bigint generated always as identity primary key,
  venue_id text not null references public.venues (id) on delete cascade,
  sport_code text not null references public.sports (code),
  base_price int not null check (base_price >= 0), -- paise per hour, before GST
  max_players int not null check (max_players > 0),
  min_age int not null default 0,
  about_en text not null default '',
  about_ta text not null default '',
  included text[] not null default '{}',
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (venue_id, sport_code)
);

create table public.courts (
  id bigint generated always as identity primary key,
  venue_sport_id bigint not null references public.venue_sports (id) on delete cascade,
  number int not null check (number > 0),
  status text not null default 'active' check (status in ('active', 'maintenance', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (venue_sport_id, number)
);

create table public.equipment_items (
  id bigint generated always as identity primary key,
  venue_sport_id bigint not null references public.venue_sports (id) on delete cascade,
  code text not null,
  name_en text not null,
  name_ta text not null,
  price int not null check (price >= 0), -- paise, before GST
  per_player boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (venue_sport_id, code)
);

-- updated_at
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['locations', 'wards', 'sports', 'venues', 'venue_sports', 'courts', 'equipment_items'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    -- Automatic API access is off in the project, so reading is granted here. No writes are granted.
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- A venue still in draft is invisible, and so is everything under it.
create policy read on public.locations for select using (true);
create policy read on public.wards for select using (true);
create policy read on public.sports for select using (true);
create policy read on public.venues for select using (status = 'active');
create policy read on public.venue_sports for select using (
  visible and exists (select 1 from public.venues v where v.id = venue_id and v.status = 'active'));
create policy read on public.courts for select using (
  status = 'active' and exists (select 1 from public.venue_sports s where s.id = venue_sport_id));
create policy read on public.equipment_items for select using (
  active and exists (select 1 from public.venue_sports s where s.id = venue_sport_id));
