import type { SportCode } from '@/lib/profile';
import { LIVE } from '@/lib/backend/config';
import { venueHours, type Venue, type VenueSport } from './catalog';

/**
 * SAMPLE availability. Booked slots are derived from a hash of venue + court + date + hour, so every screen
 * (sport page, search, venue details, slot picker) agrees, and the pattern changes from day to day.
 * On top of that sample pattern come the real bookings and blocks from the server, and courts that are closed.
 * The pattern is used in demo mode only: with the shared database (LIVE) a slot is booked only when the database says
 * so, otherwise a third of the real free slots would look taken. (The app still applies the pattern everywhere.)
 */

/** Court-hours anyone has booked (`booked_slots`), as of the last refresh. Court numbers are 1-based there. */
const TAKEN = new Set<string>();
const slotKey = (venueId: string, sport: string, court: number, date: string, hour: number) => `${venueId}|${sport}|${court}|${date}|${hour}`;

export type ServerBlock = { venue_id: string; sport_code: string | null; court_no: number | null; date_from: string; date_to: string | null; start_hour: number | null; end_hour: number | null; recurrence: string; weekday: number | null };
/** Holidays and blocks an admin set (`blocked_slots`). */
let BLOCKS: ServerBlock[] = [];

export function setServerSlots(taken: { venue_id: string; sport_code: string; court_no: number; slot_date: string; hour: number }[], blocks: ServerBlock[]) {
  TAKEN.clear();
  for (const s of taken) TAKEN.add(slotKey(s.venue_id, s.sport_code, s.court_no - 1, s.slot_date, s.hour));
  BLOCKS = blocks;
}

/** Same rule as `block_covers` in the database. `court` is 0-based, `date` "YYYY-MM-DD". */
export function isBlocked(venueId: string, sport: string, court: number, date: string, hour: number): boolean {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay() || 7;
  return BLOCKS.some(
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

export type SlotState = 'free' | 'booked' | 'past';
export type DayPart = 'morning' | 'afternoon' | 'evening';

/** Local midnight `offset` days from `now`. */
export function dayFrom(now: Date, offset: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}

/** "2026-12-12" in local time. */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Days from today to the coming Saturday (0 on Saturday and Sunday). */
export function weekendOffset(now: Date): number {
  const day = now.getDay();
  return day === 0 || day === 6 ? 0 : 6 - day;
}

export function dayPart(hour: number): DayPart {
  return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
}

function hash(text: string): number {
  // FNV-1a, 32-bit.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const isPast = (date: Date, hour: number, now: Date) =>
  dateKey(date) === dateKey(now) && hour <= now.getHours();

/** State of one court-hour. `court` is 0-based. */
export function slotState(venue: Venue, code: SportCode, court: number, date: Date, hour: number, now: Date): SlotState {
  if (isPast(date, hour, now)) return 'past';
  // A court under maintenance, or closed on that weekday, can't be booked (web page 32 / app screen 44).
  const info = venue.sports.find((s) => s.code === code)?.courts?.[court];
  if (info && (!info.open || !info.days.includes(date.getDay() || 7))) return 'booked';
  const day = dateKey(date);
  if (TAKEN.has(slotKey(venue.id, code, court, day, hour)) || isBlocked(venue.id, code, court, day, hour)) return 'booked';
  // Sample busy slots only in demo mode; with the shared database, its booked slots (TAKEN) are the whole truth.
  if (LIVE) return 'free';
  const booked = hash(`${venue.id}|${code}|${court}|${dateKey(date)}|${hour}`) % 100 < 38;
  return booked ? 'booked' : 'free';
}

/** How many courts are free in that hour. */
export function freeUnits(venue: Venue, sport: VenueSport, date: Date, hour: number, now: Date): number {
  let n = 0;
  for (let c = 0; c < sport.units; c++) if (slotState(venue, sport.code, c, date, hour, now) === 'free') n++;
  return n;
}

/** Start hours with at least one free court on that date, earliest first. */
export function freeHoursOn(venue: Venue, sport: VenueSport, date: Date, now: Date): number[] {
  return venueHours(venue).filter((h) => freeUnits(venue, sport, date, h, now) > 0);
}

/** Free court-hours left on that date ("4 slots left today"). */
export function freeSlotCount(venue: Venue, sport: VenueSport, date: Date, now: Date): number {
  return venueHours(venue).reduce((sum, h) => sum + freeUnits(venue, sport, date, h, now), 0);
}

/** First free hour on one court that date, or null. */
export function nextFreeHour(venue: Venue, code: SportCode, court: number, date: Date, now: Date): number | null {
  return venueHours(venue).find((h) => slotState(venue, code, court, date, h, now) === 'free') ?? null;
}
