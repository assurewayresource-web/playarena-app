/**
 * The booking rules the admin sets on web page 34 / app screen 46 (`booking_rules`, one row per location).
 * Defaults are §6 of the brief; `refreshLive` replaces them from the database, the same way the app's `loadRules` does.
 * One object, so every page reads the current values.
 */
export const RULES = {
  /** §6: book up to 14 days ahead (today + 13). */
  advanceDays: 14,
  /** §6: max hours per player per day, across all venues. */
  maxHoursPerDay: 3,
  /** §6: a slot is held for 10 minutes during checkout. */
  holdMinutes: 10,
  /** "Allow booking transfer": the player on the ticket can be changed. */
  allowTransfer: false,
  /** Ask for a guardian when a boxing player is under 18. */
  boxingGuardian: true,
};

export type BookingRules = typeof RULES;
