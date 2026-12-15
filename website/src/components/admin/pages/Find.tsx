'use client';

import { useEffect, useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { BookingRow } from '@/lib/backend/types';
import { slotRange } from '@/lib/format';

import { Icon } from '../../Icon';
import { inputClass } from '../../Overlay';
import { Card } from '../../ui';
import { BookingCard, StatusPill } from '../BookingBits';
import { AdminTitle, AreaSelect, LoadState, Panel, todayKey, useAdminData } from '../kit';
import { bookingsAt, unitName, venuesIn } from '../shared';

/** Web page 30 — Find booking (app screen 39): by booking ID, mobile or name; today's bookings beside it. */
export function FindPage() {
  const { t } = useT();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [area, setArea] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const base = useAdminData(async () => {
    const [venues, areas, today] = await Promise.all([backend.adminVenues(), backend.adminLocations(), backend.adminBookings(todayKey())]);
    return { venues, areas, today: today.filter((b) => b.slot_date === todayKey()) };
  }, []);
  const found = useAdminData<BookingRow[] | null>(() => (query.trim().length >= 3 ? backend.findBookings(query) : Promise.resolve(null)), [query]);

  // Search as the admin types (a short pause first).
  useEffect(() => {
    const id = setTimeout(() => setQuery(text), 300);
    return () => clearTimeout(id);
  }, [text]);

  const results = found.data ?? null;
  const shown = picked ? [...(results ?? []), ...(base.data?.today ?? [])].filter((b) => b.code === picked).slice(0, 1) : (results ?? []);

  return (
    <>
      <AdminTitle title={t('admin.findBooking')} actions={base.data && <AreaSelect areas={base.data.areas} value={area} onChange={setArea} />} />
      <div className="max-w-[660px]">
        <label className="relative block">
          <span className="sr-only">{t('admin.searchHint')}</span>
          <Icon name="search" size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPicked(null);
            }}
            placeholder={t('admin.searchHint')}
            className={`${inputClass(false)} h-13 pl-11 text-[16px] font-semibold`}
          />
        </label>
        <p className="mt-1.5 text-[13px] text-muted">{t('web.admin.searchNote')}</p>
      </div>
      <LoadState loaded={base}>
        {() => {
          const d = base.data!;
          const today = bookingsAt(d.today, venuesIn(d.venues, d.areas, area)).sort((a, b) => a.start_hour - b.start_hour || a.code.localeCompare(b.code));
          return (
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,440px)_1fr]">
              <div className="flex flex-col gap-3">
                {query.trim().length >= 3 && !picked && found.loading && <div className="h-40 animate-pulse rounded-2xl bg-bg2" />}
                {query.trim().length >= 3 && !picked && !found.loading && results?.length === 0 && (
                  <Card className="p-6 text-center">
                    <p className="font-bold">{t('admin.noMatch')}</p>
                    <p className="mt-1 text-[13px] text-muted">{t('web.admin.noMatchHint')}</p>
                  </Card>
                )}
                {found.error && <p className="text-[14px] text-error">{found.error}</p>}
                {shown.map((b) => (
                  <BookingCard key={b.code} b={b} venues={d.venues} />
                ))}
                {!query && !picked && (
                  <Card className="p-6 text-center text-[14px] text-muted">
                    <Icon name="search" size={26} className="mx-auto mb-2 text-muted2" />
                    {t('web.admin.findEmpty')}
                  </Card>
                )}
              </div>
              <Panel title={t('admin.todays')} actions={<span className="text-[13px] text-muted">{t('admin.bookingCount', { count: today.length })}</span>}>
                {today.length === 0 ? (
                  <p className="text-[14px] text-muted">{t('web.admin.noneToday')}</p>
                ) : (
                  <div className="-mx-5 overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-[14px]">
                      <thead className="bg-bg3 text-[12px] text-muted">
                        <tr>
                          <th className="px-5 py-2 font-semibold">{t('web.admin.time')}</th>
                          <th className="py-2 font-semibold">{t('admin.field_customer')}</th>
                          <th className="py-2 font-semibold">{t('web.admin.sportCourt')}</th>
                          <th className="py-2 font-semibold">{t('web.admin.bookingId')}</th>
                          <th className="px-5 py-2 font-semibold">{t('admin.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {today.map((b) => (
                          <tr
                            key={b.code}
                            tabIndex={0}
                            onClick={() => setPicked(b.code)}
                            onKeyDown={(e) => e.key === 'Enter' && setPicked(b.code)}
                            className={`cursor-pointer hover:bg-bg3 ${picked === b.code ? 'bg-primary50' : ''}`}
                          >
                            <td className="whitespace-nowrap px-5 py-3 font-bold">{slotRange(b.start_hour, b.hours)}</td>
                            <td className="py-3">
                              {b.customer_name || t('admin.deletedUser')} · {b.players}
                            </td>
                            <td className="py-3">
                              {t(`sports.${b.sport_code}`)} · {unitName(b.sport_code, b.court_no, t)}
                            </td>
                            <td className="py-3">{b.code}</td>
                            <td className="px-5 py-3">
                              <StatusPill b={b} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          );
        }}
      </LoadState>
    </>
  );
}
