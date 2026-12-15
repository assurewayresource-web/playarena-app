import { db, limit } from '@/lib/supabase';
import { VENUES } from '@/features/venues/catalog';

import { LOCATIONS, OPEN_LOCATIONS, WARDS, type LocationEntry } from './catalog';

type Row = { id: string; name_en: string; name_ta: string; status: 'active' | 'soon'; wards: { id: string; number: number }[] };

/**
 * Brings the areas and wards an admin manages into the lists the player screens read, and records which areas are open.
 * Areas that exist only in the bundled sample list stay (shown as "Soon"). Run after the venues are loaded so counts match.
 */
export async function loadLocations(): Promise<void> {
  try {
    const { data, error } = await db().from('locations').select('id, name_en, name_ta, status, wards(id, number)').abortSignal(limit());
    if (error || !Array.isArray(data) || !data.length) return;
    const rows = data as unknown as Row[];
    OPEN_LOCATIONS.clear();
    for (const r of rows) {
      if (r.status === 'active') OPEN_LOCATIONS.add(r.id);
      for (const w of r.wards) {
        if (!WARDS.some((x) => x.id === w.id)) WARDS.push({ id: w.id, locationId: r.id, number: w.number, venues: 0 });
      }
      const wardIds = new Set(r.wards.map((w) => w.id));
      const venues = VENUES.filter((v) => wardIds.has(v.wardId)).length;
      const known = LOCATIONS.find((l) => l.id === r.id);
      const next: LocationEntry = { ...known, id: r.id, nameEn: r.name_en, nameTa: r.name_ta, status: r.status, venues: known ? Math.max(venues, 0) : venues };
      if (known) Object.assign(known, next);
      else LOCATIONS.push(next);
    }
  } catch {
    // Offline: the bundled list stays.
  }
}
