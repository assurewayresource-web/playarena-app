import { getWard } from '@/features/location/catalog';
import type { SportCode } from '@/features/profile/types';

/**
 * SAMPLE DATA for Ward 89, from the seed table in the overview (§15) and screens 12–20.
 * TODO(backend): replace with Supabase venues / venue_sports / courts / equipment_items (§7).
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
  amenities: Amenity[];
  /** Bundled images: require() returns an asset number. */
  cover: number;
  photos: Partial<Record<SportCode, number>>;
  /** Extra gallery photos after the sport photo and cover. */
  gallery: number[];
  sports: VenueSport[];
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
    cover: require('../../../assets/images/venues/sports-complex.jpg'),
    photos: {
      badminton: require('../../../assets/images/venues/sports-complex-badminton.jpg'),
      table_tennis: require('../../../assets/images/welcome-hero.jpg'),
      chess: require('../../../assets/images/sports/chess.jpg'),
      boxing: require('../../../assets/images/sports/boxing.jpg'),
    },
    gallery: [require('../../../assets/images/sports/badminton-hall.jpg')],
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
    cover: require('../../../assets/images/venues/indoor-stadium.jpg'),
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
    cover: require('../../../assets/images/venues/community-hall.jpg'),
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
export function venueGallery(venue: Venue, code: SportCode): number[] {
  return [...new Set([venue.photos[code], venue.cover, ...venue.gallery].filter((p): p is number => p !== undefined))];
}

/** Every start hour the venue runs, e.g. 9 … 21 (§6: 13 slots a day). */
export function venueHours(venue: Venue): number[] {
  return Array.from({ length: venue.closes - venue.opens }, (_, i) => venue.opens + i);
}
