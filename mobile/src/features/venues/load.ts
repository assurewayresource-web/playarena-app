import { createClient } from '@supabase/supabase-js';

import { VENUES } from './catalog';
import { mergeCatalog, type VenueRow } from './remote';

/** The venues bundled with the app, kept so a venue published later still finds its own photos. */
const BUNDLED = [...VENUES];

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Newest first: each older shape works before the matching database script has been run.
const SELECTS = [
  '*, venue_sports(*, price_rules(days, start_hour, end_hour, price, priority), courts(number, status, operating_days), equipment_items(code, name_en, name_ta, price, per_player))',
  '*, venue_sports(*, courts(number, status, operating_days), equipment_items(code, name_en, name_ta, price, per_player))',
  '*, venue_sports(*, courts(number), equipment_items(code, name_en, name_ta, price, per_player))',
];

/**
 * Replaces the bundled venues with the database's before any screen reads them.
 * With no keys, no network or an empty answer, the bundled sample venues stay.
 */
export async function loadCatalog(timeoutMs = 4000): Promise<void> {
  if (!url || !key) return;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const read = (select: string) => supabase.from('venues').select(select).abortSignal(abort.signal);
    let data: unknown;
    let error: { message: string } | null = null;
    for (const select of SELECTS) {
      ({ data, error } = await read(select));
      if (!error) break;
    }
    if (error) throw new Error(error.message);
    if (!Array.isArray(data) || !data.length) return;
    const fallback = { cover: require('../../../assets/images/sports/badminton-hall.jpg'), photos: {}, gallery: [] };
    VENUES.splice(0, VENUES.length, ...mergeCatalog(BUNDLED, data as unknown as VenueRow[], fallback, false));
    if (__DEV__) console.log(`Venues: ${data.length} from Supabase, ${VENUES.length} shown`);
  } catch (e) {
    console.warn('Venues: using the bundled list.', e instanceof Error ? e.message : e);
  } finally {
    clearTimeout(timer);
  }
}
