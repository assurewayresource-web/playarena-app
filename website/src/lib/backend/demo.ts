import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { BUNDLED_LOCATIONS, BUNDLED_WARDS } from '@/lib/location/catalog';
import { BUNDLED_VENUES } from '@/lib/venues/catalog';

import { slugId, type Backend } from './api';
import { DEMO_ADMIN_EMAIL } from './config';
import type {
  AuditRow,
  BlockInput,
  BlockRow,
  BookingRow,
  CouponRow,
  EventRow,
  LocationRow,
  NoticeRow,
  ProfileRow,
  RulesRow,
  TicketRow,
  VenueRow,
} from './types';

/**
 * DEMO BACKEND: the shared database's tables and functions, kept in this browser, used when website/.env.local has no
 * Supabase keys. Every rule here copies the SQL in mobile/supabase/migrations (create_booking, cancel_booking,
 * admin_block_slots, admin_cancel_booking, admin_reply_ticket, check_pin …), so pages behave the same in both modes.
 */
type Db = {
  version: number;
  venues: VenueRow[];
  locations: LocationRow[];
  rules: RulesRow[];
  coupons: CouponRow[];
  redemptions: { coupon_code: string; user_id: string; booking_code: string }[];
  bookings: BookingRow[];
  /** "venue|sport|court|date|hour" → booking code. The key is what makes double booking impossible. */
  slots: Record<string, string>;
  blocks: BlockRow[];
  events: EventRow[];
  tickets: TicketRow[];
  notices: NoticeRow[];
  profiles: ProfileRow[];
  admins: string[];
  audit: AuditRow[];
  seq: { booking: number; ticket: number; id: number };
};

const SEED_VERSION = 1;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const isoWeekday = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() || 7;
};

function seed(): Db {
  let id = 1;
  const venues: VenueRow[] = BUNDLED_VENUES.map((v) => ({
    id: v.id,
    ward_id: v.wardId,
    name_en: v.nameEn,
    name_ta: v.nameTa,
    address_en: v.addressEn,
    address_ta: v.addressTa,
    lat: v.lat,
    lng: v.lng,
    indoor: v.indoor,
    opens_at: `${String(v.opens).padStart(2, '0')}:00`,
    closes_at: `${String(v.closes).padStart(2, '0')}:00`,
    amenities: v.amenities,
    rating_avg: v.rating,
    rating_count: v.ratingCount,
    phone: null,
    photo_urls: [],
    map_url: null,
    status: 'active',
    venue_sports: v.sports.map((s) => {
      const sid = id++;
      return {
        id: sid,
        venue_id: v.id,
        sport_code: s.code,
        base_price: s.price * 100,
        max_players: s.maxPlayers,
        min_age: s.minAge,
        about_en: s.aboutEn,
        about_ta: s.aboutTa,
        included: s.included,
        visible: true,
        courts: Array.from({ length: s.units }, (_, i) => ({
          id: id++,
          venue_sport_id: sid,
          number: i + 1,
          name: null,
          type: v.indoor ? 'indoor' : 'outdoor',
          surface: null,
          operating_days: [1, 2, 3, 4, 5, 6, 7],
          status: 'active',
        })),
        equipment_items: s.equipment.map((e) => ({ id: id++, venue_sport_id: sid, code: e.id, name_en: e.nameEn, name_ta: e.nameTa, price: e.price * 100, per_player: e.perPlayer })),
        price_rules: [],
      };
    }),
  }));
  const locations: LocationRow[] = BUNDLED_LOCATIONS.map((l) => ({
    id: l.id,
    name_en: l.nameEn,
    name_ta: l.nameTa,
    status: l.id === 'ambattur' ? 'active' : 'soon',
    wards: BUNDLED_WARDS.filter((w) => w.locationId === l.id).map((w) => ({ id: w.id, number: w.number })),
  }));
  const t = today();
  const coupon = (c: Partial<CouponRow> & Pick<CouponRow, 'code' | 'kind' | 'value'>): CouponRow => ({
    max_discount: null,
    valid_from: '2026-12-01',
    valid_until: '2027-01-31',
    sports: null,
    location_ids: null,
    per_user_limit: null,
    total_limit: null,
    used_count: 0,
    active: true,
    window_from: null,
    window_to: null,
    days: null,
    min_hours: null,
    min_court: null,
    first_bookings: null,
    ...c,
  });
  // Same rows as migration 0004 (coupons) and 0008 (events, for the venues the website ships with).
  const events: EventRow[] = [
    ['ward-89-indoor-stadium', 'badminton', 'Ward 89 Badminton Open', 'வார்டு 89 இறகுப்பந்துப் போட்டி', 6],
    ['ambattur-sports-complex', 'chess', 'Junior Chess Day', 'இளையோர் சதுரங்க நாள்', 13],
    ['ambattur-sports-complex', 'table_tennis', 'Table Tennis Doubles League', 'மேசைப்பந்து இரட்டையர் தொடர்', 20],
  ].map(([venue, sport, en, ta, days]) => ({
    id: `evt-${venue}-${days}`,
    location_id: 'ambattur',
    venue_id: venue as string,
    sport_code: sport as EventRow['sport_code'],
    title_en: en as string,
    title_ta: ta as string,
    description_en: null,
    description_ta: null,
    starts_on: addDays(t, days as number),
    ends_on: null,
    start_hour: 9,
    image_url: null,
    status: 'published',
  }));
  return {
    version: SEED_VERSION,
    venues,
    locations,
    rules: [{ location_id: 'ambattur', advance_days: 14, max_hours_per_day: 3, hold_minutes: 10, early_charge_pct: 10, late_charge_pct: 50, allow_transfer: false, boxing_guardian: true }],
    coupons: [
      coupon({ code: 'PLAY10', kind: 'percent', value: 10, max_discount: 10000, first_bookings: 3 }),
      coupon({ code: 'EARLY15', kind: 'percent', value: 15, valid_until: '2027-01-15', window_from: 9, window_to: 11, days: 'weekdays' }),
      coupon({ code: 'DUO40', kind: 'flat', value: 4000, min_hours: 2, min_court: 40000 }),
      coupon({ code: 'WEEKEND20', kind: 'percent', value: 20, window_from: 9, window_to: 12, days: 'weekends' }),
    ],
    redemptions: [],
    bookings: [],
    slots: {},
    blocks: [],
    events,
    tickets: [],
    notices: [],
    profiles: [],
    admins: [DEMO_ADMIN_EMAIL],
    audit: [],
    seq: { booking: 30000, ticket: 1043, id: 1000 },
  };
}

export const useDemoDb = create<Db & { reset: () => void }>()(
  persist((set) => ({ ...seed(), reset: () => set(seed()) }), {
    name: 'playarena.web.demodb',
    storage: createJSONStorage(() => localStorage),
    version: SEED_VERSION,
    migrate: () => seed(),
    partialize: (s) => {
      const { reset: _reset, ...db } = s;
      void _reset;
      return db;
    },
  }),
);

const get = () => useDemoDb.getState();
const put = (patch: Partial<Db>) => useDemoDb.setState(patch);
const clone = <T>(v: T): T => structuredClone(v);
const nextId = () => {
  const seq = { ...get().seq, id: get().seq.id + 1 };
  put({ seq });
  return seq.id;
};
const slotKey = (v: string, s: string, c: number, d: string, h: number) => `${v}|${s}|${c}|${d}|${h}`;
const locationOfVenue = (venueId: string) => {
  const v = get().venues.find((x) => x.id === venueId);
  return get().locations.find((l) => l.wards.some((w) => w.id === v?.ward_id))?.id;
};
const rulesFor = (venueId: string) => get().rules.find((r) => r.location_id === locationOfVenue(venueId)) ?? get().rules[0];
const audit = (actor: string, action: string, entity: string, entityId: string) =>
  put({ audit: [{ id: nextId(), actor_id: actor, action, entity, entity_id: entityId, created_at: new Date().toISOString() }, ...get().audit].slice(0, 300) });

/** Same rule as the database's `block_covers`. */
function covers(b: Pick<BlockRow, 'sport_code' | 'court_no' | 'date_from' | 'date_to' | 'start_hour' | 'end_hour' | 'recurrence' | 'weekday'>, sport: string, court: number, date: string, hour: number) {
  if (b.sport_code && b.sport_code !== sport) return false;
  if (b.court_no && b.court_no !== court) return false;
  if (b.start_hour !== null && (hour < b.start_hour || hour >= (b.end_hour ?? 24))) return false;
  if (b.recurrence === 'weekly') return date >= b.date_from && (!b.date_to || date <= b.date_to) && isoWeekday(date) === b.weekday;
  return date >= b.date_from && date <= (b.date_to ?? b.date_from);
}

/** Confirmed future bookings a block would cancel (`block_hits`). */
function blockHits(p: BlockInput) {
  const now = new Date();
  const t = today();
  return get().bookings.filter((b) => {
    if (b.status !== 'confirmed' || b.venue_id !== p.venue_id) return false;
    for (let h = b.start_hour; h < b.start_hour + b.hours; h++) {
      const future = b.slot_date > t || (b.slot_date === t && h > now.getHours());
      if (future && covers(p, b.sport_code, b.court_no, b.slot_date, h)) return true;
    }
    return false;
  });
}

/** Cancels bookings on the venue's side with a refund, frees their slots and coupon uses, and tells each player. */
function venueCancel(codes: string[], refundPct: number) {
  const at = new Date().toISOString();
  const slots = Object.fromEntries(Object.entries(get().slots).filter(([, code]) => !codes.includes(code)));
  const gone = get().redemptions.filter((r) => codes.includes(r.booking_code));
  const notices: NoticeRow[] = [];
  const bookings = get().bookings.map((b) => {
    if (!codes.includes(b.code)) return b;
    const refund = Math.round((b.paid * refundPct) / 100);
    notices.push({ id: nextId(), user_id: b.user_id, kind: 'booking_cancelled', booking_code: b.code, ticket_code: null, data: { refund, paid: b.paid }, created_at: at });
    return { ...b, status: 'cancelled' as const, cancelled_by: 'venue' as const, cancelled_at: at, refund_amount: refund, refund_charge: b.paid - refund };
  });
  put({
    bookings,
    slots,
    notices: [...notices, ...get().notices],
    redemptions: get().redemptions.filter((r) => !codes.includes(r.booking_code)),
    coupons: get().coupons.map((c) => ({ ...c, used_count: Math.max(0, c.used_count - gone.filter((r) => r.coupon_code === c.code).length) })),
  });
}

/** Who is acting in the admin pages; set by the admin layout. The database reads it from the Firebase token instead. */
let actor = 'demo-admin';
export const setDemoActor = (uid: string) => {
  actor = uid;
};

const wait = <T>(v: T, ms = 120): Promise<T> => new Promise((r) => setTimeout(() => r(clone(v)), ms));

export const demoBackend: Backend = {
  mode: 'demo',

  venues: () => wait(get().venues.filter((v) => v.status === 'active').map((v) => ({ ...v, venue_sports: v.venue_sports.filter((s) => s.visible).map((s) => ({ ...s, price_rules: s.price_rules.filter((r) => r.active) })) }))),
  locations: () => wait(get().locations),
  rules: (locationId) => wait(get().rules.find((r) => r.location_id === locationId) ?? null),
  coupons: () => wait(get().coupons.filter((c) => c.active)),
  bookedSlots: () =>
    wait(
      Object.keys(get().slots)
        .map((k) => k.split('|'))
        .filter(([, , , d]) => d >= today())
        .map(([venue_id, sport_code, court, slot_date, hour]) => ({ venue_id, sport_code, court_no: Number(court), slot_date, hour: Number(hour) })),
    ),
  blockedSlots: () =>
    wait(
      get()
        .blocks.filter((b) => (b.date_to ?? (b.recurrence === 'weekly' ? '9999-12-31' : b.date_from)) >= today())
        .map(({ venue_id, sport_code, court_no, date_from, date_to, start_hour, end_hour, recurrence, weekday }) => ({ venue_id, sport_code, court_no, date_from, date_to, start_hour, end_hour, recurrence, weekday })),
    ),
  events: () => wait(get().events.filter((e) => e.status === 'published' && (e.ends_on ?? e.starts_on) >= today()).sort((a, b) => a.starts_on.localeCompare(b.starts_on))),

  getProfile: (uid) => wait(get().profiles.find((p) => p.id === uid) ?? null),
  async saveProfile(row) {
    put({ profiles: [...get().profiles.filter((p) => p.id !== row.id), row] });
  },
  async forgetMe(uid) {
    const mine = new Set(get().bookings.filter((b) => b.user_id === uid && b.slot_date >= today()).map((b) => b.code));
    put({
      slots: Object.fromEntries(Object.entries(get().slots).filter(([, code]) => !mine.has(code))),
      bookings: get().bookings.map((b) => (b.user_id === uid ? { ...b, customer_name: null, customer_mobile: null } : b)),
      profiles: get().profiles.filter((p) => p.id !== uid),
    });
  },

  async createBooking(uid, p, who) {
    await wait(null, 300);
    const t = today();
    const rules = rulesFor(p.venue_id);
    if (p.date < t || p.date > addDays(t, rules.advance_days - 1)) return { problem: 'window' };
    const venue = get().venues.find((v) => v.id === p.venue_id);
    const sport = venue?.venue_sports.find((s) => s.sport_code === p.sport_code);
    const court = sport?.courts.find((c) => c.number === p.court_no);
    if (
      !venue ||
      venue.status === 'hidden' ||
      !court ||
      court.status !== 'active' ||
      !court.operating_days.includes(isoWeekday(p.date)) ||
      p.start_hour < parseInt(venue.opens_at, 10) ||
      p.start_hour + p.hours > parseInt(venue.closes_at, 10)
    )
      return { problem: 'taken' };
    const hours = Array.from({ length: p.hours }, (_, i) => p.start_hour + i);
    if (hours.some((h) => get().blocks.some((b) => b.venue_id === p.venue_id && covers(b, p.sport_code, p.court_no, p.date, h)))) return { problem: 'taken' };
    if (hours.some((h) => get().slots[slotKey(p.venue_id, p.sport_code, p.court_no, p.date, h)])) return { problem: 'taken' };
    const used = get().bookings.filter((b) => b.user_id === uid && b.slot_date === p.date && b.status === 'confirmed').reduce((n, b) => n + b.hours, 0);
    if (used + p.hours > rules.max_hours_per_day) return { problem: 'limit' };

    const coupon = p.coupon ? get().coupons.find((c) => c.code === p.coupon!.toUpperCase()) : undefined;
    if (p.coupon) {
      const mine = get().redemptions.filter((r) => r.coupon_code === coupon?.code && r.user_id === uid).length;
      if (!coupon || !coupon.active || t < coupon.valid_from || t > coupon.valid_until || (coupon.total_limit && coupon.used_count >= coupon.total_limit) || (coupon.per_user_limit && mine >= coupon.per_user_limit))
        return { problem: 'coupon' };
    }
    const seq = get().seq.booking + 1;
    const code = `PA-${seq}`;
    const row: BookingRow = {
      code,
      user_id: uid,
      customer_name: who.name,
      customer_mobile: who.mobile,
      venue_id: p.venue_id,
      sport_code: p.sport_code,
      court_no: p.court_no,
      slot_date: p.date,
      start_hour: p.start_hour,
      hours: p.hours,
      players: p.players,
      equipment: p.equipment,
      total: p.total,
      discount: p.discount,
      paid: p.paid,
      coupon: coupon?.code ?? null,
      method: p.method,
      status: 'confirmed',
      refund_amount: null,
      refund_charge: null,
      cancelled_by: null,
      cancelled_at: null,
      created_at: new Date().toISOString(),
    };
    const slots = { ...get().slots };
    for (const h of hours) slots[slotKey(p.venue_id, p.sport_code, p.court_no, p.date, h)] = code;
    put({
      seq: { ...get().seq, booking: seq },
      bookings: [row, ...get().bookings],
      slots,
      ...(coupon
        ? {
            coupons: get().coupons.map((c) => (c.code === coupon.code ? { ...c, used_count: c.used_count + 1 } : c)),
            redemptions: [...get().redemptions, { coupon_code: coupon.code, user_id: uid, booking_code: code }],
          }
        : {}),
    });
    return { code };
  },

  async cancelBooking(uid, code) {
    const b = get().bookings.find((x) => x.code === code && x.user_id === uid && x.status === 'confirmed');
    if (!b) return null;
    const [y, m, d] = b.slot_date.split('-').map(Number);
    const notice = (new Date(y, m - 1, d, b.start_hour).getTime() - Date.now()) / 3_600_000;
    if (notice < 6) return null;
    const rules = rulesFor(b.venue_id);
    const pct = notice >= 24 ? rules.early_charge_pct : rules.late_charge_pct;
    const charge = Math.round((b.paid * pct) / 10000) * 100;
    const gone = get().redemptions.filter((r) => r.booking_code === code);
    put({
      bookings: get().bookings.map((x) =>
        x.code === code ? { ...x, status: 'cancelled', cancelled_by: 'player', cancelled_at: new Date().toISOString(), refund_charge: charge, refund_amount: b.paid - charge } : x,
      ),
      slots: Object.fromEntries(Object.entries(get().slots).filter(([, c]) => c !== code)),
      redemptions: get().redemptions.filter((r) => r.booking_code !== code),
      coupons: get().coupons.map((c) => (gone.some((r) => r.coupon_code === c.code) ? { ...c, used_count: Math.max(0, c.used_count - 1) } : c)),
    });
    return { refund: b.paid - charge, charge };
  },
  myBookings: (uid) => wait(get().bookings.filter((b) => b.user_id === uid)),
  async raiseTicket(uid, name, topic, message) {
    const seq = get().seq.ticket;
    const code = `TCK-${seq}`;
    put({
      seq: { ...get().seq, ticket: seq + 1 },
      tickets: [{ code, user_id: uid, customer_name: name, topic, message, status: 'open', reply: null, replied_at: null, created_at: new Date().toISOString() }, ...get().tickets],
    });
    return code;
  },
  myTickets: (uid) => wait(get().tickets.filter((t) => t.user_id === uid)),
  myNotices: (uid) => wait(get().notices.filter((n) => n.user_id === uid)),
  // Demo admins: admin@playarena.demo (Google) or the test admin phone +91 9000000000, as with the real database.
  isAdmin: (uid, email) => wait(uid === 'mock-+919000000000' || (!!email && get().admins.includes(email.toLowerCase()))),

  adminVenues: () => wait([...get().venues].sort((a, b) => a.name_en.localeCompare(b.name_en))),
  adminLocations: () => wait([...get().locations].sort((a, b) => a.name_en.localeCompare(b.name_en))),
  adminBookings: (since) => wait(get().bookings.filter((b) => b.created_at >= since || (b.cancelled_at ?? '') >= since || b.slot_date >= since)),
  findBookings(text) {
    const q = text.trim().toLowerCase();
    const id = /^(?:pa-?)?(\d{5})$/i.exec(q);
    const digits = q.replace(/\D/g, '');
    return wait(
      get()
        .bookings.filter((b) =>
          id ? b.code === `PA-${id[1]}` : /^[+\d -]+$/.test(q) ? (b.customer_mobile ?? '').replace(/\D/g, '').includes(digits) : (b.customer_name ?? '').toLowerCase().includes(q),
        )
        .slice(0, 20),
    );
  },
  reportBookings: (from, to) =>
    wait(
      get().bookings.filter(
        (b) =>
          (b.slot_date >= from && b.slot_date <= to) ||
          (b.created_at.slice(0, 10) >= from && b.created_at.slice(0, 10) <= to) ||
          (b.cancelled_at && b.cancelled_at.slice(0, 10) >= from && b.cancelled_at.slice(0, 10) <= to),
      ),
    ),
  // No admin PIN any more (database script 0016): any admin can cancel and block.
  async adminCancelBooking(code, refundPct) {
    const b = get().bookings.find((x) => x.code === code && x.status === 'confirmed');
    if (!b) throw new Error('no such booking');
    venueCancel([code], refundPct);
    audit(actor, 'cancel_booking', 'bookings', code);
    return { refund: Math.round((b.paid * refundPct) / 100) };
  },

  async addLocation(name, nameTa, ward) {
    const id = slugId(name, 'area');
    put({ locations: [...get().locations, { id, name_en: name, name_ta: nameTa || name, status: 'soon', wards: [{ id: `ward-${ward}-${id}`.slice(0, 60), number: ward }] }] });
    audit(actor, 'insert', 'locations', id);
    return id;
  },
  async setLocationOpen(id, open) {
    put({ locations: get().locations.map((l) => (l.id === id ? { ...l, status: open ? 'active' : 'soon' } : l)) });
    audit(actor, 'update', 'locations', id);
  },
  async addVenue(v, publish) {
    const id = slugId(v.name, 'venue');
    put({
      venues: [
        ...get().venues,
        {
          id,
          ward_id: v.wardId,
          name_en: v.name,
          name_ta: v.nameTa || v.name,
          address_en: v.address,
          address_ta: v.address,
          lat: v.lat,
          lng: v.lng,
          indoor: v.indoor,
          opens_at: `${v.opens}:00`,
          closes_at: `${v.closes}:00`,
          amenities: v.amenities,
          rating_avg: null,
          rating_count: null,
          phone: v.phone,
          photo_urls: [],
          map_url: v.mapUrl,
          status: publish ? 'active' : 'draft',
          venue_sports: [],
        },
      ],
    });
    audit(actor, 'insert', 'venues', id);
    return id;
  },
  async updateVenue(id, v) {
    put({
      venues: get().venues.map((x) =>
        x.id === id
          ? { ...x, ward_id: v.wardId, name_en: v.name, name_ta: v.nameTa || v.name, address_en: v.address, address_ta: v.address, lat: v.lat, lng: v.lng, map_url: v.mapUrl, phone: v.phone, amenities: v.amenities, indoor: v.indoor, opens_at: `${v.opens}:00`, closes_at: `${v.closes}:00` }
          : x,
      ),
    });
    audit(actor, 'update', 'venues', id);
  },
  async setVenueStatus(id, status) {
    put({ venues: get().venues.map((x) => (x.id === id ? { ...x, status } : x)) });
    audit(actor, 'update', 'venues', id);
  },
  async deleteVenue(id) {
    // Same rules as script 0017.
    if (!get().venues.some((v) => v.id === id)) return { error: 'missing' };
    if (get().bookings.some((b) => b.venue_id === id)) return { error: 'has_bookings' };
    put({
      venues: get().venues.filter((v) => v.id !== id),
      blocks: get().blocks.filter((b) => b.venue_id !== id),
      events: get().events.map((e) => (e.venue_id === id ? { ...e, venue_id: null } : e)),
    });
    audit(actor, 'delete', 'venues', id);
    return { ok: true };
  },
  async setVenuePhotos(id, urls) {
    put({ venues: get().venues.map((x) => (x.id === id ? { ...x, photo_urls: urls } : x)) });
  },
  uploadPhoto(_venueId, file) {
    // The demo keeps a small copy of the picture in this browser instead of the `venue-media` bucket.
    return new Promise((resolve, reject) => {
      if (file.size > 5 * 1024 * 1024) return reject(new Error('That photo is larger than 5 MB.'));
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 960 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(img.src);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => reject(new Error('That file is not a picture.'));
      img.src = URL.createObjectURL(file);
    });
  },
  async saveSport(sport, existingId, added, removed) {
    const id = existingId ?? nextId();
    const mapSports = (v: VenueRow): VenueRow => {
      if (v.id !== sport.venue_id) return v;
      const current = v.venue_sports.find((s) => s.id === id);
      const equipment = [
        ...(current?.equipment_items ?? []).filter((e) => !removed.includes(e.id)),
        ...added.map((e) => ({ id: nextId(), venue_sport_id: id, code: slugId(e.name, 'item'), name_en: e.name, name_ta: e.name, price: e.price, per_player: e.perPlayer })),
      ];
      const next = { ...(current ?? { id, courts: [], price_rules: [], included: [] }), ...sport, id, equipment_items: equipment };
      return { ...v, venue_sports: current ? v.venue_sports.map((s) => (s.id === id ? next : s)) : [...v.venue_sports, next] };
    };
    if (!existingId && get().venues.some((v) => v.id === sport.venue_id && v.venue_sports.some((s) => s.sport_code === sport.sport_code))) throw new Error('That sport is already at this venue.');
    put({ venues: get().venues.map(mapSports) });
    audit(actor, existingId ? 'update' : 'insert', 'venue_sports', String(id));
    return id;
  },
  async addCourt(court) {
    const clash = get().venues.some((v) => v.venue_sports.some((s) => s.id === court.venue_sport_id && s.courts.some((c) => c.number === court.number)));
    if (clash) throw new Error('duplicate key value violates unique constraint');
    put({ venues: get().venues.map((v) => ({ ...v, venue_sports: v.venue_sports.map((s) => (s.id === court.venue_sport_id ? { ...s, courts: [...s.courts, { ...court, id: nextId() }] } : s)) })) });
    audit(actor, 'insert', 'courts', String(court.number));
  },
  async setCourtStatus(id, status) {
    put({ venues: get().venues.map((v) => ({ ...v, venue_sports: v.venue_sports.map((s) => ({ ...s, courts: s.courts.map((c) => (c.id === id ? { ...c, status } : c)) })) })) });
    audit(actor, 'update', 'courts', String(id));
  },
  async savePrice(sportId, paise) {
    put({ venues: get().venues.map((v) => ({ ...v, venue_sports: v.venue_sports.map((s) => (s.id === sportId ? { ...s, base_price: paise } : s)) })) });
    audit(actor, 'update', 'venue_sports', String(sportId));
  },
  async addPriceRule(rule) {
    const id = nextId();
    put({ venues: get().venues.map((v) => ({ ...v, venue_sports: v.venue_sports.map((s) => (s.id === rule.venue_sport_id ? { ...s, price_rules: [...s.price_rules, { ...rule, id }] } : s)) })) });
    audit(actor, 'insert', 'price_rules', String(id));
  },
  async setPriceRule(id, changes) {
    put({ venues: get().venues.map((v) => ({ ...v, venue_sports: v.venue_sports.map((s) => ({ ...s, price_rules: s.price_rules.map((r) => (r.id === id ? { ...r, ...changes } : r)) })) })) });
  },
  async deletePriceRule(id) {
    put({ venues: get().venues.map((v) => ({ ...v, venue_sports: v.venue_sports.map((s) => ({ ...s, price_rules: s.price_rules.filter((r) => r.id !== id) })) })) });
    audit(actor, 'delete', 'price_rules', String(id));
  },
  adminRules: (locationId) => wait(get().rules.find((r) => r.location_id === locationId) ?? null),
  async saveRules(r) {
    put({ rules: [...get().rules.filter((x) => x.location_id !== r.location_id), r] });
    audit(actor, 'update', 'booking_rules', r.location_id);
  },
  blocks: (venueId) => wait(get().blocks.filter((b) => b.venue_id === venueId).sort((a, b) => a.date_from.localeCompare(b.date_from))),
  async blockPreview(input) {
    const hits = blockHits(input);
    return { bookings: hits.length, amount: hits.reduce((n, b) => n + b.paid, 0) };
  },
  async blockSlots(input) {
    const hits = blockHits(input);
    const amount = hits.reduce((n, b) => n + b.paid, 0);
    const id = nextId();
    put({ blocks: [...get().blocks, { ...input, id, refunded_count: hits.length, refunded_amount: amount }] });
    if (hits.length) venueCancel(hits.map((b) => b.code), 100);
    audit(actor, hits.length ? 'block_and_refund' : 'insert', 'blocks', String(id));
    return { bookings: hits.length, amount };
  },
  async removeBlock(id) {
    put({ blocks: get().blocks.filter((b) => b.id !== id) });
    audit(actor, 'delete', 'blocks', String(id));
  },
  adminCoupons: () => wait([...get().coupons].sort((a, b) => b.valid_until.localeCompare(a.valid_until))),
  async addCoupon(c) {
    if (!/^[A-Z0-9]{3,20}$/.test(c.code)) throw new Error('coupons_code_check');
    if (get().coupons.some((x) => x.code === c.code)) throw new Error('duplicate key value violates unique constraint');
    put({ coupons: [...get().coupons, { window_from: null, window_to: null, days: null, min_hours: null, min_court: null, first_bookings: null, ...c, used_count: 0, active: true }] });
    audit(actor, 'insert', 'coupons', c.code);
  },
  async setCoupon(code, active) {
    put({ coupons: get().coupons.map((c) => (c.code === code ? { ...c, active } : c)) });
    audit(actor, 'update', 'coupons', code);
  },
  adminEvents: () => wait([...get().events].sort((a, b) => b.starts_on.localeCompare(a.starts_on))),
  async addEvent(e) {
    const id = `evt-${nextId()}`;
    put({ events: [...get().events, { ...e, id }] });
    audit(actor, 'insert', 'events', id);
  },
  async updateEvent(id, e) {
    put({ events: get().events.map((x) => (x.id === id ? { ...x, ...e } : x)) });
    audit(actor, 'update', 'events', id);
  },
  async removeEvent(id) {
    put({ events: get().events.filter((x) => x.id !== id) });
    audit(actor, 'delete', 'events', id);
  },
  tickets: () => wait(get().tickets),
  async replyTicket(code, reply, close) {
    const t = get().tickets.find((x) => x.code === code);
    if (!t) throw new Error('no such ticket');
    const text = reply.trim();
    put({
      tickets: get().tickets.map((x) =>
        x.code === code ? { ...x, reply: text || x.reply, status: close ? 'closed' : text ? 'answered' : x.status, replied_at: text ? new Date().toISOString() : x.replied_at } : x,
      ),
      notices: text ? [{ id: nextId(), user_id: t.user_id, kind: 'ticket_reply', booking_code: null, ticket_code: code, data: {}, created_at: new Date().toISOString() }, ...get().notices] : get().notices,
    });
    audit(actor, close ? 'close_ticket' : 'reply_ticket', 'support_tickets', code);
  },
  audit: () => wait(get().audit.slice(0, 100)),
};

/** The demo account's sample history also exists "on the server", so the admin pages can find and cancel it. */
export function importDemoBookings(rows: BookingRow[]) {
  const have = new Set(get().bookings.map((b) => b.code));
  const fresh = rows.filter((r) => !have.has(r.code));
  if (!fresh.length) return;
  const slots = { ...get().slots };
  for (const b of fresh) if (b.status === 'confirmed') for (let h = b.start_hour; h < b.start_hour + b.hours; h++) slots[slotKey(b.venue_id, b.sport_code, b.court_no, b.slot_date, h)] = b.code;
  put({ bookings: [...fresh, ...get().bookings], slots });
}
