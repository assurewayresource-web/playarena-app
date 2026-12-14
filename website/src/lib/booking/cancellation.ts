/**
 * Cancellation & refund rules (§5.3, §6). All money is integer paise.
 * TODO(backend): `cancel-booking` computes the real charge; this is the preview shown to the player.
 */

export type CancelTier = 'early' | 'late' | 'closed';
export type PayMethod = 'upi' | 'card' | 'netbanking';

const HOUR = 3_600_000;

/** ≥ 24 h before start → 10% charge · 6 – 24 h → 50% · < 6 h → not allowed. Exactly 24 h and exactly 6 h fall in the cheaper tier. */
export function cancelTier(startsAt: Date, now: Date): CancelTier {
  const hours = (startsAt.getTime() - now.getTime()) / HOUR;
  if (hours >= 24) return 'early';
  if (hours >= 6) return 'late';
  return 'closed';
}

export const CHARGE_PERCENT: Record<Exclude<CancelTier, 'closed'>, number> = { early: 10, late: 50 };

export type CancelTerms =
  | { allowed: true; tier: 'early' | 'late'; chargePercent: number; charge: number; refund: number }
  | { allowed: false; tier: 'closed' };

/** Worked example: ₹519 paid, cancelled ≥ 24 h before → charge ₹52, refund ₹467. */
export function cancelTerms(paidPaise: number, startsAt: Date, now: Date): CancelTerms {
  const tier = cancelTier(startsAt, now);
  if (tier === 'closed') return { allowed: false, tier };
  const chargePercent = CHARGE_PERCENT[tier];
  const charge = Math.round((paidPaise * chargePercent) / 100 / 100) * 100;
  return { allowed: true, tier, chargePercent, charge, refund: paidPaise - charge };
}

/** Refund timing text (§6): UPI 1 – 3 working days; card / net banking 5 – 7. */
export const REFUND_DAYS: Record<PayMethod, { min: number; max: number }> = {
  upi: { min: 1, max: 3 },
  card: { min: 5, max: 7 },
  netbanking: { min: 5, max: 7 },
};

/** `days` working days (Mon–Fri) after `from`. Mon 14 Dec + 3 → Thu 17 Dec. */
export function addWorkingDays(from: Date, days: number): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d;
}
