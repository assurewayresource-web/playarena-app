import { getWard } from '@/features/location/catalog';
import type { SportCode } from '@/features/profile/types';

/**
 * SAMPLE DATA for Ward 89, from the seed table in the overview (§14) and screens 12–14.
 * TODO(backend): replace with Supabase venues / venue_sports and the availability RPC (§7).
 */
export type VenueSport = {
  code: SportCode;
  /** Courts, tables or rings. */
  units: number;
  /** ₹ per hour, excluding GST (§6). */
  price: number;
  /** Sample free start hours; the real list comes from get_venue_availability. */
  freeHours: number[];
};

export type Venue = {
  id: string;
  wardId: string;
  nameEn: string;
  nameTa: string;
  distanceKm: number;
  rating: number;
  indoor: boolean;
  closes: number;
  /** Bundled images: require() returns an asset number. */
  cover: number;
  photos: Partial<Record<SportCode, number>>;
  sports: VenueSport[];
};

export const VENUES: Venue[] = [
  {
    id: 'ambattur-sports-complex',
    wardId: 'ward-89',
    nameEn: 'Ambattur Sports Complex',
    nameTa: 'அம்பத்தூர் விளையாட்டு வளாகம்',
    distanceKm: 0.6,
    rating: 4.7,
    indoor: true,
    closes: 22,
    cover: require('../../../assets/images/venues/sports-complex.jpg'),
    photos: {
      badminton: require('../../../assets/images/venues/sports-complex-badminton.jpg'),
      table_tennis: require('../../../assets/images/welcome-hero.jpg'),
    },
    sports: [
      { code: 'badminton', units: 2, price: 200, freeHours: [17, 18, 21] },
      { code: 'table_tennis', units: 2, price: 100, freeHours: [16, 19, 21] },
      { code: 'chess', units: 3, price: 50, freeHours: [16, 17, 21] },
      { code: 'boxing', units: 1, price: 250, freeHours: [19, 20] },
    ],
  },
  {
    id: 'ward-89-indoor-stadium',
    wardId: 'ward-89',
    nameEn: 'Ward 89 Indoor Stadium',
    nameTa: 'வார்டு 89 உள்விளையாட்டு அரங்கம்',
    distanceKm: 1.1,
    rating: 4.5,
    indoor: true,
    closes: 22,
    cover: require('../../../assets/images/venues/indoor-stadium.jpg'),
    photos: {},
    sports: [{ code: 'badminton', units: 3, price: 180, freeHours: [16, 19] }],
  },
  {
    id: 'ambattur-community-hall',
    wardId: 'ward-89',
    nameEn: 'Ambattur Community Hall',
    nameTa: 'அம்பத்தூர் சமுதாயக் கூடம்',
    distanceKm: 1.8,
    rating: 4.2,
    indoor: true,
    closes: 21,
    cover: require('../../../assets/images/venues/community-hall.jpg'),
    photos: {},
    sports: [{ code: 'badminton', units: 1, price: 150, freeHours: [20] }],
  },
];

/** Venues in an area, nearest first. */
export function venuesInArea(locationId: string | null | undefined): Venue[] {
  return VENUES.filter((v) => getWard(v.wardId)?.locationId === locationId).sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Start hours still bookable: on today, only those that haven't begun. */
export function openSlots(freeHours: number[], isToday: boolean, now: Date, notBefore = 0): number[] {
  return freeHours.filter((h) => h >= notBefore && (!isToday || h > now.getHours()));
}
