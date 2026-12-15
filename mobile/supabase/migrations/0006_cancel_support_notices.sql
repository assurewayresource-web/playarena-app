-- Step 6: admin cancels one booking, support tickets with a server, and notices for players.
-- Run once, after 0005. Nothing here removes data.

-- ---------- Notices a player sees in the app ----------
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id text not null,
  kind text not null check (kind in ('booking_cancelled', 'ticket_reply')),
  booking_code text,
  ticket_code text,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to anon, authenticated;
create policy read_own on public.notifications for select using (user_id = public.uid());

-- Whenever the venue cancels a booking (block & refund or a single cancel) the player gets a notice.
create function public.notify_venue_cancel() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'confirmed' and new.status = 'cancelled' and new.cancelled_by = 'venue' then
    insert into public.notifications (user_id, kind, booking_code, data)
    values (new.user_id, 'booking_cancelled', new.code, jsonb_build_object('refund', new.refund_amount, 'paid', new.paid));
  end if;
  return new;
end $$;
create trigger notify_venue_cancel after update on public.bookings for each row execute function public.notify_venue_cancel();

-- ---------- Admin cancels one booking ----------
create function public.admin_cancel_booking(p_code text, p_refund_pct int default 100, p_pin text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  pin_status text;
  refund int;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_refund_pct not between 0 and 100 then raise exception 'bad refund'; end if;
  select * into b from public.bookings where code = p_code and status = 'confirmed' for update;
  if not found then raise exception 'no such booking'; end if;
  pin_status := public.check_pin(p_pin);
  if pin_status <> 'ok' then return jsonb_build_object('error', pin_status); end if;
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

-- ---------- Support tickets ----------
create sequence public.ticket_code_seq start 1043;
create table public.support_tickets (
  code text primary key default 'TCK-' || nextval('public.ticket_code_seq'),
  user_id text not null,
  customer_name text,
  topic text not null check (topic in ('booking', 'payment', 'refund', 'venue', 'other')),
  message text not null check (length(message) between 5 and 1000),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  reply text check (length(reply) <= 1000),
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.support_tickets (status, created_at desc);
create index on public.support_tickets (user_id);
alter table public.support_tickets enable row level security;
revoke all on public.support_tickets from anon, authenticated;
grant select, insert on public.support_tickets to anon, authenticated;
grant usage on sequence public.ticket_code_seq to anon, authenticated;
create policy read on public.support_tickets for select using (user_id = public.uid() or public.is_admin());
create policy raise on public.support_tickets for insert with check (user_id = public.uid() and status = 'open' and reply is null);

-- Players cannot change a ticket; admins answer or close through this.
create function public.admin_reply_ticket(p_code text, p_reply text, p_close boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select * into t from public.support_tickets where code = p_code for update;
  if not found then raise exception 'no such ticket'; end if;
  update public.support_tickets set reply = coalesce(nullif(trim(p_reply), ''), reply),
    status = case when p_close then 'closed' when nullif(trim(p_reply), '') is not null then 'answered' else status end,
    replied_at = case when nullif(trim(p_reply), '') is not null then now() else replied_at end
  where code = p_code;
  if nullif(trim(p_reply), '') is not null then
    insert into public.notifications (user_id, kind, ticket_code) values (t.user_id, 'ticket_reply', p_code);
  end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (public.uid(), case when p_close then 'close_ticket' else 'reply_ticket' end, 'support_tickets', p_code, '{}');
end $$;

revoke execute on function public.admin_cancel_booking(text, int, text), public.admin_reply_ticket(text, text, boolean), public.notify_venue_cancel() from public;
grant execute on function public.admin_cancel_booking(text, int, text), public.admin_reply_ticket(text, text, boolean) to anon, authenticated;
