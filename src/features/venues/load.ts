import { createClient } from '@supabase/supabase-js';

import { VENUES } from './catalog';
import { mergeCatalog, type VenueRow } from './remote';
import { isTestBuild } from '@/lib/testBuild';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const SELECT = '*, venue_sports(*, courts(number), equipment_items(code, name_en, name_ta, price, per_player))';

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
    const { data, error } = await supabase.from('venues').select(SELECT).abortSignal(abort.signal);
    if (error) throw new Error(error.message);
    if (!data?.length) return;
    const fallback = { cover: require('../../../assets/images/sports/badminton-hall.jpg'), photos: {}, gallery: [] };
    VENUES.splice(0, VENUES.length, ...mergeCatalog(VENUES, data as VenueRow[], fallback, isTestBuild));
    if (__DEV__) console.log(`Venues: ${data.length} from Supabase, ${VENUES.length} shown`);
  } catch (e) {
    console.warn('Venues: using the bundled list.', e instanceof Error ? e.message : e);
  } finally {
    clearTimeout(timer);
  }
}
