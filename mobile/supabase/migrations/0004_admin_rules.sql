-- Step 4: pricing rules, booking rules, holidays and blocks (with refunds), coupons, admin PIN (screens 45–51).
-- Run once, after 0003.

create extension if not exists pgcrypto with schema extensions;

-- ---------- Booking rules (screen 46), one row per location ----------
create table public.booking_rules (
  location_id text primary key references public.locations (id),
  advance_days int not null default 14 check (advance_days between 1 and 60),
  max_hours_per_day int not null default 3 check (max_hours_per_day between 1 and 12),
  hold_minutes int not null default 10 check (hold_minutes between 5 and 30),
  early_charge_pct int not null default 10 check (early_charge_pct between 0 and 100), -- cancelled 24 h or more ahead
  late_charge_pct int not null default 50 check (late_charge_pct between 0 and 100), -- cancelled 6–24 h ahead
  allow_transfer boolean not null default false,
  boxing_guardian boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.booking_rules (location_id) values ('ambattur');

-- ---------- Price rules (screen 45) ----------
create table public.price_rules (
  id bigint generated always as identity primary key,
  venue_sport_id bigint not null references public.venue_sports (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  days int[] not null check (cardinality(days) > 0 and days <@ array[1, 2, 3, 4, 5, 6, 7]), -- 1 = Monday
  start_hour int not null check (start_hour between 0 and 23),
  end_hour int not null check (end_hour between 1 and 24),
  price int not null check (price >= 0), -- paise per hour, before GST
  active boolean not null default true,
  priority int not null default 0, -- the highest matching priority wins
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_hour > start_hour)
);

-- ---------- Blocks (screens 47–48) ----------
create table public.blocks (
  id bigint generated always as identity primary key,
  venue_id text not null references public.venues (id),
  sport_code text references public.sports (code), -- null = every sport
  court_no int check (court_no > 0), -- null = every court of that sport
  date_from date not null,
  date_to date, -- null on a weekly block = until removed
  start_hour int check (start_hour between 0 and 23), -- null = all day
  end_hour int check (end_hour between 1 and 24),
  recurrence text not null default 'none' check (recurrence in ('none', 'weekly')),
  weekday int check (weekday between 1 and 7),
  reason text not null check (reason in ('holiday', 'maintenance', 'rain', 'power', 'event', 'coaching')),
  note text check (char_length(note) <= 200),
  created_by text not null,
  refunded_count int not null default 0,
  refunded_amount int not null default 0,
  created_at timestamptz not null default now(),
  check ((start_hour is null) = (end_hour is null)),
  check (recurrence = 'none' or weekday is not null)
);

-- ---------- Coupons (screens 49–50) ----------
create table public.coupons (
  code text primary key check (code = upper(code) and code ~ '^[A-Z0-9]{3,20}$'),
  kind text not null check (kind in ('percent', 'flat')),
  value int not null check (value > 0), -- percent, or paise
  max_discount int check (max_discount > 0), -- paise
  valid_from date not null,
  valid_until date not null,
  sports text[], -- null = all sports
  location_ids text[], -- null = all locations
  per_user_limit int check (per_user_limit > 0),
  total_limit int check (total_limit > 0),
  used_count int not null default 0,
  active boolean not null default true,
  -- Conditions the sample coupons already used; not editable in the app yet.
  window_from int,
  window_to int,
  days text check (days in ('weekdays', 'weekends')),
  min_hours int,
  min_court int, -- paise
  first_bookings int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_until >= valid_from),
  check (kind <> 'percent' or value <= 100)
);
create table public.coupon_redemptions (
  coupon_code text not null references public.coupons (code),
  user_id text not null,
  booking_code text not null primary key references public.bookings (code),
  created_at timestamptz not null default now()
);

insert into public.coupons (code, kind, value, max_discount, valid_from, valid_until, first_bookings, window_from, window_to, days, min_hours, min_court) values
  ('PLAY10', 'percent', 10, 10000, '2026-12-01', '2027-01-31', 3, null, null, null, null, null),
  ('EARLY15', 'percent', 15, null, '2026-12-01', '2027-01-15', null, 9, 11, 'weekdays', null, null),
  ('DUO40', 'flat', 4000, null, '2026-12-01', '2027-01-31', null, null, null, null, 2, 40000),
  ('WEEKEND20', 'percent', 20, null, '2026-12-01', '2027-01-31', null, 9, 12, 'weekends', null, null);

-- ---------- Admin PIN for destructive actions (brief §13) ----------
create table public.admin_pins (
  id text primary key,
  hash text not null,
  failed int not null default 0,
  locked_until timestamptz
);
alter table public.admin_pins enable row level security;
revoke all on public.admin_pins from anon, authenticated;

-- ---------- Access ----------
alter table public.bookings add column cancelled_by text check (cancelled_by in ('player', 'venue'));
create trigger touch_updated_at before update on public.price_rules for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.booking_rules for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.coupons for each row execute function public.touch_updated_at();

alter table public.booking_rules enable row level security;
alter table public.price_rules enable row level security;
alter table public.blocks enable row level security;
alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
revoke all on public.booking_rules, public.price_rules, public.blocks, public.coupons, public.coupon_redemptions from anon, authenticated;
grant select on public.booking_rules, public.price_rules, public.blocks, public.coupons to anon, authenticated;
grant insert, update on public.booking_rules, public.coupons to anon, authenticated;
grant insert, update, delete on public.price_rules to anon, authenticated;
grant delete on public.blocks to anon, authenticated;

create policy read on public.booking_rules for select using (true);
create policy read on public.price_rules for select using (active and exists (select 1 from public.venue_sports s where s.id = venue_sport_id));
create policy read on public.coupons for select using (active);
create policy admin_read on public.blocks for select using (public.is_admin());
do $$
declare t text;
begin
  foreach t in array array['booking_rules', 'price_rules', 'coupons'] loop
    execute format('create policy admin_all on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
    execute format('create trigger log_admin_write after insert or update or delete on public.%I for each row execute function public.log_admin_write()', t);
  end loop;
end $$;
create policy admin_delete on public.blocks for delete using (public.is_admin());

-- ---------- Helpers ----------
create function public.block_covers(b_sport text, b_court int, d_from date, d_to date, h_from int, h_to int, rec text, wd int,
                                    s_sport text, s_court int, s_date date, s_hour int) returns boolean
language sql immutable set search_path = '' as $$
  select (b_sport is null or b_sport = s_sport)
     and (b_court is null or b_court = s_court)
     and (h_from is null or (s_hour >= h_from and s_hour < h_to))
     and case when rec = 'weekly'
              then s_date >= d_from and (d_to is null or s_date <= d_to) and extract(isodow from s_date)::int = wd
              else s_date between d_from and coalesce(d_to, d_from) end
$$;

create function public.slot_blocked(v text, s_sport text, s_court int, s_date date, s_hour int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b where b.venue_id = v
    and public.block_covers(b.sport_code, b.court_no, b.date_from, b.date_to, b.start_hour, b.end_hour, b.recurrence, b.weekday, s_sport, s_court, s_date, s_hour))
$$;

-- What the app needs to grey out blocked slots; no reasons or notes.
create function public.blocked_slots() returns table (venue_id text, sport_code text, court_no int, date_from date, date_to date,
                                                      start_hour int, end_hour int, recurrence text, weekday int)
language sql stable security definer set search_path = '' as $$
  select b.venue_id, b.sport_code, b.court_no, b.date_from, b.date_to, b.start_hour, b.end_hour, b.recurrence, b.weekday
  from public.blocks b
  where coalesce(b.date_to, case when b.recurrence = 'weekly' then '9999-12-31'::date end, b.date_from) >= (now() at time zone 'Asia/Kolkata')::date
$$;

-- Confirmed bookings that a block (given as the same JSON the admin form sends) would cancel. Future slots only.
create function public.block_hits(p jsonb) returns table (code text, paid int)
language sql stable security definer set search_path = '' as $$
  select distinct b.code, b.paid from public.bookings b join public.booking_slots s on s.booking_code = b.code
  where b.status = 'confirmed' and s.venue_id = p ->> 'venue_id'
    and (s.slot_date > (now() at time zone 'Asia/Kolkata')::date
         or (s.slot_date = (now() at time zone 'Asia/Kolkata')::date and s.hour > extract(hour from now() at time zone 'Asia/Kolkata')))
    and public.block_covers(p ->> 'sport_code', (p ->> 'court_no')::int, (p ->> 'date_from')::date, (p ->> 'date_to')::date,
          (p ->> 'start_hour')::int, (p ->> 'end_hour')::int, coalesce(p ->> 'recurrence', 'none'), (p ->> 'weekday')::int,
          s.sport_code, s.court_no, s.slot_date, s.hour)
$$;

create function public.block_preview(p jsonb) returns table (bookings int, amount bigint)
language sql stable security definer set search_path = '' as $$
  select count(*)::int, coalesce(sum(h.paid), 0)::bigint from public.block_hits(p) h where public.is_admin()
$$;

-- 'ok' | 'none' (no PIN yet) | 'wrong' | 'locked'. Returns instead of raising, so a wrong guess is still counted.
create function public.check_pin(pin text) returns text language plpgsql security definer set search_path = '' as $$
declare row public.admin_pins;
begin
  select * into row from public.admin_pins where id = public.uid() for update;
  if not found then return 'none'; end if;
  if row.locked_until > now() then return 'locked'; end if;
  if row.hash = extensions.crypt(coalesce(pin, ''), row.hash) then
    update public.admin_pins set failed = 0, locked_until = null where id = row.id;
    return 'ok';
  end if;
  update public.admin_pins set failed = failed + 1, locked_until = case when failed + 1 >= 5 then now() + interval '15 minutes' end where id = row.id;
  return 'wrong';
end $$;

create function public.has_admin_pin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_pins where id = public.uid())
$$;

create function public.set_admin_pin(new_pin text, current_pin text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare status text;
begin
  if not public.is_admin() then return 'denied'; end if;
  if new_pin !~ '^[0-9]{4,6}$' then return 'format'; end if;
  status := public.check_pin(current_pin);
  if status not in ('ok', 'none') then return status; end if;
  insert into public.admin_pins (id, hash) values (public.uid(), extensions.crypt(new_pin, extensions.gen_salt('bf')))
  on conflict (id) do update set hash = excluded.hash, failed = 0, locked_until = null;
  return 'ok';
end $$;

-- Creates a block and, if bookings are under it, refunds them in full (§5.3 step 5). Needs the PIN when anyone is affected.
create function public.admin_block_slots(p jsonb, pin text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  hits text[];
  amount bigint;
  status text;
  block_id bigint;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select array_agg(code), coalesce(sum(paid), 0) into hits, amount from public.block_hits(p);
  if coalesce(cardinality(hits), 0) > 0 then
    status := public.check_pin(pin);
    if status <> 'ok' then return jsonb_build_object('error', status); end if;
  end if;

  insert into public.blocks (venue_id, sport_code, court_no, date_from, date_to, start_hour, end_hour, recurrence, weekday, reason, note, created_by,
                             refunded_count, refunded_amount)
  values (p ->> 'venue_id', p ->> 'sport_code', (p ->> 'court_no')::int, (p ->> 'date_from')::date, (p ->> 'date_to')::date,
          (p ->> 'start_hour')::int, (p ->> 'end_hour')::int, coalesce(p ->> 'recurrence', 'none'), (p ->> 'weekday')::int,
          p ->> 'reason', nullif(p ->> 'note', ''), public.uid(), coalesce(cardinality(hits), 0), amount)
  returning id into block_id;

  if coalesce(cardinality(hits), 0) > 0 then
    update public.bookings set status = 'cancelled', cancelled_by = 'venue', cancelled_at = now(), refund_charge = 0, refund_amount = paid
    where code = any (hits);
    delete from public.booking_slots where booking_code = any (hits);
    update public.coupons c set used_count = greatest(0, c.used_count - 1)
    from public.coupon_redemptions r where r.coupon_code = c.code and r.booking_code = any (hits);
    delete from public.coupon_redemptions where booking_code = any (hits);
    insert into public.audit_log (actor_id, action, entity, entity_id, after)
    values (public.uid(), 'block_and_refund', 'blocks', block_id::text, jsonb_build_object('bookings', hits, 'amount', amount));
  end if;
  return jsonb_build_object('bookings', coalesce(cardinality(hits), 0), 'amount', amount);
end $$;

-- ---------- Booking and cancelling now follow the rules, blocks and coupons ----------
create or replace function public.create_booking(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare
  me text := public.uid();
  today date := (now() at time zone 'Asia/Kolkata')::date;
  d date := (p ->> 'date')::date;
  first_hour int := (p ->> 'start_hour')::int;
  n int := (p ->> 'hours')::int;
  court int := (p ->> 'court_no')::int;
  rules public.booking_rules;
  cp public.coupons;
  used int;
  new_code text;
  h int;
begin
  if me is null then raise exception 'sign in first'; end if;
  select r.* into rules from public.venues v join public.wards w on w.id = v.ward_id
    join public.booking_rules r on r.location_id = w.location_id where v.id = p ->> 'venue_id';
  if not found then rules.advance_days := 14; rules.max_hours_per_day := 3; end if;
  if d < today or d > today + rules.advance_days - 1 then raise exception 'date outside the booking window'; end if;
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
  for h in first_hour .. first_hour + n - 1 loop
    if public.slot_blocked(p ->> 'venue_id', p ->> 'sport_code', court, d, h) then raise exception 'slot blocked'; end if;
  end loop;

  perform pg_advisory_xact_lock(hashtext(me)); -- so two taps cannot both pass the daily limit
  select coalesce(sum(hours), 0) into used from public.bookings where user_id = me and slot_date = d and status = 'confirmed';
  if used + n > rules.max_hours_per_day then raise exception 'daily limit reached'; end if;

  insert into public.bookings (user_id, customer_name, customer_mobile, venue_id, sport_code, court_no, slot_date, start_hour, hours,
                               players, equipment, total, discount, paid, coupon, method)
  values (me, (select full_name from public.profiles where id = me), auth.jwt() ->> 'phone_number', p ->> 'venue_id', p ->> 'sport_code',
          court, d, first_hour, n, (p ->> 'players')::int, coalesce(p -> 'equipment', '[]'), (p ->> 'total')::int,
          (p ->> 'discount')::int, (p ->> 'paid')::int, upper(p ->> 'coupon'), p ->> 'method')
  returning code into new_code;

  insert into public.booking_slots (venue_id, sport_code, court_no, slot_date, hour, booking_code)
  select p ->> 'venue_id', p ->> 'sport_code', court, d, g, new_code from generate_series(first_hour, first_hour + n - 1) g;

  if nullif(p ->> 'coupon', '') is not null then
    select * into cp from public.coupons where code = upper(p ->> 'coupon') for update;
    if not found or not cp.active or today not between cp.valid_from and cp.valid_until
       or (cp.total_limit is not null and cp.used_count >= cp.total_limit)
       or (cp.per_user_limit is not null and (select count(*) from public.coupon_redemptions r where r.coupon_code = cp.code and r.user_id = me) >= cp.per_user_limit)
    then raise exception 'coupon not valid'; end if;
    update public.coupons set used_count = used_count + 1 where code = cp.code;
    insert into public.coupon_redemptions (coupon_code, user_id, booking_code) values (cp.code, me, new_code);
  end if;
  return new_code;
end $$;

-- §6: the charge depends on the notice given; under 6 hours it is not allowed.
create or replace function public.cancel_booking(p_code text) returns void language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  rules public.booking_rules;
  notice interval;
  pct int;
  charge int;
begin
  select * into b from public.bookings where code = p_code and user_id = public.uid() and status = 'confirmed' for update;
  if not found then raise exception 'no such booking'; end if;
  notice := ((b.slot_date + make_time(b.start_hour, 0, 0)) at time zone 'Asia/Kolkata') - now();
  if notice < interval '6 hours' then raise exception 'too late to cancel'; end if;
  select r.* into rules from public.venues v join public.wards w on w.id = v.ward_id
    join public.booking_rules r on r.location_id = w.location_id where v.id = b.venue_id;
  pct := case when notice >= interval '24 hours' then coalesce(rules.early_charge_pct, 10) else coalesce(rules.late_charge_pct, 50) end;
  charge := round(b.paid * pct / 10000.0) * 100;
  update public.bookings set status = 'cancelled', cancelled_by = 'player', cancelled_at = now(), refund_charge = charge, refund_amount = b.paid - charge
  where code = p_code;
  delete from public.booking_slots where booking_code = p_code;
  update public.coupons c set used_count = greatest(0, c.used_count - 1) from public.coupon_redemptions r where r.coupon_code = c.code and r.booking_code = p_code;
  delete from public.coupon_redemptions where booking_code = p_code;
end $$;

revoke execute on function public.block_covers(text, int, date, date, int, int, text, int, text, int, date, int), public.slot_blocked(text, text, int, date, int),
  public.blocked_slots(), public.block_hits(jsonb), public.block_preview(jsonb), public.check_pin(text), public.has_admin_pin(),
  public.set_admin_pin(text, text), public.admin_block_slots(jsonb, text), public.create_booking(jsonb), public.cancel_booking(text) from public;
grant execute on function public.blocked_slots(), public.has_admin_pin(), public.block_preview(jsonb), public.set_admin_pin(text, text),
  public.admin_block_slots(jsonb, text), public.create_booking(jsonb), public.cancel_booking(text) to anon, authenticated;
