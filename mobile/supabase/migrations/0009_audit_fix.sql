-- Step 9: fixes saving Booking rules. The audit trigger needed an id or code column; booking_rules is keyed by area (location_id).
-- Run once. Replaces one function; nothing is removed.
create or replace function public.log_admin_write() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  if public.uid() is not null then
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (public.uid(), lower(tg_op), tg_table_name, coalesce(r ->> 'id', r ->> 'code', r ->> 'location_id', 'unknown'),
            case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  end if;
  return coalesce(new, old);
end $$;
