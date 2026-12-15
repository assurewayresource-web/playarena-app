-- The admin PIN is gone: whoever is signed in as admin can block slots and cancel bookings.
-- Same functions as before, without the PIN check. Run in the Supabase SQL Editor.

create or replace function public.admin_block_slots(p jsonb, pin text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  hits text[];
  amount bigint;
  block_id bigint;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select array_agg(code), coalesce(sum(paid), 0) into hits, amount from public.block_hits(p);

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

create or replace function public.admin_cancel_booking(p_code text, p_refund_pct int default 100, p_pin text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  refund int;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_refund_pct not between 0 and 100 then raise exception 'bad refund'; end if;
  select * into b from public.bookings where code = p_code and status = 'confirmed' for update;
  if not found then raise exception 'no such booking'; end if;
  refund := round(b.paid * p_refund_pct / 100.0);
  update public.bookings set status = 'cancelled', cancelled_by = 'venue', cancelled_at = now(), refund_charge = b.paid - refund, refund_amount = refund
  where code = p_code;
  delete from public.booking_slots where booking_code = p_code;
  update public.coupons c set used_count = greatest(0, c.used_count - 1) from public.coupon_redemptions r where r.coupon_code = c.code and r.booking_code = p_code;
  delete from public.coupon_redemptions where booking_code = p_code;
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (public.uid(), 'cancel_booking', 'bookings', p_code, jsonb_build_object('refund', refund, 'paid', b.paid, 'pct', p_refund_pct));
  return jsonb_build_object('refund', refund);
end $$;
