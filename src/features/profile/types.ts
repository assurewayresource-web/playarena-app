import type { Language } from '@/i18n';

/** Mirrors the `profiles` columns in Overview §7. */
export const SPORT_CODES = ['badminton', 'table_tennis', 'chess', 'boxing'] as const;
export type SportCode = (typeof SPORT_CODES)[number];

export const GENDERS = ['male', 'female', 'undisclosed'] as const;
export type Gender = (typeof GENDERS)[number];

export type Profile = {
  fullName: string;
  email: string | null;
  /** ISO date, e.g. "1998-06-12". */
  dob: string;
  /** Optional (owner decision, 13 Dec 2026: gender only; no skill level or play times). */
  gender: Gender | null;
  /** Ordered as chosen; shown first on Home (§8.2 #8). */
  sports: SportCode[];
  language: Language;
  /** Set on screen 9 (profiles.location_id in §7). No ward step (owner decision, 13 Dec 2026). */
  locationId: string | null;
  /** Result of screen 11. `null` = not asked yet. */
  notifications: NotificationChoice | null;
};

export type NotificationChoice = 'allowed' | 'denied' | 'skipped';

/** What the two Create profile steps collect; location and notifications are added afterwards. */
export type ProfileCore = Omit<Profile, 'locationId' | 'notifications'>;

export type ProfileDraft = Partial<Profile> & { uid: string };
