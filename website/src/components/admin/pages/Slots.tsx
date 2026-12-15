'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { blockOnDate, weekdayOf } from '@/lib/admin/blocks';
import { backend } from '@/lib/backend';
import { parseDateKey } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { slotRange } from '@/lib/format';

import { Icon } from '../../Icon';
import { inputClass, Modal } from '../../Overlay';
import { Button } from '../../ui';
import { BookingCard } from '../BookingBits';
import { AdminTitle, LoadState, Panel, plusDays, todayKey, useAdminData } from '../kit';
import { hourOf, unitName, venueLabel } from '../shared';
import { VenuePicker } from './Courts';

type Cell = { hour: number; state: 'booked' | 'free' | 'blocked' | 'past'; code?: string };

/** App "Slots & bookings": one venue on one day; for every court, which hours are booked, free, blocked or over. */
export function SlotsPage() {
  const { t, lang } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [day, setDay] = useState(todayKey());
  const [open, setOpen] = useState<string | null>(null);
  const venues = useAdminData(() => backend.adminVenues(), []);
  const venueId = params.get('venue') ?? venues.data?.[0]?.id ?? '';
  const data = useAdminData(async () => {
    if (!venueId) return null;
    const [list, blocks] = await Promise.all([backend.reportBookings(day, day), backend.blocks(venueId)]);
    return { list: list.filter((b) => b.slot_date === day && b.venue_id === venueId), blocks: blocks.filter((b) => blockOnDate(b, day)) };
  }, [day, venueId]);

  const venue = venues.data?.find((v) => v.id === venueId);
  const now = new Date();
  const today = todayKey();

  return (
    <>
      <AdminTitle
        title={t('admin.slotsTitle')}
        sub={venue ? `${venueLabel(venue, lang)} · ${shortDate(parseDateKey(day), t, lang)}` : undefined}
        actions={
          <>
            {venues.data && venue && <VenuePicker venues={venues.data} value={venue.id} onChange={(id) => router.replace(`/admin/slots?venue=${id}`)} />}
            <Button variant="outline" size="sm" aria-label={t('web.admin.prevDay')} onClick={() => setDay(plusDays(day, -1))}>
              <Icon name="left" size={16} />
            </Button>
            <input type="date" aria-label={t('admin.slotsFor')} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className={`${inputClass(false)} h-9 w-auto text-[14px]`} />
            <Button variant="outline" size="sm" aria-label={t('web.admin.nextDay')} onClick={() => setDay(plusDays(day, 1))}>
              <Icon name="right" size={16} />
            </Button>
          </>
        }
      />
      <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
        {t('admin.slotsHint')}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded bg-primary" /> {t('admin.slotsBooked')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded bg-primary50 ring-1 ring-primary200" /> {t('admin.slotsFree')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded bg-line" /> {t('admin.slotsClosed')}
        </span>
      </p>
      <LoadState loaded={venues}>
        {() =>
          !venue ? (
            <p className="text-muted">{t('web.admin.noVenues')}</p>
          ) : (
            <LoadState loaded={data}>
              {() => {
                const d = data.data;
                if (!d) return null; // the venue list arrived after the first load

                const opens = hourOf(venue.opens_at);
                const closes = hourOf(venue.closes_at);
                const weekday = weekdayOf(day);
                const mine = d.list.filter((b) => b.status === 'confirmed');
                const booking = d.list.find((b) => b.code === open);
                return (
                  <div className="grid gap-5 xl:grid-cols-2">
                    {venue.venue_sports.length === 0 && <p className="text-muted">{t('web.admin.noSports')}</p>}
                    {venue.venue_sports.map((s) => (
                      <Panel key={s.id} title={t(`sports.${s.sport_code}`)}>
                        <ul className="divide-y divide-line">
                          {[...s.courts]
                            .sort((a, b) => a.number - b.number)
                            .map((c) => {
                              const label = c.name ?? unitName(s.sport_code, c.number, t);
                              const unavailable = c.status !== 'active' ? t('admin.slotsNA') : !c.operating_days.includes(weekday) ? t('admin.slotsClosedDay') : null;
                              const cells: Cell[] = [];
                              if (!unavailable)
                                for (let h = opens; h < closes; h++) {
                                  const hit = mine.find((b) => b.sport_code === s.sport_code && b.court_no === c.number && h >= b.start_hour && h < b.start_hour + b.hours);
                                  const blocked = d.blocks.some(
                                    (b) => (b.sport_code === null || b.sport_code === s.sport_code) && (b.court_no === null || b.court_no === c.number) && (b.start_hour === null || (h >= b.start_hour && h < (b.end_hour ?? 24))),
                                  );
                                  const past = day < today || (day === today && h <= now.getHours());
                                  cells.push(hit ? { hour: h, state: 'booked', code: hit.code } : blocked ? { hour: h, state: 'blocked' } : past ? { hour: h, state: 'past' } : { hour: h, state: 'free' });
                                }
                              const booked = cells.filter((x) => x.state === 'booked').length;
                              const free = cells.filter((x) => x.state === 'free').length;
                              return (
                                <li key={c.id} className="py-3">
                                  <div className="mb-2 flex items-center gap-3">
                                    <span className="min-w-0 flex-1 font-semibold">{label}</span>
                                    <span className={`text-[13px] font-semibold ${unavailable ? 'text-muted' : ''}`}>{unavailable ?? t('admin.slotsCount', { booked, free })}</span>
                                  </div>
                                  {cells.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {cells.map((x) =>
                                        x.state === 'booked' ? (
                                          <button
                                            key={x.hour}
                                            type="button"
                                            onClick={() => setOpen(x.code!)}
                                            aria-label={`${slotRange(x.hour, 1)} ${t('admin.slotsBooked')}`}
                                            className="rounded-lg bg-primary px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-primary900"
                                          >
                                            {slotRange(x.hour, 1)}
                                          </button>
                                        ) : (
                                          <span
                                            key={x.hour}
                                            aria-label={`${slotRange(x.hour, 1)} ${x.state === 'free' ? t('admin.slotsFree') : t('admin.slotsClosed')}`}
                                            className={`rounded-lg px-2.5 py-1.5 text-[12px] font-semibold ${x.state === 'free' ? 'bg-primary50 text-primary' : 'bg-line text-muted'}`}
                                          >
                                            {slotRange(x.hour, 1)}
                                          </span>
                                        ),
                                      )}
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                        </ul>
                      </Panel>
                    ))}
                    {booking && (
                      <Modal title={t('admin.bookingDetails')} onClose={() => setOpen(null)}>
                        <BookingCard b={booking} venues={venues.data!} />
                      </Modal>
                    )}
                  </div>
                );
              }}
            </LoadState>
          )
        }
      </LoadState>
    </>
  );
}
