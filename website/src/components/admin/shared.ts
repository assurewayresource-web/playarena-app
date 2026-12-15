'use client';

import type { BookingRow, LocationRow, VenueRow } from '@/lib/backend/types';
import { isSportCode, SPORT_IMAGES, type Language } from '@/lib/profile';
import { getVenue } from '@/lib/venues/catalog';

type T = (key: string, vars?: Record<string, string | number>) => string;

/** "Court 2", "Table 1", "Ring 1" (court numbers in the database start at 1). */
export const unitName = (sport: string, n: number, t: T) => t(`venueDetail.unit_${sport}`, { n });

export const venueLabel = (v: Pick<VenueRow, 'name_en' | 'name_ta'> | undefined, lang: Language, fallback = '') => (v ? (lang === 'ta' ? v.name_ta || v.name_en : v.name_en) : fallback);
export const areaLabel = (a: Pick<LocationRow, 'name_en' | 'name_ta'>, lang: Language) => (lang === 'ta' ? a.name_ta || a.name_en : a.name_en);

export const hourOf = (time: string) => parseInt(time, 10);

/** Active courts × opening hours, for occupancy (same as the app's overview). */
export function courtHoursPerDay(venues: VenueRow[], sport?: string): number {
  return venues
    .filter((v) => v.status === 'active')
    .reduce(
      (sum, v) =>
        sum +
        (hourOf(v.closes_at) - hourOf(v.opens_at)) *
          v.venue_sports
            .filter((s) => !sport || s.sport_code === sport)
            .flatMap((s) => s.courts)
            .filter((c) => c.status === 'active').length,
      0,
    );
}

/** Venues in an area (null = all). */
export function venuesIn(venues: VenueRow[], areas: LocationRow[], area: string | null): VenueRow[] {
  if (!area) return venues;
  const wards = new Set(areas.find((a) => a.id === area)?.wards.map((w) => w.id));
  return venues.filter((v) => wards.has(v.ward_id));
}

export const bookingsAt = (list: BookingRow[], venues: VenueRow[]) => {
  const ids = new Set(venues.map((v) => v.id));
  return list.filter((b) => ids.has(b.venue_id));
};

/** Saves text as a file in the browser's downloads. */
export function saveFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const rupeesInput = (paise: number) => String(Math.round(paise / 100));
export const toPaise = (text: string) => Math.round(Number(text || '0') * 100);

/**
 * Photo for a venue card or banner (same choice as the app): an uploaded photo first, else the venue's own photo for
 * that sport, else its cover, else a sport picture.
 */
export function venueImage(venueId: string, sport?: string | null, uploaded?: string[] | null): string {
  if (uploaded?.[0]) return uploaded[0];
  const v = getVenue(venueId);
  const code = sport && isSportCode(sport) ? sport : null;
  return (code && v?.photos[code]) || v?.cover || SPORT_IMAGES[code ?? 'badminton'];
}
