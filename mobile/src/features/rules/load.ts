import { createClient } from '@supabase/supabase-js';

import { COUPONS, type Coupon } from '@/features/booking/coupons';
import { CHARGE_PERCENT } from '@/features/booking/cancellation';
import { LAUNCH_LOCATION_ID } from '@/features/location/catalog';

import { RULES } from './rules';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export type CouponRow = {
  code: string;
  kind: 'percent' | 'flat';
  value: number;
  max_discount: number | null;
  valid_from: string;
  valid_until: string;
  sports: string[] | null;
  location_ids: string[] | null;
  window_from: number | null;
  window_to: number | null;
  days: 'weekdays' | 'weekends' | null;
  min_hours: number | null;
  min_court: number | null;
  first_bookings: number | null;
};

export const toCoupon = (r: CouponRow): Coupon => ({
  code: r.code,
  percent: r.kind === 'percent' ? r.value : undefined,
  flat: r.kind === 'flat' ? r.value : undefined,
  maxDiscount: r.max_discount ?? undefined,
  window: r.window_from !== null && r.window_to !== null ? { from: r.window_from, to: r.window_to } : undefined,
  days: r.days ?? undefined,
  minHours: r.min_hours ?? undefined,
  minCourt: r.min_court ?? undefined,
  firstBookings: r.first_bookings ?? undefined,
  sports: r.sports ?? undefined,
  locationIds: r.location_ids ?? undefined,
  validFrom: r.valid_from,
  validUntil: r.valid_until,
});

/** Booking rules and coupons the admin manages. On any failure the built-in defaults and sample coupons stay. */
export async function loadRules(timeoutMs = 4000): Promise<void> {
  if (!url || !key) return;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const rules = await supabase.from('booking_rules').select('*').eq('location_id', LAUNCH_LOCATION_ID).abortSignal(abort.signal).maybeSingle();
    if (!rules.error && rules.data) {
      const r = rules.data;
      RULES.advanceDays = r.advance_days;
      RULES.maxHoursPerDay = r.max_hours_per_day;
      RULES.holdMinutes = r.hold_minutes;
      RULES.allowTransfer = r.allow_transfer;
      RULES.boxingGuardian = r.boxing_guardian;
      CHARGE_PERCENT.early = r.early_charge_pct;
      CHARGE_PERCENT.late = r.late_charge_pct;
    }
    const coupons = await supabase.from('coupons').select('*').abortSignal(abort.signal);
    if (!coupons.error && coupons.data) COUPONS.splice(0, COUPONS.length, ...(coupons.data as CouponRow[]).map(toCoupon));
  } catch (e) {
    console.warn('Rules: using the defaults.', e instanceof Error ? e.message : e);
  } finally {
    clearTimeout(timer);
  }
}
