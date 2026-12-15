import { isTestBuild } from '@/lib/testBuild';
import { getWard } from '@/features/location/catalog';
import type { SportCode } from '@/features/profile/types';
import { hourlyPrices, priceAt, type PriceRule } from '@/features/booking/priceRules';

/**
 * SAMPLE DATA for Ward 89, from the seed table in the overview (§15) and screens 12–20.
 * Fallback only: `load.ts` replaces this list with the Supabase venues at startup.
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

/** The amenities the app has translations for; an admin can also type any other (stored as plain text). */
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
  /** By court index, from the database: under maintenance or hidden, and the weekdays it runs (1 = Monday). */
  courts?: { open: boolean; days: number[] }[];
  /** Time-based prices from the database (₹ per hour); `price` is the base. */
  priceRules?: PriceRule[];
};

export type ImageSource = number | { uri: string };

export type Venue = {
  id: string;
  wardId: string;
  nameEn: string;
  nameTa: string;
  addressEn: string;
  addressTa: string;
  lat: number;
  lng: number;
  /** For `listed` venues: a public rating from `ratingSource` (looked up 14 Dec 2026), never made up. */
  rating?: number;
  ratingCount?: number;
  ratingSource?: string;
  /** A real business taken from public listings. Its prices, units, hours and slots here are sample data. */
  listed?: boolean;
  /** A Google Maps link an admin pasted; Directions opens it instead of searching. */
  mapUrl?: string;
  indoor: boolean;
  /** Opening and closing hour (24 h). Slots run opens … closes-1 (§6). */
  opens: number;
  closes: number;
  amenities: Amenity[];
  /** A bundled image (require() gives a number) or one an admin uploaded (a web address). */
  cover: ImageSource;
  photos: Partial<Record<SportCode, ImageSource>>;
  /** Extra gallery photos after the sport photo and cover. */
  gallery: ImageSource[];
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

type ListedInput = Pick<Venue, 'id' | 'nameEn' | 'nameTa' | 'addressEn' | 'addressTa' | 'lat' | 'lng' | 'rating' | 'ratingCount' | 'ratingSource'> & {
  code: SportCode;
  units: number;
  /** Each venue has its own photo; no two venues share one. */
  photo: number;
};

/**
 * PLACEHOLDER copy, amenities and rentals: written to look like a finished listing, not supplied by the venues.
 * Owner won't share the app until real data arrives (14 Dec 2026). Replace with each venue's own details.
 */
const SPORT_SAMPLE: Record<
  SportCode,
  Pick<VenueSport, 'price' | 'maxPlayers' | 'minAge' | 'included' | 'equipment' | 'aboutEn' | 'aboutTa'>
> = {
  badminton: {
    price: 200,
    maxPlayers: 4,
    minAge: 8,
    aboutEn: 'Indoor badminton courts with synthetic flooring and bright, even lighting, suited to casual games and regular practice. Please wear non-marking shoes; rackets and shuttles can be rented at the desk.',
    aboutTa: 'செயற்கைத் தரையும் சீரான பிரகாசமான விளக்குகளும் கொண்ட உள்ளரங்க இறகுப்பந்துக் கோர்ட்டுகள்; பொழுதுபோக்கு ஆட்டத்துக்கும் தொடர் பயிற்சிக்கும் ஏற்றவை. தடம் பதிக்காத காலணிகள் அணியவும்; ராக்கெட்டும் இறகுப்பந்தும் மேசையில் வாடகைக்குக் கிடைக்கும்.',
    included: ['courtTime', 'netLighting', 'water'],
    equipment: [RACKET, SHUTTLE],
  },
  table_tennis: {
    price: 100,
    maxPlayers: 4,
    minAge: 8,
    aboutEn: 'A dedicated table tennis hall with well-kept tables, even lighting and room to move. Good for beginners and club players alike; bats and balls can be rented.',
    aboutTa: 'நன்கு பராமரிக்கப்படும் மேசைகள், சீரான விளக்கொளி, நகர்ந்து ஆட இடம் கொண்ட மேசைப்பந்து அரங்கம். தொடக்கநிலையினருக்கும் பயிற்சி பெற்றவர்களுக்கும் ஏற்றது; மட்டையும் பந்துகளும் வாடகைக்குக் கிடைக்கும்.',
    included: ['tableTime', 'lighting', 'water'],
    equipment: [BAT, BALLS],
  },
  chess: {
    price: 50,
    maxPlayers: 2,
    minAge: 5,
    aboutEn: 'A quiet playing room with tournament-size boards and clocks, for friendly games and serious practice. All ages from five up are welcome.',
    aboutTa: 'நட்பு ஆட்டங்களுக்கும் தீவிரப் பயிற்சிக்கும் போட்டி அளவு பலகைகளும் கடிகாரங்களும் கொண்ட அமைதியான அறை. ஐந்து வயது முதல் அனைவரும் வரலாம்.',
    included: ['chessSet', 'clock', 'water'],
    equipment: [],
  },
  boxing: {
    price: 250,
    maxPlayers: 2,
    minAge: 10,
    aboutEn: 'A training space with a padded ring, heavy bags and a warm-up area. Bring your own hand wraps; gloves can be rented at the desk.',
    aboutTa: 'மெத்தை வளையம், கனமான பைகள், உடலைத் தயார்படுத்தும் பகுதி கொண்ட பயிற்சிக் கூடம். கைக்கட்டுகளை நீங்களே கொண்டு வாருங்கள்; கையுறைகள் மேசையில் வாடகைக்குக் கிடைக்கும்.',
    included: ['ringTime', 'ringGear', 'water'],
    equipment: [GLOVES],
  },
};

/** Map positions are only street or neighbourhood level, so directions search by name and address instead. */
function listed({ code, units, photo, ...venue }: ListedInput): Venue {
  const sport = SPORT_SAMPLE[code];
  return {
    ...venue,
    wardId: 'ward-89',
    listed: true,
    indoor: true,
    opens: 9,
    closes: 22,
    amenities: ['drinkingWater', 'washroom', 'changingRoom'],
    cover: photo,
    photos: {},
    gallery: [],
    sports: [{ code, units, ...sport }],
  };
}

export const VENUES: Venue[] = [
  listed({
    id: 'feathers-badminton-academy',
    photo: require('../../../assets/images/sports/badminton-hall.jpg'),
    nameEn: 'Feathers Badminton Academy',
    nameTa: 'ஃபெதர்ஸ் பேட்மிண்டன் அகாடமி',
    addressEn: '2, Vadivelu Mudali Street, Venkatapuram, Ambattur, Chennai 600053',
    addressTa: '2, வடிவேலு முதலி தெரு, வெங்கடாபுரம், அம்பத்தூர், சென்னை 600053',
    lat: 13.1175,
    lng: 80.153,
    rating: 4.3,
    ratingCount: 264,
    ratingSource: 'Justdial',
    code: 'badminton',
    units: 4,
  }),
  listed({
    id: 'yu-chan-badminton-academy',
    photo: require('../../../assets/images/academies/yu-chan.jpg'),
    nameEn: 'Yu-Chan Badminton Academy',
    nameTa: 'யூ-சான் பேட்மிண்டன் அகாடமி',
    addressEn: '1, Taluk Office Road, Ambattur, Chennai 600058',
    addressTa: '1, தாலுகா அலுவலக சாலை, அம்பத்தூர், சென்னை 600058',
    lat: 13.1135,
    lng: 80.1474,
    rating: 4.9,
    ratingCount: 6,
    ratingSource: 'LyfSkills',
    code: 'badminton',
    units: 2,
  }),
  listed({
    id: 'ace-table-tennis-academy',
    photo: require('../../../assets/images/academies/ace.jpg'),
    nameEn: 'ACE Table Tennis Academy',
    nameTa: 'ஏஸ் டேபிள் டென்னிஸ் அகாடமி',
    addressEn: '1, Shanmugapuram, Surapet, Ambattur, Chennai',
    addressTa: '1, சண்முகபுரம், சூரப்பட்டு, அம்பத்தூர், சென்னை',
    lat: 13.1413,
    lng: 80.1809,
    rating: 5,
    ratingCount: 1,
    ratingSource: 'Playo',
    code: 'table_tennis',
    units: 2,
  }),
  listed({
    id: 'bloom-chess-academy',
    photo: require('../../../assets/images/academies/bloom.jpg'),
    nameEn: 'Bloom Chess Academy',
    nameTa: 'ப்ளூம் செஸ் அகாடமி',
    addressEn: '261, 2nd Avenue, Banu Nagar, Pudur, Ambattur, Chennai 600053',
    addressTa: '261, 2வது அவென்யூ, பானு நகர், புதூர், அம்பத்தூர், சென்னை 600053',
    lat: 13.1348,
    lng: 80.1589,
    rating: 4.5, // checked by the owner, 14 Dec 2026
    code: 'chess',
    units: 3,
  }),
  listed({
    id: 'proelium-sports-studio',
    photo: require('../../../assets/images/academies/proelium.jpg'),
    nameEn: 'Proelium Sports Studio',
    nameTa: 'ப்ரோலியம் ஸ்போர்ட்ஸ் ஸ்டுடியோ',
    addressEn: '30, Vadivelu Mudali Street, Venkatapuram, Ambattur, Chennai 600053',
    addressTa: '30, வடிவேலு முதலி தெரு, வெங்கடாபுரம், அம்பத்தூர், சென்னை 600053',
    lat: 13.1175,
    lng: 80.153,
    rating: 4.8,
    ratingCount: 15,
    ratingSource: 'Justdial',
    code: 'boxing',
    units: 1,
  }),
  {
    id: 'ambattur-sports-complex',
    wardId: 'ward-89',
    nameEn: 'Ambattur Sports Complex',
    nameTa: 'அம்பத்தூர் விளையாட்டு வளாகம்',
    addressEn: 'Ward 89, Ambattur, Chennai 600053',
    addressTa: 'வார்டு 89, அம்பத்தூர், சென்னை 600053',
    lat: 13.1143,
    lng: 80.1548,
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
    gallery: [],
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
    rating: 4.2,
    ratingCount: 64,
    indoor: true,
    opens: 9,
    closes: 22,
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
        aboutEn: 'One indoor court in the community hall with wooden flooring.',
        aboutTa: 'மரத் தரையுடன் சமுதாயக் கூடத்தில் ஒரு உள்ளரங்கக் கோர்ட்.',
        included: BADMINTON_INCLUDED,
        equipment: [RACKET, SHUTTLE],
      },
    ],
  },
];

/** ₹ for each hour of a booking, with the sport's price rules applied. */
export function bookingHourPrices(sport: VenueSport, dateKey: string, startHour: number, hours: number): number[] {
  return hourlyPrices(sport.price, sport.priceRules, dateKey, startHour, hours);
}

/** ₹ for one slot. `weekday` 1 = Monday … 7 = Sunday. */
export const slotPrice = (sport: VenueSport, weekday: number, hour: number): number => priceAt(sport.price, sport.priceRules, weekday, hour);

export function getVenue(id: string | undefined): Venue | undefined {
  return VENUES.find((v) => v.id === id);
}

export function getVenueSport(venue: Venue | undefined, code: string | undefined): VenueSport | undefined {
  return venue?.sports.find((s) => s.code === code);
}

/** Venues in an area, top rated first. */
export function venuesInArea(locationId: string | null | undefined): Venue[] {
  // `listed` venues carry placeholder details under real names, so release builds never list them.
  return VENUES.filter((v) => (isTestBuild || !v.listed) && getWard(v.wardId)?.locationId === locationId).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
}

/** Sport photo first, then the cover and any extras, without repeats. */
export function venueGallery(venue: Venue, code: SportCode): ImageSource[] {
  const all = [venue.photos[code], venue.cover, ...venue.gallery].filter((p): p is ImageSource => p !== undefined);
  const seen = new Set<number | string>();
  return all.filter((p) => {
    const key = typeof p === 'number' ? p : p.uri;
    return !seen.has(key) && !!seen.add(key);
  });
}

/** Every start hour the venue runs, e.g. 9 … 21 (§6: 13 slots a day). */
export function venueHours(venue: Venue): number[] {
  return Array.from({ length: venue.closes - venue.opens }, (_, i) => venue.opens + i);
}
