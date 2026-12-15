-- Lets an admin delete a venue that has never been booked.
-- A venue with any booking (even cancelled) is refused, so old bookings, receipts and reports never lose their venue; hide it instead.
-- Its sports, courts, price rules and equipment go with it; its blocks are removed first; events that named it just lose the venue.
-- Run in the Supabase SQL Editor.

create or replace function public.admin_delete_venue(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v public.venues;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select * into v from public.venues where id = p_id;
  if not found then return jsonb_build_object('error', 'missing'); end if;
  if exists (select 1 from public.bookings where venue_id = p_id) then return jsonb_build_object('error', 'has_bookings'); end if;
  delete from public.blocks where venue_id = p_id;
  delete from public.venues where id = p_id;
  insert into public.audit_log (actor_id, action, entity, entity_id, before)
  values (public.uid(), 'delete', 'venues', p_id, to_jsonb(v));
  return jsonb_build_object('ok', true, 'photos', coalesce(to_jsonb(v.photo_urls), '[]'::jsonb));
end $$;

revoke execute on function public.admin_delete_venue(text) from public;
grant execute on function public.admin_delete_venue(text) to anon, authenticated;
