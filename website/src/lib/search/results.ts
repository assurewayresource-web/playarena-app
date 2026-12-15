import { getLocation, getWard } from '@/lib/location/catalog';
import type { EventRow } from '@/lib/backend/types';
import { dateKey, dayFrom, dayPart, freeHoursOn, weekendOffset } from '@/lib/venues/availability';
import { venuesInArea, type Venue, type VenueSport } from '@/lib/venues/catalog';
import { matchesWords, type ParsedQuery, type SearchFilters, type When } from './query';

export type SearchHit = { venue: Venue; sport: VenueSport; slots: number[] };

export function dayOffsetFor(when: When, now: Date): number {
  if (when === 'today') return 0;
  if (when === 'tomorrow') return 1;
  if (when === 'nextWeek') return (8 - now.getDay()) % 7 || 7; // next Monday
  return weekendOffset(now);
}

/** First and last day (yyyy-mm-dd) a filter covers: the weekend is Sat–Sun, next week is Mon–Sun (same as the app). */
export function dateRangeFor(when: When, now: Date): [string, string] {
  const from = dayOffsetFor(when, now);
  const to = when === 'nextWeek' ? from + 6 : when === 'weekend' && now.getDay() !== 0 ? from + 1 : from;
  return [dateKey(dayFrom(now, from)), dateKey(dayFrom(now, to))];
}

/** Admin-posted tournaments and events on the chosen day(s), for the chosen sport and time of day (same as the app). */
export function searchEvents(locationId: string | null | undefined, filters: SearchFilters, events: EventRow[], now: Date): EventRow[] {
  const [from, to] = dateRangeFor(filters.when, now);
  return events
    .filter((e) => e.location_id === locationId)
    .filter((e) => e.starts_on <= to && (e.ends_on ?? e.starts_on) >= from)
    .filter((e) => filters.sport === 'all' || !e.sport_code || e.sport_code === filters.sport)
    .filter((e) => filters.part === 'any' || e.start_hour === null || dayPart(e.start_hour) === filters.part)
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on));
}

/** Venue × sport pairs in the user's area that match the query and filters, nearest first (screen 16). */
export function searchVenues(
  locationId: string | null | undefined,
  filters: SearchFilters,
  parsed: ParsedQuery,
  now: Date,
  sortByPrice = false,
): SearchHit[] {
  const date = dayFrom(now, dayOffsetFor(filters.when, now));
  return venuesInArea(locationId)
    .filter((venue) => {
      const location = getLocation(getWard(venue.wardId)?.locationId);
      const ward = getWard(venue.wardId);
      return matchesWords(parsed.words, [
        venue.nameEn,
        venue.nameTa,
        venue.addressEn,
        venue.addressTa,
        location?.nameEn ?? '',
        location?.nameTa ?? '',
        ward ? `ward ${ward.number} வார்டு` : '',
      ]);
    })
    .flatMap((venue) =>
      venue.sports
        .filter((s) => filters.sport === 'all' || s.code === filters.sport)
        .map((sport) => ({
          venue,
          sport,
          slots: freeHoursOn(venue, sport, date, now).filter((h) => filters.part === 'any' || dayPart(h) === filters.part),
        })),
    )
    .sort((a, b) => (sortByPrice ? a.sport.price - b.sport.price : 0) || a.venue.distanceKm - b.venue.distanceKm);
}
