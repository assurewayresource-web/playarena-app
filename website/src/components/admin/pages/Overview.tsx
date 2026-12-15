'use client';

import Link from 'next/link';
import { useState } from 'react';

import { useT } from '@/i18n';
import { change, overview, type Period } from '@/lib/admin/stats';
import { eachDay } from '@/lib/admin/reports';
import { backend } from '@/lib/backend';
import { formatRupees } from '@/lib/booking/pricing';
import { shortDate } from '@/lib/dates';
import { parseDateKey } from '@/lib/booking/useHold';

import { Icon, type IconName } from '../../Icon';
import { Card, Segmented } from '../../ui';
import { AdminTitle, AreaSelect, LoadState, Panel, plusDays, todayKey, useAdminData } from '../kit';
import { bookingsAt, courtHoursPerDay, unitName, venueLabel, venuesIn } from '../shared';

const localDay = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Web page 29 — Admin overview (app screen 38). */
export function OverviewPage() {
  const { t, lang } = useT();
  const [period, setPeriod] = useState<Period>('week');
  const [area, setArea] = useState<string | null>(null);
  const data = useAdminData(async () => {
    const [venues, areas, bookings, coupons, tickets] = await Promise.all([
      backend.adminVenues(),
      backend.adminLocations(),
      backend.adminBookings(plusDays(todayKey(), -70)),
      backend.adminCoupons(),
      backend.tickets(),
    ]);
    return { venues, areas, bookings, coupons, tickets };
  }, []);

  const tiles: { href: string; key: string; icon: IconName }[] = [
    { href: '/admin/venues', key: 'admin.venues', icon: 'building' },
    { href: '/admin/courts', key: 'admin.sportsCourts', icon: 'court' },
    { href: '/admin/pricing', key: 'admin.pricing', icon: 'rupee' },
    { href: '/admin/blocks', key: 'admin.holidays', icon: 'calendar' },
    { href: '/admin/coupons', key: 'admin.coupons', icon: 'tag' },
    { href: '/admin/find', key: 'admin.findBooking', icon: 'search' },
  ];

  return (
    <>
      <AdminTitle
        title={t('admin.overview')}
        actions={
          <>
            <Segmented label={t('web.admin.period')} value={period} onChange={setPeriod} options={(['today', 'week', 'month'] as const).map((p) => ({ value: p, label: t(`admin.period_${p}`) }))} />
            {data.data && <AreaSelect areas={data.data.areas} value={area} onChange={setArea} />}
          </>
        }
      />
      <LoadState loaded={data}>
        {() => {
          const d = data.data!;
          const shown = venuesIn(d.venues, d.areas, area);
          const list = bookingsAt(d.bookings, shown);
          const stats = overview(list, period, new Date(), courtHoursPerDay(shown));
          const cards = (['revenue', 'bookings', 'occupancy', 'refunds'] as const).map((key) => {
            const value = stats.current[key];
            return { key, text: key === 'occupancy' ? `${value}%` : key === 'bookings' ? String(value) : formatRupees(value), delta: change(value, stats.previous[key]), bad: key === 'refunds' };
          });

          // Bars: bookings made per day over the period (the last 7 days for "Today").
          const today = todayKey();
          const days =
            period === 'month'
              ? eachDay(`${today.slice(0, 8)}01`, today)
              : period === 'week'
                ? eachDay(plusDays(today, -((new Date().getDay() + 6) % 7)), plusDays(today, 6 - ((new Date().getDay() + 6) % 7)))
                : eachDay(plusDays(today, -6), today);
          const counts = days.map((day) => ({ day, n: list.filter((b) => b.status === 'confirmed' && localDay(b.created_at) === day).length }));
          const max = Math.max(1, ...counts.map((c) => c.n));

          const attention = [
            ...shown.flatMap((v) =>
              v.venue_sports.flatMap((s) =>
                s.courts
                  .filter((c) => c.status === 'maintenance')
                  .map((c) => ({
                    id: `c${c.id}`,
                    icon: 'alert' as IconName,
                    tone: 'warning',
                    title: t('admin.underMaintenance', { unit: `${t(`sports.${s.sport_code}`)} · ${unitName(s.sport_code, c.number, t)}` }),
                    sub: venueLabel(v, lang),
                    href: `/admin/courts?venue=${v.id}`,
                  })),
              ),
            ),
            // Same as the app: an active venue without a Google Maps link can't give players exact directions.
            ...shown
              .filter((v) => v.status === 'active' && !v.map_url)
              .map((v) => ({
                id: `m${v.id}`,
                icon: 'pin' as IconName,
                tone: 'warning',
                title: t('admin.noMapLink', { name: venueLabel(v, lang) }),
                sub: t('admin.noMapLinkHint'),
                href: '/admin/venues',
              })),
            ...shown
              .filter((v) => v.status === 'draft')
              .map((v) => ({ id: v.id, icon: 'building' as IconName, tone: 'neutral', title: t('admin.isDraft', { name: venueLabel(v, lang) }), sub: t('admin.draftHint'), href: '/admin/venues' })),
            ...d.coupons
              .filter((c) => c.active && c.total_limit && c.used_count >= c.total_limit * 0.9 && c.valid_until >= today)
              .map((c) => ({
                id: `k${c.code}`,
                icon: 'tag' as IconName,
                tone: 'warning',
                title: t('web.admin.couponNearLimit', { code: c.code }),
                sub: t('admin.usedOf', { used: c.used_count, total: c.total_limit! }),
                href: '/admin/coupons',
              })),
            ...(d.tickets.filter((x) => x.status === 'open').length
              ? [
                  {
                    id: 'tickets',
                    icon: 'inbox' as IconName,
                    tone: 'primary',
                    title: t('web.admin.openTickets', { count: d.tickets.filter((x) => x.status === 'open').length }),
                    sub: t('admin.support'),
                    href: '/admin/support',
                  },
                ]
              : []),
          ];

          return (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {cards.map((c) => (
                  <Card key={c.key} className="p-4 md:p-5">
                    <p className="text-[14px] text-muted">{t(`admin.stat_${c.key}`)}</p>
                    <p className="mt-1 truncate text-[22px] font-extrabold md:text-[28px]">{c.text}</p>
                    <p className={`mt-0.5 text-[12px] font-semibold ${c.delta === null ? 'text-muted2' : c.delta >= 0 !== c.bad ? 'text-success' : 'text-error'}`}>
                      {c.delta === null ? t('admin.noCompare') : t(`admin.vs_${period}`, { pct: `${c.delta >= 0 ? '+' : ''}${c.delta}%` })}
                    </p>
                  </Card>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="flex min-w-0 flex-col gap-5">
                  <Panel title={t(`web.admin.chart_${period}`)} sub={max === 1 && counts.every((c) => c.n === 0) ? t('web.admin.noBookingsYet') : undefined}>
                    <div className="flex h-56 items-end gap-1.5 overflow-x-auto" role="img" aria-label={counts.map((c) => `${c.day}: ${c.n}`).join(', ')}>
                      {counts.map((c) => (
                        <div key={c.day} className="flex min-w-6 flex-1 flex-col items-center justify-end gap-1 self-stretch">
                          <span className="text-[11px] text-muted">{c.n || ''}</span>
                          <div className={`w-full rounded-t-md ${c.day === today ? 'bg-primary' : 'bg-primary200'}`} style={{ height: `${Math.max(2, (c.n / max) * 100)}%` }} />
                          <span className="whitespace-nowrap text-[11px] text-muted">{days.length > 7 ? Number(c.day.slice(8)) : t(`sport.wd${parseDateKey(c.day).getDay()}`)}</span>
                        </div>
                      ))}
                    </div>
                  </Panel>
                  <Panel title={t('admin.manage')}>
                    <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
                      {tiles.map((tile) => (
                        <Link key={tile.href} href={tile.href} className="flex flex-col items-center gap-2 rounded-xl border border-line p-3 text-center text-[13px] font-semibold hover:bg-bg3">
                          <span className="flex size-10 items-center justify-center rounded-xl bg-primary50 text-primary">
                            <Icon name={tile.icon} size={20} />
                          </span>
                          {t(tile.key)}
                        </Link>
                      ))}
                    </div>
                  </Panel>
                </div>
                <Panel title={t('admin.attention')}>
                  {attention.length === 0 ? (
                    <p className="text-[14px] text-muted">{t('web.admin.allGood')}</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {attention.map((a) => (
                        <li key={a.id}>
                          <Link href={a.href} className="flex items-center gap-3 py-3 hover:opacity-80">
                            <span
                              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${a.tone === 'warning' ? 'bg-warning-bg text-warning' : a.tone === 'primary' ? 'bg-primary50 text-primary' : 'bg-bg2 text-ink2'}`}
                            >
                              <Icon name={a.icon} size={18} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-bold">{a.title}</span>
                              <span className="block text-[12px] text-muted">{a.sub}</span>
                            </span>
                            <Icon name="right" size={18} className="text-muted2" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </div>
              <p className="text-[12px] text-muted2">{t('web.admin.asOf', { date: shortDate(new Date(), t, lang) })}</p>
            </div>
          );
        }}
      </LoadState>
    </>
  );
}
