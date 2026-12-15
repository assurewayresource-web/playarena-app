import { createClient } from '@supabase/supabase-js';

import { expectedRefundDate } from '@/features/booking/cancellation';
import { db, isSynced, limit } from '@/lib/supabase';
import { useBookings, type Booking, type NewBooking } from '@/stores/bookings';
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

type MineRow = {
  code: string;
  venue_id: string;
  sport_code: Booking['sport'];
  court_no: number;
  slot_date: string;
  start_hour: number;
  hours: number;
  players: number;
  equipment: Booking['equipment'] | null;
  total: number;
  discount: number;
  paid: number;
  coupon: string | null;
  method: Booking['method'];
  status: 'confirmed' | 'cancelled';
  refund_amount: number | null;
  refund_charge: number | null;
  cancelled_at: string | null;
  cancelled_by: 'player' | 'venue' | null;
  created_at: string;
};

/**
 * This account's bookings from the database: adds the ones this phone does not have yet (new phone, reinstall),
 * and marks as cancelled the ones the venue or another phone cancelled.
 */
export async function syncServerBookings(uid: string): Promise<void> {
  if (!isSynced(uid)) return;
  // Admins can read every booking, so ask for this account's own explicitly.
  const { data, error } = await db().from('bookings').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(500).abortSignal(limit());
  if (error) return console.warn('Bookings not synced:', error.message);
  const rows = data as MineRow[];
  const store = useBookings.getState();
  store.addFromServer(
    uid,
    rows.map((r): Booking => {
      const at = r.cancelled_at ? new Date(r.cancelled_at).getTime() : 0;
      return {
        id: r.code,
        venueId: r.venue_id,
        sport: r.sport_code,
        court: r.court_no - 1,
        date: r.slot_date,
        startHour: r.start_hour,
        hours: r.hours,
        players: r.players,
        equipment: r.equipment ?? [],
        total: r.total,
        discount: r.discount,
        paid: r.paid,
        coupon: r.coupon,
        method: r.method,
        createdAt: new Date(r.created_at).getTime(),
        status: r.status,
        refund:
          r.status === 'cancelled'
            ? { id: `RFD-${r.code.slice(3)}`, amount: r.refund_amount ?? 0, charge: r.refund_charge ?? 0, cancelledAt: at, expectedBy: expectedRefundDate(r.method, new Date(at)).getTime(), reason: r.cancelled_by === 'venue' ? 'venue' : 'plans' }
            : undefined,
      };
    }),
  );
  const mine = useBookings.getState().byUid[uid] ?? [];
  for (const r of rows) {
    if (r.status === 'cancelled' && r.cancelled_at && mine.some((b) => b.id === r.code && b.status === 'confirmed'))
      store.markCancelledByServer(uid, r.code, r.refund_amount ?? 0, r.refund_charge ?? 0, new Date(r.cancelled_at).getTime(), r.cancelled_by === 'venue' ? 'venue' : 'plans');
  }
}
