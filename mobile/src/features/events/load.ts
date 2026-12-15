import { create } from 'zustand';

import { db, limit } from '@/lib/supabase';
import type { SportCode } from '@/features/profile/types';

/** A tournament or event an admin posted. */
export type LiveEvent = {
  id: string;
  locationId: string;
  venueId: string | null;
  sport: SportCode | null;
  titleEn: string;
  titleTa: string;
  descriptionEn: string | null;
  descriptionTa: string | null;
  startsOn: string; // yyyy-mm-dd
  endsOn: string | null;
  startHour: number | null;
  imageUrl: string | null;
  /** A venue typed in by the admin that is not in the app's list. */
  venueName: string | null;
};

type Row = {
  id: string;
  location_id: string;
  venue_id: string | null;
  sport_code: SportCode | null;
  title_en: string;
  title_ta: string | null;
  description_en: string | null;
  description_ta: string | null;
  starts_on: string;
  ends_on: string | null;
  start_hour: number | null;
  image_url: string | null;
  venue_name?: string | null;
};

export const useLiveEvents = create<{ events: LiveEvent[] }>()(() => ({ events: [] }));

export const toEvent = (r: Row): LiveEvent => ({
  id: r.id,
  locationId: r.location_id,
  venueId: r.venue_id,
  sport: r.sport_code,
  titleEn: r.title_en,
  titleTa: r.title_ta || r.title_en,
  descriptionEn: r.description_en,
  descriptionTa: r.description_ta || r.description_en,
  startsOn: r.starts_on,
  endsOn: r.ends_on,
  startHour: r.start_hour,
  imageUrl: r.image_url,
  venueName: r.venue_name?.trim() || null,
});

/** Reads the events customers may see (the database hides drafts and finished ones). Quietly keeps the old list on failure. */
export async function loadEvents(): Promise<void> {
  try {
    const { data, error } = await db().from('events').select('*').eq('status', 'published').order('starts_on').abortSignal(limit());
    if (error || !Array.isArray(data)) return;
    useLiveEvents.setState({ events: (data as Row[]).map(toEvent) });
  } catch {
    // Offline or the events table does not exist yet: Home just shows no events.
  }
}
