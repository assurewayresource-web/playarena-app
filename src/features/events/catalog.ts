import type { SportCode } from '@/features/profile/types';

/**
 * SAMPLE events (owner request, 13 Dec 2026; not part of the 51-screen scope).
 * These are not real events and are not labelled on screen, so Home shows them only in
 * development builds. TODO(backend): an `events` table with admin posting, then show real ones.
 */
export type WardEvent = {
  id: string;
  locationId: string;
  sport: SportCode;
  titleEn: string;
  titleTa: string;
  venueId: string;
  image: number;
  /** Days from today, so the samples never show a past date. */
  inDays: number;
};

export const EVENTS: WardEvent[] = [
  {
    id: 'badminton-open',
    locationId: 'ambattur',
    sport: 'badminton',
    titleEn: 'Ward 89 Badminton Open',
    titleTa: 'வார்டு 89 இறகுப்பந்துப் போட்டி',
    venueId: 'ward-89-indoor-stadium',
    image: require('../../../assets/images/sports/badminton-hall.jpg'),
    inDays: 6,
  },
  {
    id: 'junior-chess',
    locationId: 'ambattur',
    sport: 'chess',
    titleEn: 'Junior Chess Day',
    titleTa: 'இளையோர் சதுரங்க நாள்',
    venueId: 'ambattur-sports-complex',
    image: require('../../../assets/images/sports/chess.jpg'),
    inDays: 13,
  },
  {
    id: 'tt-doubles',
    locationId: 'ambattur',
    sport: 'table_tennis',
    titleEn: 'Table Tennis Doubles League',
    titleTa: 'மேசைப்பந்து இரட்டையர் தொடர்',
    venueId: 'ambattur-sports-complex',
    image: require('../../../assets/images/welcome-hero.jpg'),
    inDays: 20,
  },
];
