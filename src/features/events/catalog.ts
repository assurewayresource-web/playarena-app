import type { SportCode } from '@/features/profile/types';

/**
 * SAMPLE events (owner request, 13 Dec 2026; not part of the 51-screen scope).
 * These are not real events and are not labelled on screen, so Home shows them only in development builds.
 * Some name real businesses: owner said (14 Dec 2026) the app won't be shared until real event data arrives.
 * Replace them before sharing, releasing or pushing this file to the public repo.
 * TODO(backend): an `events` table with admin posting, then show real ones.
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
    id: 'feathers-shuttle-cup',
    locationId: 'ambattur',
    sport: 'badminton',
    titleEn: 'Shuttle Cup: Singles',
    titleTa: 'இறகுப்பந்து ஒற்றையர் கோப்பை',
    venueId: 'feathers-badminton-academy',
    image: require('../../../assets/images/sports/badminton-hall.jpg'),
    inDays: 4,
  },
  {
    id: 'yuchan-junior',
    locationId: 'ambattur',
    sport: 'badminton',
    titleEn: 'Junior Badminton Meet',
    titleTa: 'இளையோர் இறகுப்பந்துப் போட்டி',
    venueId: 'yu-chan-badminton-academy',
    image: require('../../../assets/images/sports/badminton-hall.jpg'),
    inDays: 9,
  },
  {
    id: 'ace-tt-open',
    locationId: 'ambattur',
    sport: 'table_tennis',
    titleEn: 'Table Tennis Open',
    titleTa: 'மேசைப்பந்து திறந்தநிலைப் போட்டி',
    venueId: 'ace-table-tennis-academy',
    image: require('../../../assets/images/welcome-hero.jpg'),
    inDays: 11,
  },
  {
    id: 'bloom-rapid',
    locationId: 'ambattur',
    sport: 'chess',
    titleEn: 'Rapid Chess Tournament',
    titleTa: 'அதிவேக சதுரங்கப் போட்டி',
    venueId: 'bloom-chess-academy',
    image: require('../../../assets/images/sports/chess.jpg'),
    inDays: 16,
  },
  {
    id: 'proelium-boxing',
    locationId: 'ambattur',
    sport: 'boxing',
    titleEn: 'Beginners’ Boxing Day',
    titleTa: 'தொடக்கநிலை குத்துச்சண்டை நாள்',
    venueId: 'proelium-sports-studio',
    image: require('../../../assets/images/sports/boxing.jpg'),
    inDays: 23,
  },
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
