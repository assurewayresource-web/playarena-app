import type { Amenity, ImageSource, IncludedItem, Venue } from './catalog';

/** One venue as `loadCatalog` selects it. Money is in paise. Row level security has already hidden drafts. */
export type VenueRow = {
  id: string;
  ward_id: string;
  name_en: string;
  name_ta: string;
  address_en: string;
  address_ta: string;
  lat: number;
  lng: number;
  indoor: boolean;
  opens_at: string;
  closes_at: string;
  amenities: string[];
  rating_avg: number | null;
  rating_count: number | null;
  rating_source: string | null;
  /** Uploaded by an admin; the first is the cover. */
  photo_urls?: string[] | null;
  map_url?: string | null;
  venue_sports: {
    sport_code: Venue['sports'][number]['code'];
    base_price: number;
    max_players: number;
    min_age: number;
    about_en: string;
    about_ta: string;
    included: string[];
    courts: { number: number; status?: string; operating_days?: number[] }[];
    price_rules?: { days: number[]; start_hour: number; end_hour: number; price: number; priority: number }[];
    equipment_items: { code: string; name_en: string; name_ta: string; price: number; per_player: boolean }[];
  }[];
};

/** Bundled photos are matched by venue id; photos an admin uploaded replace them. */
type Photos = Pick<Venue, 'cover' | 'photos' | 'gallery'>;

function toVenue(row: VenueRow, bundled: Photos): Venue {
  const uploaded: ImageSource[] = (row.photo_urls ?? []).map((uri) => ({ uri }));
  const photos: Photos = uploaded.length ? { cover: uploaded[0], photos: {}, gallery: uploaded.slice(1) } : bundled;
  return {
    id: row.id,
    wardId: row.ward_id,
    nameEn: row.name_en,
    nameTa: row.name_ta,
    addressEn: row.address_en,
    addressTa: row.address_ta,
    lat: row.lat,
    lng: row.lng,
    indoor: row.indoor,
    mapUrl: row.map_url ?? undefined,
    opens: parseInt(row.opens_at, 10),
    closes: parseInt(row.closes_at, 10),
    amenities: row.amenities as Amenity[],
    rating: row.rating_avg ?? undefined,
    ratingCount: row.rating_count ?? undefined,
    ratingSource: row.rating_source ?? undefined,
    ...photos,
    sports: row.venue_sports
      .filter((s) => s.courts.length > 0)
      .map((s) => ({
        code: s.sport_code,
        units: s.courts.length,
        priceRules: (s.price_rules ?? []).map((r) => ({ days: r.days, from: r.start_hour, to: r.end_hour, price: r.price / 100, priority: r.priority })),
        courts: [...s.courts]
          .sort((a, b) => a.number - b.number)
          .map((c) => ({ open: (c.status ?? 'active') === 'active', days: c.operating_days ?? [1, 2, 3, 4, 5, 6, 7] })),
        price: s.base_price / 100,
        maxPlayers: s.max_players,
        minAge: s.min_age,
        aboutEn: s.about_en,
        aboutTa: s.about_ta,
        included: s.included as IncludedItem[],
        equipment: s.equipment_items.map((e) => ({ id: e.code, nameEn: e.name_en, nameTa: e.name_ta, price: e.price / 100, perPlayer: e.per_player })),
      })),
  };
}

/**
 * The database decides what exists. `keepListed` (dev builds) also keeps the real academies bundled with the app:
 * they are drafts in the database until each confirms its details.
 */
export function mergeCatalog(bundled: Venue[], rows: VenueRow[], fallback: Photos, keepListed: boolean): Venue[] {
  const fromDb = rows.map((row) => {
    const local = bundled.find((v) => v.id === row.id);
    return toVenue(row, local ? { cover: local.cover, photos: local.photos, gallery: local.gallery } : fallback);
  });
  const drafts = keepListed ? bundled.filter((v) => v.listed && !rows.some((r) => r.id === v.id)) : [];
  return [...fromDb, ...drafts].filter((v) => v.sports.length > 0);
}
