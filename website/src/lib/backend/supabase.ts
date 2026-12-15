import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { bookProblem, slugId, type Backend } from './api';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { idToken } from './firebase';
import type { BlockRow, BookingRow, CouponRow, EventRow, LocationRow, NoticeRow, ProfileRow, RulesRow, SlotRow, TicketRow, VenueRow } from './types';

/**
 * The shared Supabase database (same tables, policies and functions as the app: mobile/supabase/migrations).
 * Requests carry the Firebase ID token; row level security checks it (`public.uid()`, `public.is_admin()`).
 */
let client: SupabaseClient | undefined;
const db = () => (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, { accessToken: async () => (await idToken()) ?? '' }));

/** Public reads need no token. */
let anonClient: SupabaseClient | undefined;
const anon = () => (anonClient ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }));

function limit(ms = 8000) {
  const abort = new AbortController();
  setTimeout(() => abort.abort(), ms);
  return abort.signal;
}

type Res = PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
async function rows<T>(request: Res): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data as T;
}
/** Row level security hides rows instead of failing, so an update that changed nothing means "not allowed". */
async function changed(request: Res) {
  const r = await rows<unknown[] | null>(request);
  if (!r || !r.length) throw new Error('Not allowed');
}

const VENUE_SELECT = '*, venue_sports(*, courts(*), equipment_items(*), price_rules(*))';
const BUCKET = 'venue-media';
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const supabaseBackend: Backend = {
  mode: 'live',

  venues: () => rows<VenueRow[]>(anon().from('venues').select(VENUE_SELECT).abortSignal(limit())),
  locations: () => rows<LocationRow[]>(anon().from('locations').select('id, name_en, name_ta, city, status, wards(id, number)').abortSignal(limit())),
  rules: (locationId) => rows<RulesRow | null>(anon().from('booking_rules').select('*').eq('location_id', locationId).abortSignal(limit()).maybeSingle()),
  coupons: () => rows<CouponRow[]>(anon().from('coupons').select('*').abortSignal(limit())),
  bookedSlots: () => rows<SlotRow[]>(anon().rpc('booked_slots').abortSignal(limit())),
  blockedSlots: () => rows(anon().rpc('blocked_slots').abortSignal(limit())),
  events: () => rows<EventRow[]>(anon().from('events').select('*').eq('status', 'published').order('starts_on').abortSignal(limit())),

  getProfile: (uid) => rows<ProfileRow | null>(db().from('profiles').select('*').eq('id', uid).abortSignal(limit()).maybeSingle()),
  async saveProfile(row) {
    await rows(db().from('profiles').upsert(row).abortSignal(limit()));
  },
  async forgetMe(uid) {
    const forgot = await db().rpc('forget_me').abortSignal(limit());
    if (forgot.error && forgot.error.code !== 'PGRST202') throw new Error(forgot.error.message);
    await rows(db().from('profiles').delete().eq('id', uid).abortSignal(limit()));
  },
  async createBooking(_uid, p, who) {
    // Test phone sign-ins have no phone number in their token; the database uses this one only then (same as the app).
    const { data, error } = await db().rpc('create_booking', { p: { ...p, mobile: who.mobile ?? undefined } }).abortSignal(limit());
    if (error) return bookProblem(error.code, error.message);
    return { code: data as string };
  },
  async cancelBooking(uid, code) {
    const { error } = await db().rpc('cancel_booking', { p_code: code }).abortSignal(limit());
    if (error) return null;
    const row = await rows<BookingRow | null>(db().from('bookings').select('*').eq('code', code).eq('user_id', uid).abortSignal(limit()).maybeSingle());
    return { refund: row?.refund_amount ?? 0, charge: row?.refund_charge ?? 0 };
  },
  // Admins can read every booking and ticket, so a player's own lists always filter by their id.
  myBookings: (uid) => rows<BookingRow[]>(db().from('bookings').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(200).abortSignal(limit())),
  async raiseTicket(uid, name, topic, message) {
    const row = await rows<{ code: string }>(db().from('support_tickets').insert({ user_id: uid, customer_name: name, topic, message }).select('code').abortSignal(limit()).single());
    return row.code;
  },
  myTickets: (uid) => rows<TicketRow[]>(db().from('support_tickets').select('*').eq('user_id', uid).order('created_at', { ascending: false }).abortSignal(limit())),
  myNotices: (uid) => rows<NoticeRow[]>(db().from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50).abortSignal(limit())),
  async isAdmin() {
    const { data, error } = await db().rpc('is_admin').abortSignal(limit());
    return !error && data === true;
  },

  adminVenues: () => rows<VenueRow[]>(db().from('venues').select(VENUE_SELECT).order('name_en').abortSignal(limit())),
  adminLocations: () => rows<LocationRow[]>(db().from('locations').select('id, name_en, name_ta, city, status, wards(id, number)').order('name_en').abortSignal(limit())),
  adminBookings: (since) =>
    rows<BookingRow[]>(db().from('bookings').select('*').or(`created_at.gte.${since},cancelled_at.gte.${since},slot_date.gte.${since}`).order('start_hour').limit(2000).abortSignal(limit())),
  findBookings(text) {
    const q = text.trim().replace(/[^\p{L}\p{M}\p{N} +-]/gu, '');
    const id = /^(?:pa-?)?(\d{5})$/i.exec(q);
    const select = db().from('bookings').select('*');
    const digits = q.replace(/\D/g, '');
    const match = id ? select.eq('code', `PA-${id[1]}`) : /^[+\d -]+$/.test(q) ? select.ilike('customer_mobile', `%${digits}%`) : select.ilike('customer_name', `%${q}%`);
    return rows<BookingRow[]>(match.order('created_at', { ascending: false }).limit(20).abortSignal(limit()));
  },
  reportBookings: (from, to) =>
    rows<BookingRow[]>(
      db()
        .from('bookings')
        .select('*')
        .or(`and(slot_date.gte.${from},slot_date.lte.${to}),and(created_at.gte.${from},created_at.lt.${to}T23:59:59.999Z),and(cancelled_at.gte.${from},cancelled_at.lt.${to}T23:59:59.999Z)`)
        .order('created_at')
        .limit(5000)
        .abortSignal(limit()),
    ),
  adminCancelBooking: (code, refundPct) => rows(db().rpc('admin_cancel_booking', { p_code: code, p_refund_pct: refundPct }).abortSignal(limit())),

  async addLocation(name, nameTa, ward) {
    const id = slugId(name, 'area');
    await rows(
      db()
        .from('locations')
        .insert({ id, name_en: name, name_ta: nameTa || name, status: 'soon' })
        .abortSignal(limit()),
    );
    const wardId = `ward-${ward}-${id}`.slice(0, 60);
    await rows(db().from('wards').insert({ id: wardId, location_id: id, number: ward }).abortSignal(limit()));
    return id;
  },
  setLocationOpen: (id, open) =>
    changed(
      db()
        .from('locations')
        .update({ status: open ? 'active' : 'soon' })
        .eq('id', id)
        .select()
        .abortSignal(limit()),
    ),
  async addVenue(v, publish) {
    const id = slugId(v.name, 'venue');
    await rows(
      db()
        .from('venues')
        .insert({ id, ...venueColumns(v), status: publish ? 'active' : 'draft' })
        .abortSignal(limit()),
    );
    return id;
  },
  updateVenue: (id, v) => changed(db().from('venues').update(venueColumns(v)).eq('id', id).select().abortSignal(limit())),
  setVenueStatus: (id, status) => changed(db().from('venues').update({ status }).eq('id', id).select().abortSignal(limit())),
  async deleteVenue(id) {
    const r = await rows<{ ok?: boolean; error?: 'has_bookings' | 'missing'; photos?: string[] }>(db().rpc('admin_delete_venue', { p_id: id }).abortSignal(limit()));
    // Same as the app: then remove its photos from storage (a leftover file is harmless, so that step can't fail the delete).
    const paths = (r.photos ?? []).map((u) => u.indexOf(`/${BUCKET}/`) >= 0 && decodeURIComponent(u.slice(u.indexOf(`/${BUCKET}/`) + BUCKET.length + 2))).filter((p): p is string => !!p);
    if (paths.length) await db().storage.from(BUCKET).remove(paths).catch(() => undefined);
    return { ok: r.ok, error: r.error };
  },
  setVenuePhotos: (id, urls) => changed(db().from('venues').update({ photo_urls: urls }).eq('id', id).select().abortSignal(limit())),
  async uploadPhoto(venueId, file) {
    if (file.size > 5 * 1024 * 1024) throw new Error('That photo is larger than 5 MB.');
    const mime = EXT[file.type] ? file.type : 'image/jpeg';
    const path = `${venueId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[mime]}`;
    const { error } = await db().storage.from(BUCKET).upload(path, file, { contentType: mime });
    if (error) throw new Error(error.message);
    return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  },
  async saveSport(sport, existingId, added, removed) {
    let id = existingId;
    if (id) await changed(db().from('venue_sports').update(sport).eq('id', id).select().abortSignal(limit()));
    else id = (await rows<{ id: number }>(db().from('venue_sports').insert(sport).select('id').abortSignal(limit()).single())).id;
    if (removed.length) await rows(db().from('equipment_items').delete().in('id', removed).abortSignal(limit()));
    for (const e of added)
      await rows(
        db()
          .from('equipment_items')
          .insert({ venue_sport_id: id, code: slugId(e.name, 'item'), name_en: e.name, name_ta: e.name, price: e.price, per_player: e.perPlayer })
          .abortSignal(limit()),
      );
    return id;
  },
  async addCourt(court) {
    await rows(db().from('courts').insert(court).abortSignal(limit()));
  },
  setCourtStatus: (id, status) => changed(db().from('courts').update({ status }).eq('id', id).select().abortSignal(limit())),
  savePrice: (sportId, paise) => changed(db().from('venue_sports').update({ base_price: paise }).eq('id', sportId).select().abortSignal(limit())),
  async addPriceRule(rule) {
    await rows(db().from('price_rules').insert(rule).abortSignal(limit()));
  },
  setPriceRule: (id, changes) => changed(db().from('price_rules').update(changes).eq('id', id).select().abortSignal(limit())),
  async deletePriceRule(id) {
    await rows(db().from('price_rules').delete().eq('id', id).abortSignal(limit()));
  },
  adminRules: (locationId) => rows<RulesRow | null>(db().from('booking_rules').select('*').eq('location_id', locationId).abortSignal(limit()).maybeSingle()),
  async saveRules(r) {
    await rows(db().from('booking_rules').upsert(r).abortSignal(limit()));
  },
  blocks: (venueId) => rows<BlockRow[]>(db().from('blocks').select('*').eq('venue_id', venueId).order('date_from').abortSignal(limit())),
  async blockPreview(input) {
    const r = await rows<{ bookings: number; amount: number }[]>(db().rpc('block_preview', { p: input }).abortSignal(limit()));
    return r[0] ? { bookings: r[0].bookings, amount: Number(r[0].amount) } : { bookings: 0, amount: 0 };
  },
  blockSlots: (input) => rows(db().rpc('admin_block_slots', { p: input }).abortSignal(limit())),
  async removeBlock(id) {
    await rows(db().from('blocks').delete().eq('id', id).abortSignal(limit()));
  },
  adminCoupons: () => rows<CouponRow[]>(db().from('coupons').select('*').order('valid_until', { ascending: false }).abortSignal(limit())),
  async addCoupon(c) {
    await rows(db().from('coupons').insert(c).abortSignal(limit()));
  },
  setCoupon: (code, active) => changed(db().from('coupons').update({ active }).eq('code', code).select().abortSignal(limit())),
  adminEvents: () => rows<EventRow[]>(db().from('events').select('*').order('starts_on', { ascending: false }).abortSignal(limit())),
  async addEvent(e) {
    await rows(db().from('events').insert(e).abortSignal(limit()));
  },
  updateEvent: (id, e) => changed(db().from('events').update(e).eq('id', id).select().abortSignal(limit())),
  async removeEvent(id) {
    // Same as the app: delete the event, then its photo from storage (a leftover file is harmless, so that step can't fail the delete).
    const gone = await rows<{ image_url: string | null }[] | null>(db().from('events').delete().eq('id', id).select('image_url').abortSignal(limit()));
    if (!gone?.length) throw new Error('Not allowed');
    const url = gone[0].image_url;
    const at = url ? url.indexOf(`/${BUCKET}/`) : -1;
    if (url && at >= 0)
      await db()
        .storage.from(BUCKET)
        .remove([decodeURIComponent(url.slice(at + BUCKET.length + 2))])
        .catch(() => undefined);
  },
  tickets: () => rows<TicketRow[]>(db().from('support_tickets').select('*').order('created_at', { ascending: false }).limit(200).abortSignal(limit())),
  async replyTicket(code, reply, close) {
    await rows(db().rpc('admin_reply_ticket', { p_code: code, p_reply: reply, p_close: close }).abortSignal(limit()));
  },
  audit: () => rows(db().from('audit_log').select('id, actor_id, action, entity, entity_id, created_at').order('created_at', { ascending: false }).limit(100).abortSignal(limit())),
};

function venueColumns(v: Parameters<Backend['addVenue']>[0]) {
  return {
    ward_id: v.wardId,
    name_en: v.name,
    name_ta: v.nameTa || v.name,
    address_en: v.address,
    address_ta: v.address,
    lat: v.lat,
    lng: v.lng,
    map_url: v.mapUrl,
    phone: v.phone,
    amenities: v.amenities,
    indoor: v.indoor,
    opens_at: `${v.opens}:00`,
    closes_at: `${v.closes}:00`,
  };
}

export type { BookingRow };
