import { useQuery, useQueryClient } from '@tanstack/react-query';

import { loadEvents } from '@/features/events/load';
import { loadLocations } from '@/features/location/load';
import { loadCatalog } from '@/features/venues/load';
import { db, limit } from '@/lib/supabase';

import type { AdminBooking } from './stats';

export type SportCode = AdminBooking['sport_code'];
export type Court = {
  id: number;
  venue_sport_id: number;
  number: number;
  name: string | null;
  type: 'indoor' | 'outdoor';
  surface: string | null;
  operating_days: number[];
  status: 'active' | 'maintenance' | 'hidden';
  updated_at: string;
};
export type Equipment = { id: number; code: string; name_en: string; price: number; per_player: boolean };
export type PriceRuleRow = { id: number; venue_sport_id: number; label: string; days: number[]; start_hour: number; end_hour: number; price: number; active: boolean; priority: number };
export type BookingRules = {
  location_id: string;
  advance_days: number;
  max_hours_per_day: number;
  hold_minutes: number;
  early_charge_pct: number;
  late_charge_pct: number;
  allow_transfer: boolean;
  boxing_guardian: boolean;
};
export type BlockReason = 'holiday' | 'maintenance' | 'rain' | 'power' | 'event' | 'coaching';
export type Block = {
  id: number;
  venue_id: string;
  sport_code: SportCode | null;
  court_no: number | null;
  date_from: string;
  date_to: string | null;
  start_hour: number | null;
  end_hour: number | null;
  recurrence: 'none' | 'weekly';
  weekday: number | null;
  reason: BlockReason;
  note: string | null;
  refunded_count: number;
  refunded_amount: number;
};
export type BlockInput = Omit<Block, 'id' | 'refunded_count' | 'refunded_amount'>;
export type AdminCoupon = {
  code: string;
  kind: 'percent' | 'flat';
  value: number;
  max_discount: number | null;
  valid_from: string;
  valid_until: string;
  sports: string[] | null;
  location_ids: string[] | null;
  per_user_limit: number | null;
  total_limit: number | null;
  used_count: number;
  active: boolean;
};
export type AdminSport = {
  id: number;
  venue_id: string;
  sport_code: SportCode;
  base_price: number;
  max_players: number;
  min_age: number;
  about_en: string;
  about_ta: string;
  visible: boolean;
  courts: Court[];
  equipment_items: Equipment[];
  price_rules?: PriceRuleRow[];
};
export type AdminVenue = {
  id: string;
  ward_id: string;
  name_en: string;
  name_ta: string;
  address_en: string;
  address_ta: string;
  lat: number | null;
  lng: number | null;
  amenities?: string[];
  /** Google Maps link; missing before database script 0007. */
  map_url?: string | null;
  opens_at: string;
  closes_at: string;
  status: 'draft' | 'active' | 'hidden';
  /** Photos an admin uploaded, cover first. Missing before database script 0005. */
  photo_urls?: string[] | null;
  venue_sports: AdminSport[];
};
export type AdminEvent = {
  id: string;
  location_id: string;
  venue_id: string | null;
  sport_code: SportCode | null;
  title_en: string;
  title_ta: string | null;
  description_en: string | null;
  description_ta: string | null;
  starts_on: string;
  ends_on: string | null;
  start_hour: number | null;
  image_url: string | null;
  /** Venue typed in by hand; needs database script 0015. */
  venue_name?: string | null;
  status: 'draft' | 'published' | 'cancelled';
};
export type AdminTicket = {
  code: string;
  user_id: string;
  customer_name: string | null;
  topic: 'booking' | 'payment' | 'refund' | 'venue' | 'other';
  message: string;
  status: 'open' | 'answered' | 'closed';
  reply: string | null;
  replied_at: string | null;
  created_at: string;
};
export type EventInput = Omit<AdminEvent, 'id'>;
export type Area = { id: string; name_en: string; name_ta: string; status: 'active' | 'soon'; wards: { id: string; number: number }[] };

export const UNIT: Record<SportCode, 'court' | 'table' | 'ring'> = { badminton: 'court', table_tennis: 'table', chess: 'table', boxing: 'ring' };

async function rows<T>(request: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data as T;
}

export const useVenues = () =>
  useQuery({
    queryKey: ['admin', 'venues'],
    queryFn: async () => {
      const read = (select: string) => db().from('venues').select(select).order('name_en').abortSignal(limit());
      const full = await read('*, venue_sports(*, courts(*), equipment_items(*), price_rules(*))');
      // Before database script 0004 there are no price rules to join.
      return rows<AdminVenue[]>(full.error ? read('*, venue_sports(*, courts(*), equipment_items(*))') : Promise.resolve(full));
    },
  });

export const useEvents = () =>
  useQuery({
    queryKey: ['admin', 'events'],
    queryFn: () => rows<AdminEvent[]>(db().from('events').select('*').order('starts_on', { ascending: false }).abortSignal(limit())),
  });

export const useTickets = () =>
  useQuery({
    queryKey: ['admin', 'tickets'],
    queryFn: () => rows<AdminTicket[]>(db().from('support_tickets').select('*').order('created_at', { ascending: false }).limit(200).abortSignal(limit())),
  });

export const useAreas = () =>
  useQuery({
    queryKey: ['admin', 'areas'],
    queryFn: () => rows<Area[]>(db().from('locations').select('id, name_en, name_ta, status, wards(id, number)').order('name_en').abortSignal(limit())),
  });

/** Everything touched since the start of last month: enough for every period on the overview. */
export const useAdminBookings = () =>
  useQuery({
    queryKey: ['admin', 'bookings'],
    queryFn: () => {
      const now = new Date();
      const since = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      return rows<AdminBooking[]>(db().from('bookings').select('*').or(`created_at.gte.${since},cancelled_at.gte.${since},slot_date.gte.${since.slice(0, 10)}`).order('start_hour').limit(1000).abortSignal(limit()));
    },
  });

/** Every booking (confirmed or cancelled) for one day, "yyyy-mm-dd", in time order. */
export const useDayBookings = (day: string) =>
  useQuery({
    queryKey: ['admin', 'day', day],
    queryFn: () => rows<AdminBooking[]>(db().from('bookings').select('*').eq('slot_date', day).order('start_hour').order('court_no').limit(500).abortSignal(limit())),
  });

/** By booking ID (PA-30001 or 30001), mobile number or name. */
export const useFindBooking = (text: string) => {
  const q = text.trim().replace(/[^\p{L}\p{M}\p{N} +-]/gu, '');
  return useQuery({
    queryKey: ['admin', 'find', q],
    enabled: q.length >= 3,
    queryFn: () => {
      const id = /^(?:pa-?)?(\d{5})$/i.exec(q);
      const select = db().from('bookings').select('*');
      const digits = q.replace(/\D/g, '');
      const match = id
        ? select.eq('code', `PA-${id[1]}`)
        : /^[+\d -]+$/.test(q)
          ? select.ilike('customer_mobile', `%${digits}%`)
          : select.ilike('customer_name', `%${q}%`);
      return rows<AdminBooking[]>(match.order('created_at', { ascending: false }).limit(10).abortSignal(limit()));
    },
  });
};

export const useRules = (locationId: string | undefined) =>
  useQuery({
    queryKey: ['admin', 'rules', locationId],
    enabled: !!locationId,
    queryFn: () => rows<BookingRules | null>(db().from('booking_rules').select('*').eq('location_id', locationId!).abortSignal(limit()).maybeSingle()),
  });

export const useBlocks = (venueId: string | undefined) =>
  useQuery({
    queryKey: ['admin', 'blocks', venueId],
    enabled: !!venueId,
    queryFn: () => rows<Block[]>(db().from('blocks').select('*').eq('venue_id', venueId!).order('date_from').abortSignal(limit())),
  });

export const useCoupons = () =>
  useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => rows<AdminCoupon[]>(db().from('coupons').select('*').order('valid_until', { ascending: false }).abortSignal(limit())) });

export const useHasPin = () =>
  useQuery({ queryKey: ['admin', 'pin'], queryFn: () => rows<boolean>(db().rpc('has_admin_pin').abortSignal(limit())) });

/** Everything played, paid or refunded inside the dates. */
export const useReportBookings = (from: string, to: string) =>
  useQuery({
    queryKey: ['admin', 'report', from, to],
    queryFn: () =>
      rows<AdminBooking[]>(
        db().from('bookings').select('*').or(`and(slot_date.gte.${from},slot_date.lte.${to}),and(created_at.gte.${from},created_at.lt.${to}T23:59:59.999Z),and(cancelled_at.gte.${from},cancelled_at.lt.${to}T23:59:59.999Z)`).order('created_at').limit(5000).abortSignal(limit()),
      ),
  });

/** How many bookings a block would cancel, and what refunding them costs (paise). */
export const previewBlock = (input: BlockInput) =>
  rows<{ bookings: number; amount: number }[]>(db().rpc('block_preview', { p: input }).abortSignal(limit())).then((r) => r[0] ?? { bookings: 0, amount: 0 });

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const unique = (name: string, fallback: string) => `${slug(name) || fallback}-${Date.now().toString(36).slice(-4)}`;

/** Writes go straight to the tables; row level security lets only admins through, and logs them. */
export function useAdminWrites() {
  const client = useQueryClient();
  const done = async () => {
    await client.invalidateQueries({ queryKey: ['admin'] });
    await loadCatalog(); // so this phone's customer screens show the change too
    await loadLocations();
  };
  const insert = <T>(table: string, row: object) => rows<T>(db().from(table).insert(row).select().abortSignal(limit()).single());
  const update = (table: string, id: string | number, row: object) =>
    rows<object[]>(db().from(table).update(row).eq('id', id).select().abortSignal(limit())).then((changed) => {
      if (!changed.length) throw new Error('Not allowed'); // RLS hides the row instead of failing
    });

  return {
    async addLocation(name: string, nameTa: string, ward: number) {
      const id = unique(name, 'area');
      await insert('locations', { id, name_en: name, name_ta: nameTa || name, status: 'soon' });
      const wardId = `ward-${ward}-${id}`.slice(0, 60);
      await insert('wards', { id: wardId, location_id: id, number: ward });
      await done();
      return wardId;
    },
    async addVenue(v: { name: string; nameTa: string; wardId: string; address: string; lat: number | null; lng: number | null; mapUrl: string | null; amenities: string[]; opens: number; closes: number; publish: boolean }) {
      const id = unique(v.name, 'venue');
      await insert('venues', {
        id,
        ward_id: v.wardId,
        name_en: v.name,
        name_ta: v.nameTa || v.name,
        address_en: v.address,
        address_ta: v.address,
        lat: v.lat,
        lng: v.lng,
        map_url: v.mapUrl,
        amenities: v.amenities,
        opens_at: `${v.opens}:00`,
        closes_at: `${v.closes}:00`,
        status: v.publish ? 'active' : 'draft',
      });
      await done();
      return id;
    },
    async updateVenue(id: string, v: { name: string; nameTa: string; wardId: string; address: string; lat: number | null; lng: number | null; mapUrl: string | null; amenities: string[]; opens: number; closes: number }) {
      await update('venues', id, { amenities: v.amenities, map_url: v.mapUrl, ward_id: v.wardId, name_en: v.name, name_ta: v.nameTa || v.name, address_en: v.address, address_ta: v.address, lat: v.lat, lng: v.lng, opens_at: `${v.opens}:00`, closes_at: `${v.closes}:00` });
      await done();
    },
    async cancelBooking(code: string, refundPct: number) {
      const r = await rows<{ error?: 'none' | 'wrong' | 'locked'; refund?: number }>(db().rpc('admin_cancel_booking', { p_code: code, p_refund_pct: refundPct }).abortSignal(limit()));
      if (!r.error) await client.invalidateQueries({ queryKey: ['admin'] });
      return r;
    },
    async replyTicket(code: string, reply: string, close: boolean) {
      await rows<unknown>(db().rpc('admin_reply_ticket', { p_code: code, p_reply: reply, p_close: close }).abortSignal(limit()));
      await client.invalidateQueries({ queryKey: ['admin', 'tickets'] });
    },
    async setLocationOpen(id: string, open: boolean) {
      await update('locations', id, { status: open ? 'active' : 'soon' });
      await done();
    },
    async setVenuePhotos(id: string, urls: string[]) {
      await update('venues', id, { photo_urls: urls });
      await done();
    },
    async addEvent(e: EventInput) {
      await insert('events', e);
      await client.invalidateQueries({ queryKey: ['admin', 'events'] });
      await loadEvents();
    },
    async updateEvent(id: string, e: Partial<EventInput>) {
      await update('events', id, e);
      await client.invalidateQueries({ queryKey: ['admin', 'events'] });
      await loadEvents();
    },
    async setEventStatus(id: string, status: AdminEvent['status']) {
      await update('events', id, { status });
      await client.invalidateQueries({ queryKey: ['admin', 'events'] });
      await loadEvents();
    },
    async removeEvent(id: string) {
      const gone = await rows<object[]>(db().from('events').delete().eq('id', id).select().abortSignal(limit()));
      if (!gone.length) throw new Error('Not allowed');
      await client.invalidateQueries({ queryKey: ['admin', 'events'] });
      await loadEvents();
    },
    async setVenueStatus(id: string, status: AdminVenue['status']) {
      await update('venues', id, { status });
      await done();
    },
    /** 'ok' with the photo links to clean up, or why not: 'has_bookings' (hide it instead), 'missing'. */
    async deleteVenue(id: string) {
      const r = await rows<{ ok?: boolean; error?: 'has_bookings' | 'missing'; photos?: string[] }>(db().rpc('admin_delete_venue', { p_id: id }).abortSignal(limit()));
      if (r.ok) await done();
      return r;
    },
    async setCourtStatus(id: number, status: Court['status']) {
      await update('courts', id, { status });
      await done();
    },
    async addCourt(court: Omit<Court, 'id' | 'updated_at'>) {
      await insert('courts', court);
      await done();
    },
    async savePrice(sportId: number, paise: number) {
      await update('venue_sports', sportId, { base_price: paise });
      await done();
    },
    async addPriceRule(rule: Omit<PriceRuleRow, 'id'>) {
      await insert('price_rules', rule);
      await done();
    },
    async setPriceRule(id: number, changes: Partial<Pick<PriceRuleRow, 'active'>>) {
      await update('price_rules', id, changes);
      await done();
    },
    async deletePriceRule(id: number) {
      await rows(db().from('price_rules').delete().eq('id', id).abortSignal(limit()));
      await done();
    },
    async saveRules(locationId: string, r: Omit<BookingRules, 'location_id'>) {
      await rows(db().from('booking_rules').upsert({ location_id: locationId, ...r }).abortSignal(limit()));
      await done();
    },
    async removeBlock(id: number) {
      await rows(db().from('blocks').delete().eq('id', id).abortSignal(limit()));
      await done();
    },
    /** 'ok' with what was refunded, or why not: 'none' (no PIN yet), 'wrong', 'locked'. */
    async blockSlots(input: BlockInput) {
      const r = await rows<{ error?: 'none' | 'wrong' | 'locked'; bookings?: number; amount?: number }>(db().rpc('admin_block_slots', { p: input }).abortSignal(limit()));
      if (!r.error) await done();
      return r;
    },
    async setPin(pin: string, current: string | null) {
      const status = await rows<string>(db().rpc('set_admin_pin', { new_pin: pin, current_pin: current }).abortSignal(limit()));
      await client.invalidateQueries({ queryKey: ['admin', 'pin'] });
      return status;
    },
    async addCoupon(c: Omit<AdminCoupon, 'used_count' | 'active'>) {
      await insert('coupons', c);
      await done();
    },
    async setCoupon(code: string, active: boolean) {
      const changed = await rows<object[]>(db().from('coupons').update({ active }).eq('code', code).select().abortSignal(limit()));
      if (!changed.length) throw new Error('Not allowed');
      await done();
    },
    async saveSport(
      sport: Pick<AdminSport, 'venue_id' | 'sport_code' | 'base_price' | 'max_players' | 'min_age' | 'about_en' | 'about_ta' | 'visible'>,
      existingId: number | undefined,
      added: { name: string; price: number; perPlayer: boolean }[],
      removed: number[],
    ) {
      let id = existingId;
      if (id) await update('venue_sports', id, sport);
      else id = (await insert<{ id: number }>('venue_sports', sport)).id;
      if (removed.length) await rows(db().from('equipment_items').delete().in('id', removed).abortSignal(limit()));
      for (const e of added)
        await insert('equipment_items', { venue_sport_id: id, code: unique(e.name, 'item'), name_en: e.name, name_ta: e.name, price: e.price, per_player: e.perPlayer });
      await done();
    },
  };
}
