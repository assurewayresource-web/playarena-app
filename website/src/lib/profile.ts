/** Mirrors mobile/src/features/profile/types.ts (profiles columns in Overview §7). */
export const SPORT_CODES = ['badminton', 'table_tennis', 'chess', 'boxing'] as const;
export type SportCode = (typeof SPORT_CODES)[number];

export const GENDERS = ['male', 'female', 'undisclosed'] as const;
export type Gender = (typeof GENDERS)[number];

export type Language = 'en' | 'ta';

export type Profile = {
  fullName: string;
  email: string | null;
  /** ISO date, e.g. "1998-06-12". */
  dob: string;
  /** Optional (owner decision, 13 Dec 2026: gender only; no skill level or play times). */
  gender: Gender | null;
  /** Ordered as chosen; shown first on Home. */
  sports: SportCode[];
  language: Language;
  /** No ward step (owner decision, 13 Dec 2026). */
  locationId: string | null;
};

export type ProfileDraft = Partial<Profile> & { uid: string };

/** Photo for each sport tile (same images as the app). */
export const SPORT_IMAGES: Record<SportCode, string> = {
  badminton: '/images/sports/badminton-hall.jpg',
  table_tennis: '/images/welcome-hero.jpg',
  chess: '/images/sports/chess.jpg',
  boxing: '/images/sports/boxing.jpg',
};

export const isSportCode = (v: unknown): v is SportCode => SPORT_CODES.includes(v as SportCode);
