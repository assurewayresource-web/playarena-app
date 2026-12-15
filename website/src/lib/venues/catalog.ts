import type { VenueRow } from '@/lib/backend/types';
import { hourlyPrices, type PriceRule } from '@/lib/booking/priceRules';
import { getLocation, getWard } from '@/lib/location/catalog';
import type { SportCode } from '@/lib/profile';

/**
 * Venues. The bundled list is the sample data for Ward 89 (copied from mobile/src/features/venues/catalog.ts);
 * `refreshLive` replaces it with the database's venues / venue_sports / courts / equipment_items / price_rules
 * (`applyVenueRows`), exactly like the app's `loadCatalog`.
 */
export type EquipmentItem = {
  id: string;
  nameEn: string;
  nameTa: string;
  /** ₹ excluding GST. */
  price: number;
  /** Rackets/bats/gloves: one per player. Shuttles/balls: one per booking. */
  perPlayer: boolean;
};

/** What a booking includes (screen 18). Keys of `venueDetail.included` in the i18n files. */
export type IncludedItem = 'courtTime' | 'tableTime' | 'ringTime' | 'netLighting' | 'lighting' | 'water' | 'chessSet' | 'clock' | 'ringGear';

/** The amenities with translations; an admin can also type any other (stored as plain text, same as the app). */
export const KNOWN_AMENITIES = ['parking', 'cctv', 'changingRoom', 'powerBackup', 'drinkingWater', 'washroom'] as const;
export type Amenity = 'parking' | 'cctv' | 'changingRoom' | 'powerBackup' | 'drinkingWater' | 'washroom';

export type VenueSport = {
  code: SportCode;
  /** Courts, tables or rings. */
  units: number;
  /** ₹ per hour, excluding GST (§6). */
  price: number;
  /** Players per unit (§6: 1 to sport max). */
  maxPlayers: number;
  /** §6: booking is blocked below this age. */
  minAge: number;
  aboutEn: string;
  aboutTa: string;
  included: IncludedItem[];
  equipment: EquipmentItem[];
  /** Per court, in number order: open = status "active"; days = operating weekdays (1 = Monday). */
  courts?: { open: boolean; days: number[] }[];
  /** Time-based prices in ₹ (web page 33). */
  priceRules?: PriceRule[];
};

export type Venue = {
  id: string;
  wardId: string;
  nameEn: string;
  nameTa: string;
  addressEn: string;
  addressTa: string;
  lat: number;
  lng: number;
  distanceKm: number;
  rating: number;
  ratingCount: number;
  indoor: boolean;
  /** Opening and closing hour (24 h). Slots run opens … closes-1 (§6). */
  opens: number;
  closes: number;
  /** Known amenities (`Amenity`) or free text an admin typed. */
  amenities: string[];
  /** Paths under /public. */
  cover: string;
  photos: Partial<Record<SportCode, string>>;
  /** Extra gallery photos after the sport photo and cover. */
  gallery: string[];
  sports: VenueSport[];
  /** Google Maps link set by an admin; Directions falls back to the coordinates. */
  mapUrl?: string;
  phone?: string;
};

const RACKET: EquipmentItem = { id: 'racket', nameEn: 'Racket', nameTa: 'ராக்கெட்', price: 30, perPlayer: true };
const SHUTTLE: EquipmentItem = { id: 'shuttle', nameEn: 'Shuttle tube', nameTa: 'இறகுப்பந்து குழாய்', price: 20, perPlayer: false };
const BAT: EquipmentItem = { id: 'bat', nameEn: 'Bat', nameTa: 'மட்டை', price: 20, perPlayer: true };
const BALLS: EquipmentItem = { id: 'balls', nameEn: 'Balls (3)', nameTa: 'பந்துகள் (3)', price: 10, perPlayer: false };
const GLOVES: EquipmentItem = { id: 'gloves', nameEn: 'Gloves', nameTa: 'கையுறைகள்', price: 40, perPlayer: true };

const BADMINTON_ABOUT = (courts: string) => ({
  aboutEn: `${courts} indoor BWF-standard courts with synthetic mats and glare-free LED lighting, maintained daily. Non-marking shoes are required on court; rackets and shuttles can be rented at the desk.`,
  aboutTa: `செயற்கை விரிப்பு மற்றும் கண்கூசாத LED விளக்குகளுடன் ${courts} உள்ளரங்க BWF தரக் கோர்ட்டுகள், தினமும் பராமரிக்கப்படுகின்றன. கோர்ட்டில் தடம் பதிக்காத காலணிகள் அவசியம்; ராக்கெட்டும் இறகுப்பந்தும் மேசையில் வாடகைக்குக் கிடைக்கும்.`,
});
const BADMINTON_INCLUDED: IncludedItem[] = ['courtTime', 'netLighting', 'water'];

export const VENUES: Venue[] = [
  {
    id: 'ambattur-sports-complex',
    wardId: 'ward-89',
    nameEn: 'Ambattur Sports Complex',
    nameTa: 'அம்பத்தூர் விளையாட்டு வளாகம்',
    addressEn: 'Ward 89, Ambattur, Chennai 600053',
    addressTa: 'வார்டு 89, அம்பத்தூர், சென்னை 600053',
    lat: 13.1143,
    lng: 80.1548,
    distanceKm: 0.6,
    rating: 4.7,
    ratingCount: 312,
    indoor: true,
    opens: 9,
    closes: 22,
    amenities: ['parking', 'cctv', 'changingRoom', 'powerBackup'],
    cover: '/images/venues/sports-complex.jpg',
    photos: {
      badminton: '/images/venues/sports-complex-badminton.jpg',
      table_tennis: '/images/welcome-hero.jpg',
      chess: '/images/sports/chess.jpg',
      boxing: '/images/sports/boxing.jpg',
    },
    gallery: ['/images/sports/badminton-hall.jpg'],
    sports: [
      {
        code: 'badminton',
        units: 2,
        price: 200,
        maxPlayers: 4,
        minAge: 8,
        ...BADMINTON_ABOUT('Two'),
        included: BADMINTON_INCLUDED,
        equipment: [RACKET, SHUTTLE],
      },
      {
        code: 'table_tennis',
        units: 2,
        price: 100,
        maxPlayers: 4,
        minAge: 8,
        aboutEn: 'Two ITTF-approved tables in a dedicated hall with even lighting and space to move behind the table.',
        aboutTa: 'சீரான விளக்கொளியும் மேசைக்குப் பின் நகர இடமும் கொண்ட தனி அரங்கில் இரண்டு ITTF அங்கீகார மேசைகள்.',
        included: ['tableTime', 'lighting', 'water'],
        equipment: [BAT, BALLS],
      },
      {
        code: 'chess',
        units: 3,
        price: 50,
        maxPlayers: 2,
        minAge: 5,
        aboutEn: 'A quiet air-conditioned room with three tournament-size boards and digital clocks.',
        aboutTa: 'மூன்று போட்டி அளவு பலகைகளும் டிஜிட்டல் கடிகாரங்களும் கொண்ட அமைதியான குளிரூட்டப்பட்ட அறை.',
        included: ['chessSet', 'clock', 'water'],
        equipment: [],
      },
      {
        code: 'boxing',
        units: 1,
        price: 250,
        maxPlayers: 2,
        minAge: 10,
        aboutEn: 'A full-size padded ring with heavy bags and a warm-up area. Bring your own wraps; gloves can be rented.',
        aboutTa: 'கனமான பைகளும் பயிற்சிக்கு முந்தைய பகுதியும் கொண்ட முழு அளவு மெத்தை வளையம். கைக்கட்டுகளை நீங்களே கொண்டு வாருங்கள்; கையுறைகள் வாடகைக்குக் கிடைக்கும்.',
        included: ['ringTime', 'ringGear', 'water'],
        equipment: [GLOVES],
      },
    ],
  },
  {
    id: 'ward-89-indoor-stadium',
    wardId: 'ward-89',
    nameEn: 'Ward 89 Indoor Stadium',
    nameTa: 'வார்டு 89 உள்விளையாட்டு அரங்கம்',
    addressEn: 'Ward 89, Ambattur, Chennai 600053',
    addressTa: 'வார்டு 89, அம்பத்தூர், சென்னை 600053',
    lat: 13.1182,
    lng: 80.1503,
    distanceKm: 1.1,
    rating: 4.5,
    ratingCount: 148,
    indoor: true,
    opens: 9,
    closes: 22,
    amenities: ['parking', 'drinkingWater', 'washroom', 'powerBackup'],
    cover: '/images/venues/indoor-stadium.jpg',
    photos: {},
    gallery: [],
    sports: [
      {
        code: 'badminton',
        units: 3,
        price: 180,
        maxPlayers: 4,
        minAge: 8,
        ...BADMINTON_ABOUT('Three'),
        included: BADMINTON_INCLUDED,
        equipment: [RACKET, SHUTTLE],
      },
    ],
  },
  {
    id: 'ambattur-community-hall',
    wardId: 'ward-89',
    nameEn: 'Ambattur Community Hall',
    nameTa: 'அம்பத்தூர் சமுதாயக் கூடம்',
    addressEn: 'Ward 89, Ambattur, Chennai 600053',
    addressTa: 'வார்டு 89, அம்பத்தூர், சென்னை 600053',
    lat: 13.1098,
    lng: 80.1611,
    distanceKm: 1.8,
    rating: 4.2,
    ratingCount: 64,
    indoor: true,
    opens: 9,
    closes: 21,
    amenities: ['drinkingWater', 'washroom'],
    cover: '/images/venues/community-hall.jpg',
    photos: {},
    gallery: [],
    sports: [
      {
        code: 'badminton',
        units: 1,
        price: 150,
        maxPlayers: 4,
        minAge: 8,
        aboutEn: 'One indoor court in the community hall with wooden flooring. Open till 9 PM.',
        aboutTa: 'மரத் தரையுடன் சமுதாயக் கூடத்தில் ஒரு உள்ளரங்கக் கோர்ட். இரவு 9 மணி வரை திறந்திருக்கும்.',
        included: BADMINTON_INCLUDED,
        equipment: [RACKET, SHUTTLE],
      },
    ],
  },
];

/** The venues the website ships with, kept so a venue from the database still finds its own photos. */
export const BUNDLED_VENUES: Venue[] = structuredClone(VENUES);

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * 10) / 10;
}

/** The database decides what exists (row level security already hid drafts); bundled photos fill in until an admin uploads some. */
export function venueFromRow(row: VenueRow): Venue {
  const local = BUNDLED_VENUES.find((v) => v.id === row.id);
  const uploaded = row.photo_urls ?? [];
  const area = getLocation(getWard(row.ward_id)?.locationId);
  const lat = row.lat ?? local?.lat ?? area?.lat ?? 0;
  const lng = row.lng ?? local?.lng ?? area?.lng ?? 0;
  return {
    id: row.id,
    wardId: row.ward_id,
    nameEn: row.name_en,
    nameTa: row.name_ta,
    addressEn: row.address_en,
    addressTa: row.address_ta,
    lat,
    lng,
    distanceKm: local?.distanceKm ?? (area ? km(area.lat, area.lng, lat, lng) : 0),
    rating: row.rating_avg ?? local?.rating ?? 0,
    ratingCount: row.rating_count ?? local?.ratingCount ?? 0,
    indoor: row.indoor,
    opens: parseInt(row.opens_at, 10),
    closes: parseInt(row.closes_at, 10),
    amenities: row.amenities,
    cover: uploaded[0] ?? local?.cover ?? '/images/sports/badminton-hall.jpg',
    photos: uploaded.length ? {} : (local?.photos ?? {}),
    gallery: uploaded.length ? uploaded.slice(1) : (local?.gallery ?? []),
    mapUrl: row.map_url ?? undefined,
    phone: row.phone ?? undefined,
    sports: row.venue_sports
      .filter((s) => s.courts.length > 0)
      .map((s) => {
        const courts = [...s.courts].filter((c) => c.status !== 'hidden').sort((a, b) => a.number - b.number);
        return {
          code: s.sport_code,
          units: courts.length,
          courts: courts.map((c) => ({ open: c.status === 'active', days: c.operating_days ?? [1, 2, 3, 4, 5, 6, 7] })),
          priceRules: (s.price_rules ?? []).filter((r) => r.active !== false).map((r) => ({ days: r.days, from: r.start_hour, to: r.end_hour, price: r.price / 100, priority: r.priority, label: r.label })),
          price: s.base_price / 100,
          maxPlayers: s.max_players,
          minAge: s.min_age,
          aboutEn: s.about_en,
          aboutTa: s.about_ta,
          included: s.included as IncludedItem[],
          equipment: s.equipment_items.filter((e) => e.active !== false).map((e) => ({ id: e.code, nameEn: e.name_en, nameTa: e.name_ta, price: e.price / 100, perPlayer: e.per_player })),
        };
      })
      .filter((s) => s.units > 0),
  };
}

/** Swaps in the database's venues. An empty answer keeps the bundled list (as the app does). */
export function applyVenueRows(rows: VenueRow[]) {
  if (!rows.length) return;
  VENUES.splice(0, VENUES.length, ...rows.map(venueFromRow).filter((v) => v.sports.length > 0));
}

/** ₹ per hour for each hour of a booking (price rules applied). */
export function courtPrices(sport: VenueSport, dateKey: string, startHour: number, hours: number): number[] {
  return hourlyPrices(sport.price, sport.priceRules, dateKey, startHour, hours);
}

/** Directions: the admin's map link, else the coordinates. */
export function directionsUrl(venue: Venue): string {
  return venue.mapUrl ?? `https://www.google.com/maps/dir/?api=1&destination=${venue.lat},${venue.lng}`;
}

export function getVenue(id: string | undefined): Venue | undefined {
  return VENUES.find((v) => v.id === id);
}

export function getVenueSport(venue: Venue | undefined, code: string | undefined): VenueSport | undefined {
  return venue?.sports.find((s) => s.code === code);
}

/** Venues in an area, nearest first. */
export function venuesInArea(locationId: string | null | undefined): Venue[] {
  return VENUES.filter((v) => getWard(v.wardId)?.locationId === locationId).sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Sport photo first, then the cover and any extras, without repeats. */
export function venueGallery(venue: Venue, code: SportCode): string[] {
  return [...new Set([venue.photos[code], venue.cover, ...venue.gallery].filter((p): p is string => p !== undefined))];
}

/** Every start hour the venue runs, e.g. 9 … 21 (§6: 13 slots a day). */
export function venueHours(venue: Venue): number[] {
  return Array.from({ length: venue.closes - venue.opens }, (_, i) => venue.opens + i);
}
