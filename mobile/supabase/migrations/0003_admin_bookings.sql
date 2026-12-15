-- Step 3: admin accounts, shared bookings and admin editing of the catalog (screens 38–44).
-- Run once, after 0001 and 0002. Make yourself an admin afterwards with supabase/make-admin.sql.

-- The signed-in Firebase UID, only for tokens from our own Firebase project.
create function public.uid() returns text language sql stable set search_path = '' as $$
  select case
    when auth.jwt() ->> 'iss' = 'https://securetoken.google.com/playarena-7efd3' and auth.jwt() ->> 'aud' = 'playarena-7efd3'
    then auth.jwt() ->> 'sub'
  end
$$;

-- A separate table rather than a column on profiles: people can write their own profile, never this.
create table public.admins (
  id text primary key,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where id = public.uid())
$$;
grant execute on function public.uid(), public.is_admin() to anon, authenticated;

alter table public.courts
  add column name text check (char_length(name) between 1 and 40),
  add column type text not null default 'indoor' check (type in ('indoor', 'outdoor')),
  add column surface text check (char_length(surface) <= 60),
  add column operating_days int[] not null default '{1,2,3,4,5,6,7}' check (operating_days <@ array[1, 2, 3, 4, 5, 6, 7]); -- 1 = Monday
alter table public.venues add column phone text check (char_length(phone) <= 20);

-- Courts under maintenance stay readable, so the app can show them as unavailable without renumbering the rest.
drop policy read on public.courts;
create policy read on public.courts for select using (exists (select 1 from public.venue_sports s where s.id = venue_sport_id));

-- Who changed what (brief §2). Written by trigger; readable by admins only.
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id text not null,
  action text not null,
  entity text not null,
  entity_id text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to anon, authenticated;
create policy admin_read on public.audit_log for select using (public.is_admin());

create function public.log_admin_write() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  if public.uid() is not null then
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (public.uid(), lower(tg_op), tg_table_name, coalesce(r ->> 'id', r ->> 'code'),
            case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  end if;
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['locations', 'wards', 'venues', 'venue_sports', 'courts', 'equipment_items'] loop
    execute format('create policy admin_all on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
    execute format('grant insert, update on public.%I to anon, authenticated', t);
    execute format('create trigger log_admin_write after insert or update or delete on public.%I for each row execute function public.log_admin_write()', t);
  end loop;
end $$;
grant delete on public.equipment_items to anon, authenticated;

-- Bookings. Nobody writes these tables directly: only the functions below do.
create sequence public.booking_code_seq start 30000; -- above the numbers phones have already used

create table public.bookings (
  code text primary key default 'PA-' || nextval('public.booking_code_seq'),
  user_id text not null,
  customer_name text,
  customer_mobile text,
  venue_id text not null references public.venues (id),
  sport_code text not null references public.sports (code),
  court_no int not null check (court_no > 0),
  slot_date date not null,
  start_hour int not null check (start_hour between 0 and 23),
  hours int not null check (hours between 1 and 3),
  players int not null check (players between 1 and 20),
  equipment jsonb not null default '[]',
  -- Paise. TODO(payments): these come from the app while payment is simulated. With Razorpay, compute them here.
  total int not null check (total >= 0),
  discount int not null default 0 check (discount >= 0),
  paid int not null check (paid >= 0),
  coupon text,
  method text not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  refund_amount int,
  refund_charge int,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.bookings (slot_date);
create index on public.bookings (user_id);
create trigger touch_updated_at before update on public.bookings for each row execute function public.touch_updated_at();

-- One row per held court-hour. The primary key is what makes double booking impossible.
create table public.booking_slots (
  venue_id text not null,
  sport_code text not null,
  court_no int not null,
  slot_date date not null,
  hour int not null,
  booking_code text not null references public.bookings (code) on delete cascade,
  primary key (venue_id, sport_code, court_no, slot_date, hour)
);

alter table public.bookings enable row level security;
alter table public.booking_slots enable row level security;
revoke all on public.bookings, public.booking_slots from anon, authenticated;
grant select on public.bookings to anon, authenticated;
create policy own_or_admin on public.bookings for select using (user_id = public.uid() or public.is_admin());

create function public.create_booking(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare
  me text := public.uid();
  today date := (now() at time zone 'Asia/Kolkata')::date;
  d date := (p ->> 'date')::date;
  first_hour int := (p ->> 'start_hour')::int;
  n int := (p ->> 'hours')::int;
  court int := (p ->> 'court_no')::int;
  used int;
  new_code text;
begin
  if me is null then raise exception 'sign in first'; end if;
  if d < today or d > today + 13 then raise exception 'date outside the booking window'; end if;
  if (p ->> 'paid')::int > (p ->> 'total')::int then raise exception 'paid is more than the total'; end if;
  if not exists (
    select 1 from public.courts c
    join public.venue_sports s on s.id = c.venue_sport_id
    join public.venues v on v.id = s.venue_id
    where s.venue_id = p ->> 'venue_id' and s.sport_code = p ->> 'sport_code' and c.number = court
      and c.status = 'active' and v.status <> 'hidden'
      and extract(isodow from d)::int = any (c.operating_days)
      and first_hour >= extract(hour from v.opens_at) and first_hour + n <= extract(hour from v.closes_at)
  ) then raise exception 'court not available'; end if;

  perform pg_advisory_xact_lock(hashtext(me)); -- so two taps cannot both pass the daily limit
  select coalesce(sum(hours), 0) into used from public.bookings where user_id = me and slot_date = d and status = 'confirmed';
  if used + n > 3 then raise exception 'daily limit reached'; end if;

  insert into public.bookings (user_id, customer_name, customer_mobile, venue_id, sport_code, court_no, slot_date, start_hour, hours,
                               players, equipment, total, discount, paid, coupon, method)
  values (me, (select full_name from public.profiles where id = me), auth.jwt() ->> 'phone_number', p ->> 'venue_id', p ->> 'sport_code',
          court, d, first_hour, n, (p ->> 'players')::int, coalesce(p -> 'equipment', '[]'), (p ->> 'total')::int,
          (p ->> 'discount')::int, (p ->> 'paid')::int, p ->> 'coupon', p ->> 'method')
  returning code into new_code;

  insert into public.booking_slots (venue_id, sport_code, court_no, slot_date, hour, booking_code)
  select p ->> 'venue_id', p ->> 'sport_code', court, d, h, new_code from generate_series(first_hour, first_hour + n - 1) h;
  return new_code;
end $$;

-- §6: 10% charge from 24 h before, 50% from 6 h, not allowed after that.
create function public.cancel_booking(p_code text) returns void language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  notice interval;
  charge int;
begin
  select * into b from public.bookings where code = p_code and user_id = public.uid() and status = 'confirmed' for update;
  if not found then raise exception 'no such booking'; end if;
  notice := ((b.slot_date + make_time(b.start_hour, 0, 0)) at time zone 'Asia/Kolkata') - now();
  if notice < interval '6 hours' then raise exception 'too late to cancel'; end if;
  charge := round(b.paid * (case when notice >= interval '24 hours' then 10 else 50 end) / 10000.0) * 100;
  update public.bookings set status = 'cancelled', cancelled_at = now(), refund_charge = charge, refund_amount = b.paid - charge
  where code = p_code;
  delete from public.booking_slots where booking_code = p_code;
end $$;

-- Account deletion: money records stay, the person's details and upcoming slots go.
create function public.forget_me() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.booking_slots s using public.bookings b
  where s.booking_code = b.code and b.user_id = public.uid() and b.slot_date >= (now() at time zone 'Asia/Kolkata')::date;
  update public.bookings set customer_name = null, customer_mobile = null where user_id = public.uid();
end $$;

-- Which court-hours are taken, with nothing about who took them.
create function public.booked_slots() returns table (venue_id text, sport_code text, court_no int, slot_date date, hour int)
language sql stable security definer set search_path = '' as $$
  select s.venue_id, s.sport_code, s.court_no, s.slot_date, s.hour from public.booking_slots s
  where s.slot_date >= (now() at time zone 'Asia/Kolkata')::date
$$;

revoke execute on function public.create_booking(jsonb), public.cancel_booking(text), public.forget_me(), public.booked_slots(), public.log_admin_write() from public;
grant execute on function public.create_booking(jsonb), public.cancel_booking(text), public.forget_me(), public.booked_slots() to anon, authenticated;
