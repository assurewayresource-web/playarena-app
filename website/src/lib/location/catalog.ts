/**
 * Locations and wards shown on screens 9–10.
 *
 * SAMPLE DATA mirroring the mock until the Supabase `locations` / `wards` tables exist (§7).
 * TODO(backend): replace with `select` on locations/wards + venue counts; keep the same shape.
 */
export type LocationEntry = {
  id: string;
  nameEn: string;
  nameTa: string;
  status: 'active' | 'soon';
  venues: number;
  /** Shown for areas without a ward breakdown (e.g. "2 venues · 11 courts"). */
  courts?: number;
  /** Shown for the launch area (e.g. "15 wards · 11 venues"). */
  wardCount?: number;
  lat: number;
  lng: number;
};

export type WardEntry = {
  id: string;
  locationId: string;
  number: number;
  venues: number;
};

export const CITY = { en: 'Chennai', ta: 'சென்னை' } as const;

/** Launch ward (Overview §1): preselected when the Ambattur area is chosen. */
export const LAUNCH_LOCATION_ID = 'ambattur';
export const LAUNCH_WARD_ID = 'ward-89';

/**
 * Areas players can choose. Only the launch area until the database says otherwise: an admin opens an area on
 * Locations & venues (`locations.status = 'active'`), and `applyLocationRows` records it — the same as the app.
 */
export const OPEN_LOCATIONS = new Set<string>([LAUNCH_LOCATION_ID]);
export const isOpenLocation = (id: string | null | undefined) => !!id && OPEN_LOCATIONS.has(id);
export const isOpenWard = (id: string | null | undefined) => id === LAUNCH_WARD_ID;

export const LOCATIONS: LocationEntry[] = [
  { id: 'ambattur', nameEn: 'Ambattur', nameTa: 'அம்பத்தூர்', status: 'active', venues: 11, wardCount: 15, lat: 13.1143, lng: 80.1548 },
  { id: 'anna-nagar', nameEn: 'Anna Nagar', nameTa: 'அண்ணா நகர்', status: 'active', venues: 2, courts: 11, lat: 13.085, lng: 80.2101 },
  { id: 'mogappair', nameEn: 'Mogappair', nameTa: 'மொகப்பேர்', status: 'active', venues: 1, courts: 6, lat: 13.0827, lng: 80.17 },
  { id: 'villivakkam', nameEn: 'Villivakkam', nameTa: 'வில்லிவாக்கம்', status: 'active', venues: 1, courts: 5, lat: 13.107, lng: 80.207 },
  { id: 'padi', nameEn: 'Padi', nameTa: 'பாடி', status: 'active', venues: 1, courts: 4, lat: 13.1, lng: 80.186 },
  { id: 'avadi', nameEn: 'Avadi', nameTa: 'ஆவடி', status: 'soon', venues: 1, courts: 3, lat: 13.1067, lng: 80.101 },
];

// Ambattur zone: wards 85–99, 11 venues in total (matches "15 wards · 11 venues"). Ward 89 has the 3 seed venues.
const AMBATTUR_VENUES: Record<number, number> = { 86: 1, 88: 1, 89: 3, 91: 1, 92: 2, 93: 1, 95: 1, 97: 1 };

export const WARDS: WardEntry[] = [
  ...Array.from({ length: 15 }, (_, i): WardEntry => {
    const number = 85 + i;
    return { id: `ward-${number}`, locationId: 'ambattur', number, venues: AMBATTUR_VENUES[number] ?? 0 };
  }),
  { id: 'ward-100', locationId: 'anna-nagar', number: 100, venues: 1 },
  { id: 'ward-101', locationId: 'anna-nagar', number: 101, venues: 1 },
  { id: 'ward-102', locationId: 'anna-nagar', number: 102, venues: 0 },
  { id: 'ward-103', locationId: 'mogappair', number: 103, venues: 1 },
  { id: 'ward-104', locationId: 'mogappair', number: 104, venues: 0 },
  { id: 'ward-105', locationId: 'villivakkam', number: 105, venues: 1 },
  { id: 'ward-106', locationId: 'villivakkam', number: 106, venues: 0 },
  { id: 'ward-107', locationId: 'padi', number: 107, venues: 1 },
  { id: 'ward-108', locationId: 'padi', number: 108, venues: 0 },
];

/** As shipped, so the demo database can be seeded from them. */
export const BUNDLED_LOCATIONS: LocationEntry[] = structuredClone(LOCATIONS);
export const BUNDLED_WARDS: WardEntry[] = structuredClone(WARDS);

/** Brings in the areas and wards an admin manages. Areas only the bundled list has stay, shown as "Soon". */
export function applyLocationRows(rows: { id: string; name_en: string; name_ta: string; status: 'active' | 'soon'; wards: { id: string; number: number }[] }[], venueWardIds: string[]) {
  if (!rows.length) return;
  OPEN_LOCATIONS.clear();
  for (const r of rows) {
    if (r.status === 'active') OPEN_LOCATIONS.add(r.id);
    for (const w of r.wards) if (!WARDS.some((x) => x.id === w.id)) WARDS.push({ id: w.id, locationId: r.id, number: w.number, venues: 0 });
    const wardIds = new Set(r.wards.map((w) => w.id));
    const venues = venueWardIds.filter((id) => wardIds.has(id)).length;
    const known = LOCATIONS.find((l) => l.id === r.id);
    const centre = known ?? LOCATIONS.find((l) => l.id === LAUNCH_LOCATION_ID)!;
    const next: LocationEntry = { ...known, id: r.id, nameEn: r.name_en, nameTa: r.name_ta, status: r.status, venues, courts: undefined, lat: centre.lat, lng: centre.lng };
    if (known) Object.assign(known, next);
    else LOCATIONS.push(next);
  }
  for (const l of LOCATIONS) if (!rows.some((r) => r.id === l.id)) l.status = 'soon';
}

export const getLocation = (id: string | null | undefined) => LOCATIONS.find((l) => l.id === id);
export const getWard = (id: string | null | undefined) => WARDS.find((w) => w.id === id);
export const wardsOf = (locationId: string) => WARDS.filter((w) => w.locationId === locationId);

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Nearest listed area to a GPS fix, or null if nothing is within `maxKm`. */
export function nearestLocation(lat: number, lng: number, maxKm = 25): LocationEntry | null {
  let best: { loc: LocationEntry; km: number } | null = null;
  for (const loc of LOCATIONS) {
    const km = haversineKm(lat, lng, loc.lat, loc.lng);
    if (!best || km < best.km) best = { loc, km };
  }
  return best && best.km <= maxKm ? best.loc : null;
}
