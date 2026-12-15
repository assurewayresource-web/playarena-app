import type {
  AuditRow,
  BlockInput,
  BlockRow,
  BookResult,
  BookingRow,
  CouponRow,
  CourtRow,
  EventInput,
  EventRow,
  LocationRow,
  NewBookingInput,
  NoticeRow,
  PriceRuleRow,
  ProfileRow,
  RulesRow,
  SlotRow,
  TicketRow,
  TicketTopic,
  VenueRow,
  VenueSportRow,
  VenueStatus,
} from './types';

export type VenueInput = {
  name: string;
  nameTa: string;
  wardId: string;
  address: string;
  lat: number | null;
  lng: number | null;
  mapUrl: string | null;
  phone: string | null;
  amenities: string[];
  opens: number;
  closes: number;
  indoor: boolean;
};

export type SportInput = Pick<VenueSportRow, 'venue_id' | 'sport_code' | 'base_price' | 'max_players' | 'min_age' | 'about_en' | 'about_ta' | 'visible'>;
export type CourtInput = Omit<CourtRow, 'id'>;
export type CouponInput = Omit<CouponRow, 'used_count' | 'active' | 'window_from' | 'window_to' | 'days' | 'min_hours' | 'min_court' | 'first_bookings'> &
  Partial<Pick<CouponRow, 'window_from' | 'window_to' | 'days' | 'min_hours' | 'min_court' | 'first_bookings'>>;

/**
 * Everything the website asks of the server. Two implementations with the same rules:
 * `supabase.ts` (the shared database, same tables and functions as the app) and `demo.ts` (in this browser).
 * Admin-only calls are refused by the database for non-admins; the pages only decide what to show.
 */
export interface Backend {
  readonly mode: 'live' | 'demo';

  // ---- Public catalogue (what customers see; drafts and hidden venues are left out) ----
  venues(): Promise<VenueRow[]>;
  locations(): Promise<LocationRow[]>;
  rules(locationId: string): Promise<RulesRow | null>;
  coupons(): Promise<CouponRow[]>;
  bookedSlots(): Promise<SlotRow[]>;
  blockedSlots(): Promise<Omit<BlockRow, 'id' | 'reason' | 'note' | 'refunded_count' | 'refunded_amount'>[]>;
  events(): Promise<EventRow[]>;

  // ---- The signed-in player ----
  getProfile(uid: string): Promise<ProfileRow | null>;
  saveProfile(row: ProfileRow): Promise<void>;
  /** Account deletion: frees upcoming slots, strips name and number from bookings, removes the profile. */
  forgetMe(uid: string): Promise<void>;
  createBooking(uid: string, p: NewBookingInput, who: { name: string | null; mobile: string | null }): Promise<BookResult>;
  cancelBooking(uid: string, code: string): Promise<{ refund: number; charge: number } | null>;
  /** This player's bookings as the server has them (to pick up venue cancellations). */
  myBookings(uid: string): Promise<BookingRow[]>;
  raiseTicket(uid: string, name: string, topic: TicketTopic, message: string): Promise<string | null>;
  myTickets(uid: string): Promise<TicketRow[]>;
  myNotices(uid: string): Promise<NoticeRow[]>;
  isAdmin(uid: string, email: string | null): Promise<boolean>;

  // ---- Admin (web pages 29–38) ----
  adminVenues(): Promise<VenueRow[]>;
  adminLocations(): Promise<LocationRow[]>;
  adminBookings(sinceDate: string): Promise<BookingRow[]>;
  findBookings(text: string): Promise<BookingRow[]>;
  reportBookings(from: string, to: string): Promise<BookingRow[]>;
  adminCancelBooking(code: string, refundPct: number): Promise<{ refund?: number }>;

  addLocation(name: string, nameTa: string, ward: number): Promise<string>;
  setLocationOpen(id: string, open: boolean): Promise<void>;
  addVenue(v: VenueInput, publish: boolean): Promise<string>;
  updateVenue(id: string, v: VenueInput): Promise<void>;
  setVenueStatus(id: string, status: VenueStatus): Promise<void>;
  /** Script 0017: deletes a venue that was never booked (with its sports, courts and prices); 'has_bookings' means hide it instead. */
  deleteVenue(id: string): Promise<{ ok?: boolean; error?: 'has_bookings' | 'missing' }>;
  setVenuePhotos(id: string, urls: string[]): Promise<void>;
  uploadPhoto(venueId: string, file: File): Promise<string>;
  saveSport(sport: SportInput, existingId: number | undefined, added: { name: string; price: number; perPlayer: boolean }[], removed: number[]): Promise<number>;
  addCourt(court: CourtInput): Promise<void>;
  setCourtStatus(id: number, status: CourtRow['status']): Promise<void>;
  savePrice(sportId: number, paise: number): Promise<void>;
  addPriceRule(rule: Omit<PriceRuleRow, 'id'>): Promise<void>;
  setPriceRule(id: number, changes: Partial<Pick<PriceRuleRow, 'active' | 'priority'>>): Promise<void>;
  deletePriceRule(id: number): Promise<void>;
  adminRules(locationId: string): Promise<RulesRow | null>;
  saveRules(r: RulesRow): Promise<void>;
  blocks(venueId: string): Promise<BlockRow[]>;
  blockPreview(input: BlockInput): Promise<{ bookings: number; amount: number }>;
  blockSlots(input: BlockInput): Promise<{ bookings?: number; amount?: number }>;
  removeBlock(id: number): Promise<void>;
  adminCoupons(): Promise<CouponRow[]>;
  addCoupon(c: CouponInput): Promise<void>;
  setCoupon(code: string, active: boolean): Promise<void>;
  adminEvents(): Promise<EventRow[]>;
  addEvent(e: EventInput): Promise<void>;
  updateEvent(id: string, e: Partial<EventInput>): Promise<void>;
  removeEvent(id: string): Promise<void>;
  tickets(): Promise<TicketRow[]>;
  replyTicket(code: string, reply: string, close: boolean): Promise<void>;
  audit(): Promise<AuditRow[]>;
}

/** Turns a database error message into what the booking pages can explain (mirrors mobile features/booking/remote.ts). */
export function bookProblem(code: string | undefined, message: string): BookResult {
  if (code === '23505' || message.includes('blocked') || message.includes('not available')) return { problem: 'taken' };
  if (message.includes('daily limit')) return { problem: 'limit' };
  if (message.includes('coupon')) return { problem: 'coupon' };
  if (message.includes('window')) return { problem: 'window' };
  return { problem: 'failed' };
}

export const slugId = (text: string, fallback: string) =>
  `${text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || fallback}-${Date.now().toString(36).slice(-4)}`;
