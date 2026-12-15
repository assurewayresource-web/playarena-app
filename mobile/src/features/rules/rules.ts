/**
 * The booking rules the admin can change (screen 46). Defaults are §6; `loadRules` replaces them from the database.
 * One object so every screen reads the current values.
 */
export const RULES = {
  /** §6: book up to 14 days ahead (today + 13). */
  advanceDays: 14,
  /** §6: max hours per player per day. */
  maxHoursPerDay: 3,
  /** §6: a slot is held for 10 minutes during checkout. */
  holdMinutes: 10,
  allowTransfer: false,
  boxingGuardian: true,
};
