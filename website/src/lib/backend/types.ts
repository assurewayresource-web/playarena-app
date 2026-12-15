/**
 * Rows of the shared Supabase database, as created by mobile/supabase/migrations (0001–0008).
 * The website reads and writes the same tables and functions as the app; nothing here adds a table.
 * Money is integer paise; dates are "YYYY-MM-DD"; weekdays are 1 = Monday … 7 = Sunday.
 */
import type { SportCode } from '@/lib/profile';

export type CourtRow = {
  id: number;
  venue_sport_id: number;
  number: number;
  name: string | null;
  type: 'indoor' | 'outdoor';
  surface: string | null;
  operating_days: number[];
  status: 'active' | 'maintenance' | 'hidden';
};

export type EquipmentRow = { id: number; venue_sport_id: number; code: string; name_en: string; name_ta: string; price: number; per_player: boolean; active?: boolean };

export type PriceRuleRow = { id: number; venue_sport_id: number; label: string; days: number[]; start_hour: number; end_hour: number; price: number; active: boolean; priority: number };

export type VenueSportRow = {
  id: number;
  venue_id: string;
  sport_code: SportCode;
  base_price: number;
  max_players: number;
  min_age: number;
  about_en: string;
  about_ta: string;
  included: string[];
  visible: boolean;
  courts: CourtRow[];
  equipment_items: EquipmentRow[];
  price_rules: PriceRuleRow[];
};

export type VenueStatus = 'draft' | 'active' | 'hidden';

export type VenueRow = {
  id: string;
  ward_id: string;
  name_en: string;
  name_ta: string;
  address_en: string;
  address_ta: string;
  lat: number | null;
  lng: number | null;
  indoor: boolean;
  opens_at: string;
  closes_at: string;
  amenities: string[];
  rating_avg: number | null;
  rating_count: number | null;
  phone: string | null;
  photo_urls: string[];
  map_url: string | null;
  status: VenueStatus;
  venue_sports: VenueSportRow[];
};

export type LocationRow = { id: string; name_en: string; name_ta: string; city?: string; status: 'active' | 'soon'; wards: { id: string; number: number }[] };

export type RulesRow = {
  location_id: string;
  advance_days: number;
  max_hours_per_day: number;
  hold_minutes: number;
  early_charge_pct: number;
  late_charge_pct: number;
  allow_transfer: boolean;
  boxing_guardian: boolean;
};

export type CouponRow = {
  code: string;
  kind: 'percent' | 'flat';
  /** Percent, or paise for a flat coupon. */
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
  window_from: number | null;
  window_to: number | null;
  days: 'weekdays' | 'weekends' | null;
  min_hours: number | null;
  min_court: number | null;
  first_bookings: number | null;
};

export type BlockReason = 'holiday' | 'maintenance' | 'rain' | 'power' | 'event' | 'coaching';

export type BlockRow = {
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
export type BlockInput = Omit<BlockRow, 'id' | 'refunded_count' | 'refunded_amount'>;

export type BookingRow = {
  code: string;
  user_id: string;
  customer_name: string | null;
  customer_mobile: string | null;
  venue_id: string;
  sport_code: SportCode;
  court_no: number;
  slot_date: string;
  start_hour: number;
  hours: number;
  players: number;
  equipment: { id: string; qty: number; price?: number }[];
  total: number;
  discount: number;
  paid: number;
  coupon: string | null;
  method: string;
  status: 'confirmed' | 'cancelled';
  refund_amount: number | null;
  refund_charge: number | null;
  cancelled_by: 'player' | 'venue' | null;
  cancelled_at: string | null;
  created_at: string;
};

/** What `create_booking` takes (`p` jsonb). */
export type NewBookingInput = {
  venue_id: string;
  sport_code: SportCode;
  court_no: number;
  date: string;
  start_hour: number;
  hours: number;
  players: number;
  equipment: { id: string; qty: number; price: number }[];
  total: number;
  discount: number;
  paid: number;
  coupon: string | null;
  method: string;
};

export type EventStatus = 'draft' | 'published' | 'cancelled';
export type EventRow = {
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
  status: EventStatus;
  /** A venue typed in by the admin that is not in the list (database script 0015). */
  venue_name?: string | null;
};
export type EventInput = Omit<EventRow, 'id'>;

export type TicketTopic = 'booking' | 'payment' | 'refund' | 'venue' | 'other';
export type TicketRow = {
  code: string;
  user_id: string;
  customer_name: string | null;
  topic: TicketTopic;
  message: string;
  status: 'open' | 'answered' | 'closed';
  reply: string | null;
  replied_at: string | null;
  created_at: string;
};

export type NoticeRow = { id: number; user_id: string; kind: 'booking_cancelled' | 'ticket_reply'; booking_code: string | null; ticket_code: string | null; data: Record<string, unknown>; created_at: string };

export type ProfileRow = {
  id: string;
  full_name: string;
  email: string | null;
  dob: string;
  gender: 'male' | 'female' | 'undisclosed' | null;
  sports: SportCode[];
  language: 'en' | 'ta';
  location_id: string | null;
};

export type AuditRow = { id: number; actor_id: string; action: string; entity: string; entity_id: string; created_at: string };

/** Taken court-hours (from `booked_slots`), with nothing about who took them. */
export type SlotRow = { venue_id: string; sport_code: string; court_no: number; slot_date: string; hour: number };

export type BookResult = { code: string } | { problem: 'taken' | 'limit' | 'coupon' | 'window' | 'failed' };
/** 'none' = no admin PIN set yet; 'wrong'; 'locked' after 5 wrong tries (15 minutes). */
