-- Step 2: one profile per signed-in person (brief §5.1, §7). The id is the Firebase UID.
-- Needs Authentication → Third-party auth → Firebase (project playarena-7efd3) enabled in the dashboard.
-- Notification permission is deliberately not stored: it belongs to each phone.

create table public.profiles (
  id text primary key,
  full_name text not null check (char_length(full_name) between 1 and 100),
  email text check (char_length(email) <= 254),
  dob date not null,
  gender text check (gender in ('male', 'female', 'undisclosed')),
  sports text[] not null default '{}' check (sports <@ array['badminton', 'table_tennis', 'chess', 'boxing']),
  language text not null default 'en' check (language in ('en', 'ta')),
  location_id text check (char_length(location_id) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger touch_updated_at before update on public.profiles for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
-- A Firebase token carries no `role` claim, so Supabase runs it as `anon`. The policy below is what protects rows:
-- without a signed token from our Firebase project there is no `sub`, so nothing matches.
grant select, insert, update, delete on public.profiles to anon, authenticated;

create policy own_profile on public.profiles for all to anon, authenticated
  using (
    id = (select auth.jwt() ->> 'sub')
    and (select auth.jwt() ->> 'iss') = 'https://securetoken.google.com/playarena-7efd3'
    and (select auth.jwt() ->> 'aud') = 'playarena-7efd3'
  )
  with check (
    id = (select auth.jwt() ->> 'sub')
    and (select auth.jwt() ->> 'iss') = 'https://securetoken.google.com/playarena-7efd3'
    and (select auth.jwt() ->> 'aud') = 'playarena-7efd3'
  );
