import { createClient } from '@supabase/supabase-js';

import { db, isSynced, limit } from '@/lib/supabase';
import { useBookings, type NewBooking } from '@/stores/bookings';
import { useSession } from '@/stores/session';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Court-hours anyone has booked, as of the last refresh. */
const taken = new Set<string>();
const slotKey = (venueId: string, sport: string, court: number, date: string, hour: number) => `${venueId}|${sport}|${court}|${date}|${hour}`;

type Block = { venue_id: string; sport_code: string | null; court_no: number | null; date_from: string; date_to: string | null; start_hour: number | null; end_hour: number | null; recurrence: string; weekday: number | null };
let blocks: Block[] = [];

/** Same rule as `block_covers` in the database. `court` is 0-based, `date` "YYYY-MM-DD". */
export function isBlockedOnServer(venueId: string, sport: string, court: number, date: string, hour: number): boolean {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay() || 7;
  return blocks.some(
    (b) =>
      b.venue_id === venueId &&
      (b.sport_code === null || b.sport_code === sport) &&
      (b.court_no === null || b.court_no === court + 1) &&
      (b.start_hour === null || (hour >= b.start_hour && hour < (b.end_hour ?? 24))) &&
      (b.recurrence === 'weekly'
        ? date >= b.date_from.slice(0, 10) && (!b.date_to || date <= b.date_to.slice(0, 10)) && weekday === b.weekday
        : date >= b.date_from.slice(0, 10) && date <= (b.date_to ?? b.date_from).slice(0, 10)),
  );
}

export const isTakenOnServer = (venueId: string, sport: string, court: number, date: string, hour: number) =>
  taken.has(slotKey(venueId, sport, court, date, hour));

export async function loadBookedSlots(): Promise<void> {
  if (!url || !key) return;
  const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await anon.rpc('booked_slots').abortSignal(limit(4000));
  if (error) return console.warn('Booked slots not loaded:', error.message);
  const blocked = await anon.rpc('blocked_slots').abortSignal(limit(4000));
  if (!blocked.error) blocks = blocked.data as Block[];
  taken.clear();
  for (const s of data as { venue_id: string; sport_code: string; court_no: number; slot_date: string; hour: number }[])
    taken.add(slotKey(s.venue_id, s.sport_code, s.court_no - 1, s.slot_date, s.hour));
}

/** Codes from 30000 up are issued by the database; lower ones exist only on this phone. */
export const isServerBooking = (id: string) => Number(id.slice(3)) >= 30000;

export type SaveResult = { code: string } | { problem: 'taken' | 'limit' | 'coupon' | 'failed' } | null;

/** null = keep the booking on this phone (test sign-in, or the database has no booking functions yet). */
export async function saveBooking(uid: string, b: NewBooking): Promise<SaveResult> {
  if (!isSynced(uid)) return null;
  const p = {
    venue_id: b.venueId,
    sport_code: b.sport,
    court_no: b.court + 1,
    date: b.date,
    start_hour: b.startHour,
    hours: b.hours,
    players: b.players,
    equipment: b.equipment,
    total: b.total,
    discount: b.discount,
    paid: b.paid,
    coupon: b.coupon,
    method: b.method,
    // Test phone sign-ins have no phone number in their token; the database uses this one only in that case.
    mobile: useSession.getState().user?.phoneNumber ?? undefined,
  };
  const { data, error } = await db().rpc('create_booking', { p }).abortSignal(limit());
  if (!error) {
    await loadBookedSlots();
    return { code: data as string };
  }
  console.warn('Booking not saved:', error.message);
  if (error.code === 'PGRST202') return null;
  const m = error.message;
  return { problem: error.code === '23505' || m.includes('blocked') ? 'taken' : m.includes('daily limit') ? 'limit' : m.includes('coupon') ? 'coupon' : 'failed' };
}

export async function cancelOnServer(id: string): Promise<boolean> {
  const { error } = await db().rpc('cancel_booking', { p_code: id }).abortSignal(limit());
  if (error) console.warn('Booking not cancelled:', error.message);
  else await loadBookedSlots();
  return !error;
}

/** Bookings the server cancelled (by the venue, or from another phone) that this phone still shows as confirmed. */
export async function syncServerBookings(uid: string): Promise<void> {
  if (!isSynced(uid)) return;
  const { data, error } = await db().from('bookings').select('code, status, refund_amount, refund_charge, cancelled_at, cancelled_by').eq('status', 'cancelled').abortSignal(limit());
  if (error) return console.warn('Bookings not synced:', error.message);
  const store = useBookings.getState();
  const mine = store.byUid[uid] ?? [];
  for (const r of data as { code: string; refund_amount: number | null; refund_charge: number | null; cancelled_at: string; cancelled_by: 'player' | 'venue' | null }[]) {
    if (mine.some((b) => b.id === r.code && b.status === 'confirmed'))
      store.markCancelledByServer(uid, r.code, r.refund_amount ?? 0, r.refund_charge ?? 0, new Date(r.cancelled_at).getTime(), r.cancelled_by === 'venue' ? 'venue' : 'plans');
  }
}
