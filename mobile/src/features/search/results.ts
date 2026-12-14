import { getLocation, getWard } from '@/features/location/catalog';
import { dayFrom, dayPart, freeHoursOn, weekendOffset } from '@/features/venues/availability';
import { venuesInArea, type Venue, type VenueSport } from '@/features/venues/catalog';
import { matchesWords, type ParsedQuery, type SearchFilters, type When } from './query';

export type SearchHit = { venue: Venue; sport: VenueSport; slots: number[] };

export function dayOffsetFor(when: When, now: Date): number {
  return when === 'today' ? 0 : when === 'tomorrow' ? 1 : weekendOffset(now);
}

/** Venue × sport pairs in the user's area that match the query and filters, top rated first (screen 16). */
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
    .sort((a, b) => (sortByPrice ? a.sport.price - b.sport.price : 0) || (b.venue.rating ?? 0) - (a.venue.rating ?? 0));
}
