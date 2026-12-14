import type { Gender, Profile, SportCode } from './types';

/** A `profiles` row (supabase/migrations/0002_profiles.sql). */
export type ProfileRow = {
  id: string;
  full_name: string;
  email: string | null;
  dob: string;
  gender: Gender | null;
  sports: SportCode[];
  language: Profile['language'];
  location_id: string | null;
};

export const toRow = (id: string, p: Profile): ProfileRow => ({
  id,
  full_name: p.fullName,
  email: p.email,
  dob: p.dob,
  gender: p.gender,
  sports: p.sports,
  language: p.language,
  location_id: p.locationId,
});

/** `notifications` is this phone's own answer: a new phone passes `null`, so it gets asked. */
export const fromRow = (row: ProfileRow, notifications: Profile['notifications']): Profile => ({
  fullName: row.full_name,
  email: row.email,
  dob: row.dob,
  gender: row.gender,
  sports: row.sports,
  language: row.language,
  locationId: row.location_id,
  notifications,
});
