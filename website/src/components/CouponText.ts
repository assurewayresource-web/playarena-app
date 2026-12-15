import { useT } from '@/i18n';
import type { Coupon, CouponProblem } from '@/lib/booking/coupons';
import { formatRupees } from '@/lib/booking/pricing';
import { slotRange } from '@/lib/format';
import { isSportCode } from '@/lib/profile';

/** Titles, small print and "why not" lines for coupons, built from the coupon's own rules (they come from the database). */
export function useCouponText() {
  const { t, lang } = useT();
  const date = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short' });
  };
  const range = (c: Coupon) => (c.window ? slotRange(c.window.from, c.window.to - c.window.from) : '');

  const title = (c: Coupon) => (c.kind === 'percent' ? t('web.coupons.percentTitle', { pct: c.value }) : t('web.coupons.flatTitle', { amount: Math.round(c.value / 100) }));

  const terms = (c: Coupon) =>
    [
      c.kind === 'percent' && c.maxDiscount ? t('web.coupons.cond.max', { amount: Math.round(c.maxDiscount / 100) }) : null,
      c.firstBookings ? t('web.coupons.cond.first', { count: c.firstBookings }) : null,
      c.days ? t(`web.coupons.cond.${c.days}`) : null,
      c.window ? t('web.coupons.cond.window', { range: range(c) }) : null,
      c.minHours ? t('web.coupons.cond.minHours', { count: c.minHours }) : null,
      c.minCourt ? t('web.coupons.cond.minCourt', { amount: Math.round(c.minCourt / 100) }) : null,
      c.sports?.length ? t('web.coupons.cond.sports', { sports: c.sports.map((s) => (isSportCode(s) ? t(`sports.${s}`) : s)).join(', ') }) : null,
      t('web.coupons.cond.until', { date: date(c.validUntil) }),
    ]
      .filter(Boolean)
      .join(' · ');

  const problem = (p: CouponProblem, c: Coupon | undefined) =>
    t(`web.coupons.problem.${p}`, {
      range: c ? range(c) : '',
      count: p === 'firstOnly' ? (c?.firstBookings ?? 1) : (c?.minHours ?? 0),
      amount: c?.minCourt ? formatRupees(c.minCourt).slice(1) : '',
    });

  return { title, terms, problem };
}
