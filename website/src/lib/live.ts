'use client';

import { create } from 'zustand';

import { backend } from '@/lib/backend';
import { LIVE, isSynced } from '@/lib/backend/config';
import type { BookingRow, EventRow, NewBookingInput, ProfileRow, TicketTopic } from '@/lib/backend/types';
import { addWorkingDays, CHARGE_PERCENT, REFUND_DAYS, type PayMethod } from '@/lib/booking/cancellation';
import { COUPONS, fromRow } from '@/lib/booking/coupons';
import { GST_PERCENT } from '@/lib/booking/pricing';
import { applyLocationRows, LAUNCH_LOCATION_ID } from '@/lib/location/catalog';
import type { Profile } from '@/lib/profile';
import { dateKey, setServerSlots } from '@/lib/venues/availability';
import { applyVenueRows, getVenue, VENUES } from '@/lib/venues/catalog';
import { RULES } from '@/lib/venues/rules';
import { newPaymentId, newRefundId, useBookings, type Booking, type NewBooking } from '@/stores/bookings';
import { useNotifications } from '@/stores/notifications';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { useSupport } from '@/stores/support';

/**
 * Keeps the website in step with the shared database (or the demo copy): everything an admin can change
 * (venues, prices, rules, blocks, coupons, areas, events) and the signed-in player's bookings, tickets and notices.
 * The same refresh the app runs at start, on foreground and on pull-to-refresh (mobile/src/features/sync/refresh.ts).
 */
type LiveState = {
  /** Bumped after every refresh, so pages that read the module-level catalogue re-render. */
  version: number;
  ready: boolean;
  events: EventRow[];
  /** null while unknown. The database enforces it; this only decides what the menus show. */
  isAdmin: boolean | null;
  /** The last refresh failed (offline, or the database is unreachable): pages show what was loaded before. */
  offline: boolean;
};

export const useLive = create<LiveState>()(() => ({ version: 0, ready: false, events: [], isAdmin: null, offline: false }));

let last = 0;
let running: Promise<void> | undefined;

export function refreshLive(force = false): Promise<void> {
  if (running) return running;
  if (!force && Date.now() - last < 30_000) return Promise.resolve();
  last = Date.now();
  running = (async () => {
    const results = await Promise.allSettled([loadCatalogue(), syncPlayer()]);
    useLive.setState((s) => ({ version: s.version + 1, ready: true, offline: results[0].status === 'rejected' }));
  })().finally(() => {
    running = undefined;
  });
  return running;
}

async function loadCatalogue() {
  const [venues, locations, rules, coupons, taken, blocks, events] = await Promise.all([
    backend.venues(),
    backend.locations(),
    backend.rules(LAUNCH_LOCATION_ID),
    backend.coupons(),
    backend.bookedSlots(),
    backend.blockedSlots(),
    backend.events().catch(() => [] as EventRow[]),
  ]);
  applyVenueRows(venues);
  applyLocationRows(
    locations,
    VENUES.map((v) => v.wardId),
  );
  if (rules) {
    RULES.advanceDays = rules.advance_days;
    RULES.maxHoursPerDay = rules.max_hours_per_day;
    RULES.holdMinutes = rules.hold_minutes;
    RULES.allowTransfer = rules.allow_transfer;
    RULES.boxingGuardian = rules.boxing_guardian;
    CHARGE_PERCENT.early = rules.early_charge_pct;
    CHARGE_PERCENT.late = rules.late_charge_pct;
  }
  COUPONS.splice(0, COUPONS.length, ...coupons.map(fromRow));
  setServerSlots(taken, blocks);
  useLive.setState({ events });
}

// ---------------------------------------------------------------- the signed-in player

async function syncPlayer() {
  const user = useSession.getState().user;
  if (!user || !isSynced(user.uid)) return useLive.setState({ isAdmin: false });
  const [rows, tickets, notices, admin] = await Promise.all([
    backend.myBookings(user.uid),
    backend.myTickets(user.uid),
    backend.myNotices(user.uid),
    backend.isAdmin(user.uid, user.email),
  ]);
  useLive.setState({ isAdmin: admin });
  mergeServerBookings(user.uid, rows);
  useSupport.getState().setSynced(
    user.uid,
    tickets.map((r) => ({ id: r.code, uid: r.user_id, topic: r.topic, bookingId: null, message: r.message, status: r.status, reply: r.reply ?? undefined, repliedAt: r.replied_at ? Date.parse(r.replied_at) : undefined, at: Date.parse(r.created_at) })),
  );
  const n = useNotifications.getState();
  for (const x of notices) {
    if (x.kind === 'booking_cancelled' && x.booking_code)
      n.push({ uid: user.uid, kind: 'refund', key: 'venueCancelled', vars: { id: x.booking_code, amount: Number(x.data.refund ?? 0) }, href: `/booking/${x.booking_code}/cancelled`, ref: `srv-${x.id}`, at: Date.parse(x.created_at) });
    if (x.kind === 'ticket_reply' && x.ticket_code)
      n.push({ uid: user.uid, kind: 'booking', key: 'ticketReply', vars: { id: x.ticket_code }, href: '/account/help', ref: `srv-${x.id}`, at: Date.parse(x.created_at) });
  }
}

/**
 * The server's copy wins for status: a booking the venue cancelled (or the player cancelled on the app) shows as cancelled here.
 * Bookings made on the phone appear here too.
 */
function mergeServerBookings(uid: string, rows: BookingRow[]) {
  const store = useBookings.getState();
  for (const r of rows) {
    const local = store.bookings.find((b) => b.id === r.code);
    if (!local) {
      store.importBooking(fromServer(uid, r));
      continue;
    }
    if (local.status === 'confirmed' && r.status === 'cancelled') {
      store.markCancelledByServer(r.code, {
        refund: r.refund_amount ?? 0,
        charge: r.refund_charge ?? 0,
        at: r.cancelled_at ? Date.parse(r.cancelled_at) : Date.now(),
        by: r.cancelled_by === 'venue' ? 'venue' : 'player',
      });
    }
  }
}

const METHODS: PayMethod[] = ['upi', 'card', 'netbanking'];

/** A booking row (from the app or the website) as the website's pages need it. GST is backed out of the total. */
function fromServer(uid: string, r: BookingRow): Booking {
  const sport = getVenue(r.venue_id)?.sports.find((s) => s.code === r.sport_code);
  const gst = Math.round((r.total * GST_PERCENT) / (100 + GST_PERCENT) / 100) * 100;
  const equipment = (r.equipment ?? []).map((e) => ({ id: e.id, qty: e.qty, price: e.price ?? sport?.equipment.find((x) => x.id === e.id)?.price ?? 0 }));
  const equipmentTotal = equipment.reduce((n, e) => n + e.price * e.qty * 100, 0);
  const courtTotal = r.total - gst - equipmentTotal;
  const method = (METHODS.includes(r.method as PayMethod) ? r.method : 'upi') as PayMethod;
  const b: Booking = {
    id: r.code,
    uid,
    venueId: r.venue_id,
    sport: r.sport_code,
    court: r.court_no - 1,
    date: r.slot_date,
    startHour: r.start_hour,
    hours: r.hours,
    players: r.players,
    equipment,
    pricePerHour: Math.round(courtTotal / 100 / r.hours),
    courtTotal,
    equipmentTotal,
    gst,
    total: r.total,
    coupon: r.coupon ? { code: r.coupon, discount: r.discount } : null,
    paid: r.paid,
    method,
    methodLabel: '',
    paymentId: newPaymentId(),
    createdAt: Date.parse(r.created_at),
    status: r.status,
  };
  if (r.status === 'cancelled') {
    const at = r.cancelled_at ? Date.parse(r.cancelled_at) : Date.now();
    b.cancelledAt = at;
    b.cancelledBy = r.cancelled_by === 'venue' ? 'venue' : 'player';
    b.cancelReason = b.cancelledBy === 'venue' ? 'venue' : 'changeOfPlans';
    b.refund = refundOf(r.refund_amount ?? 0, r.refund_charge ?? 0, at, method);
  }
  return b;
}

export function refundOf(amount: number, charge: number, at: number, method: PayMethod) {
  const paid = amount + charge;
  return {
    id: newRefundId(),
    amount,
    charge,
    chargePercent: paid ? Math.round((charge / paid) * 100) : 0,
    initiatedAt: at,
    expectedBy: dateKey(addWorkingDays(new Date(at), REFUND_DAYS[method].max)),
  };
}

export type PlaceResult = { booking: Booking } | { problem: 'taken' | 'limit' | 'coupon' | 'window' | 'failed' };

/**
 * Pay → book. Signed-in players' bookings go to the database through `create_booking`, which re-checks the slot,
 * blocks, the daily limit and the coupon. Test sign-ins on the live site keep the booking in this browser (as the app does).
 */
export async function placeBooking(input: NewBooking): Promise<PlaceResult> {
  const user = useSession.getState().user;
  if (!user || !isSynced(user.uid)) return { booking: useBookings.getState().add(input) };
  const profile = useProfileStore.getState().profiles[user.uid];
  const p: NewBookingInput = {
    venue_id: input.venueId,
    sport_code: input.sport,
    court_no: input.court + 1,
    date: input.date,
    start_hour: input.startHour,
    hours: input.hours,
    players: input.players,
    equipment: input.equipment,
    total: input.total,
    discount: input.coupon?.discount ?? 0,
    paid: input.paid,
    coupon: input.coupon?.code ?? null,
    method: input.method,
  };
  try {
    const r = await backend.createBooking(user.uid, p, { name: profile?.fullName ?? user.displayName, mobile: user.phoneNumber });
    if ('problem' in r) return r;
    const booking = useBookings.getState().add(input, r.code);
    void refreshLive(true);
    return { booking };
  } catch {
    return { problem: 'failed' };
  }
}

/** Cancel → refund. The database computes the charge from its own rules; the page showed the same numbers. */
export async function cancelMyBooking(b: Booking, reason: string, preview: { charge: number; refund: number; chargePercent: number }): Promise<Booking | null> {
  const user = useSession.getState().user;
  if (user && isSynced(user.uid) && Number(b.id.slice(3)) >= 30000) {
    const r = await backend.cancelBooking(user.uid, b.id).catch(() => null);
    if (!r) return null;
    const cancelled = useBookings.getState().cancel(b.id, reason, { charge: r.charge, refund: r.refund, chargePercent: b.paid ? Math.round((r.charge / b.paid) * 100) : 0 });
    void refreshLive(true);
    return cancelled ?? null;
  }
  return useBookings.getState().cancel(b.id, reason, preview) ?? null;
}

/** Help centre ticket. Synced players' tickets reach the admin's Support inbox; others stay in this browser. */
export async function raiseTicket(topic: TicketTopic, bookingId: string | null, message: string): Promise<string> {
  const user = useSession.getState().user!;
  const text = bookingId ? `${bookingId}: ${message}` : message;
  if (isSynced(user.uid)) {
    const name = useProfileStore.getState().profiles[user.uid]?.fullName ?? user.displayName ?? '';
    const code = await backend.raiseTicket(user.uid, name, topic, text).catch(() => null);
    if (code) {
      useSupport.getState().add({ id: code, uid: user.uid, topic, bookingId, message, status: 'open', at: Date.now() });
      return code;
    }
  }
  return useSupport.getState().raise({ uid: user.uid, topic, bookingId, message }).id;
}

// ---------------------------------------------------------------- profiles (shared with the app)

const toRow = (id: string, p: Profile): ProfileRow => ({ id, full_name: p.fullName, email: p.email, dob: p.dob, gender: p.gender, sports: p.sports, language: p.language, location_id: p.locationId });
const fromProfileRow = (r: ProfileRow): Profile => ({ fullName: r.full_name, email: r.email, dob: r.dob, gender: r.gender, sports: r.sports, language: r.language, locationId: r.location_id });

let restoring = false;

/** At sign-in: the saved account wins over this browser's copy; a profile only this browser has is uploaded. */
export async function restoreProfile(uid: string): Promise<void> {
  if (!isSynced(uid)) return;
  try {
    const row = await backend.getProfile(uid);
    if (!row) {
      const local = useProfileStore.getState().profiles[uid];
      if (local) await backend.saveProfile(toRow(uid, local));
      return;
    }
    restoring = true;
    useProfileStore.setState((s) => ({ profiles: { ...s.profiles, [uid]: fromProfileRow(row) } }));
    restoring = false;
  } catch {
    // Offline: this browser's copy stays.
  }
}

/** Account deletion on the server: frees upcoming slots, strips name and number from bookings, removes the profile. */
export async function deleteRemoteAccount(uid: string): Promise<void> {
  if (isSynced(uid)) await backend.forgetMe(uid);
}

let started = false;
/** Every later profile change (setup steps, Account edits) is sent up, like the app. */
export function startProfileSync() {
  if (started) return;
  started = true;
  useProfileStore.subscribe((s, prev) => {
    if (restoring) return;
    for (const [uid, p] of Object.entries(s.profiles)) {
      if (p !== prev.profiles[uid] && isSynced(uid)) void backend.saveProfile(toRow(uid, p)).catch(() => undefined);
    }
  });
}

export const liveMode = LIVE ? 'live' : 'demo';
