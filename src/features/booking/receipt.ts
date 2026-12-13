import { GST_PERCENT } from './pricing.ts';

/**
 * Splits a GST-inclusive total (paise) into the taxable value and the intra-state halves (§8.3: CGST 9% + SGST 9%).
 * The taxable value is rounded to the rupee, matching how `quote` rounds, so the three lines add up to the total.
 */
export function taxSplit(total: number): { base: number; cgst: number; sgst: number } {
  const base = Math.round(total / 100 / (1 + GST_PERCENT / 100)) * 100;
  const half = (total - base) / 2;
  return { base, cgst: half, sgst: half };
}
