import type { SportCode } from '@/features/profile/types';
import { isBlockedOnServer, isTakenOnServer } from '@/features/booking/remote';
import { isBookedByPlayer } from '@/stores/bookings';
import { venueHours, type Venue, type VenueSport } from './catalog';

/**
 * SAMPLE availability. Booked slots are derived from a hash of venue + court + date + hour, so every screen
 * (sport page, search, venue details, slot picker) agrees, and the pattern changes from day to day.
 * TODO(backend): replace with get_availability / get_venue_availability (§7 RLS summary).
 */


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
  const info = venue.sports.find((s) => s.code === code)?.courts?.[court];
  if (info && (!info.open || !info.days.includes(date.getDay() || 7))) return 'booked';
  if (isBookedByPlayer(venue.id, code, court, dateKey(date), hour) || isTakenOnServer(venue.id, code, court, dateKey(date), hour) || isBlockedOnServer(venue.id, code, court, dateKey(date), hour)) return 'booked';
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
