/** Cancellation and refund rules (§6). Money is integer paise. */

export type CancelTier = 'early' | 'late' | 'closed';
export type PayMethod = 'upi' | 'card' | 'netbanking';

/** Charge in percent per tier; `closed` = cancellation not allowed. */
export const CHARGE_PERCENT: Record<Exclude<CancelTier, 'closed'>, number> = { early: 10, late: 50 };

const HOUR = 3_600_000;

/** Local time the slot starts. `date` is "YYYY-MM-DD". */
export function slotStart(date: string, hour: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, hour);
}

export function cancelTier(start: Date, now: Date): CancelTier {
  const left = start.getTime() - now.getTime();
  return left >= 24 * HOUR ? 'early' : left >= 6 * HOUR ? 'late' : 'closed';
}

/** Charge is rounded to the rupee; the refund is the rest, so the two always add up to what was paid. */
export function refundFor(paid: number, tier: Exclude<CancelTier, 'closed'>): { charge: number; refund: number } {
  const charge = Math.round((paid * CHARGE_PERCENT[tier]) / 100 / 100) * 100;
  return { charge, refund: paid - charge };
}

/** Upper end of §6's refund timing: UPI 1–3, card / net banking 5–7 working days (Sat and Sun skipped). */
export function expectedRefundDate(method: PayMethod, from: Date): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let left = method === 'upi' ? 3 : 7;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left--;
  }
  return d;
}
