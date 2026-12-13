import type { Language } from '@/i18n';

/** Mirrors the `profiles` columns in Overview §7. */
export const SPORT_CODES = ['badminton', 'table_tennis', 'chess', 'boxing'] as const;
export type SportCode = (typeof SPORT_CODES)[number];

export const GENDERS = ['male', 'female', 'undisclosed'] as const;
export type Gender = (typeof GENDERS)[number];

export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export const PLAY_TIMES = ['morning', 'afternoon', 'evening', 'weekends'] as const;
export type PlayTime = (typeof PLAY_TIMES)[number];

export type Profile = {
  fullName: string;
  email: string | null;
  /** ISO date, e.g. "1998-06-12". */
  dob: string;
  gender: Gender | null;
  skillLevel: SkillLevel | null;
  playTimes: PlayTime[];
  /** Ordered as chosen; shown first on Home (§8.2 #8). */
  sports: SportCode[];
  language: Language;
  /** Set on screen 9 / 10 (profiles.location_id, ward_id in §7). */
  locationId: string | null;
  wardId: string | null;
  /** Result of screen 11. `null` = not asked yet. */
  notifications: NotificationChoice | null;
};

export type NotificationChoice = 'allowed' | 'denied' | 'skipped';

/** What screens 6–8 collect; location, ward and notifications are added by screens 9–11. */
export type ProfileCore = Omit<Profile, 'locationId' | 'wardId' | 'notifications'>;

export type ProfileDraft = Partial<Profile> & { uid: string };
