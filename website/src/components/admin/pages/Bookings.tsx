'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import { formatRupees } from '@/lib/booking/pricing';
import { parseDateKey } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { slotRange } from '@/lib/format';
import { SPORT_CODES } from '@/lib/profile';

import { Icon } from '../../Icon';
import { inputClass, Modal } from '../../Overlay';
import { Button, Chip } from '../../ui';
import { BookingCard, StatusPill } from '../BookingBits';
import { AdminTitle, AreaSelect, LoadState, Panel, plusDays, SearchInput, todayKey, useAdminData } from '../kit';
import { PhotoCard } from '../PhotoCard';
import { bookingsAt, unitName, venueImage, venueLabel, venuesIn } from '../shared';

/** Sidebar "Bookings" (web page 29): every booking played on one day, by venue and sport. */
export function BookingsPage() {
  const { t, lang } = useT();
  const [day, setDay] = useState(todayKey());
  const [area, setArea] = useState<string | null>(null);
  const [sport, setSport] = useState<string | null>(null);
  const [status, setStatus] = useState<'all' | 'confirmed' | 'cancelled'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState('');
  const data = useAdminData(async () => {
    const [venues, areas, list] = await Promise.all([backend.adminVenues(), backend.adminLocations(), backend.reportBookings(day, day)]);
    return { venues, areas, list: list.filter((b) => b.slot_date === day) };
  }, [day]);

  return (
    <>
      <AdminTitle
        title={t('web.admin.bookings')}
        sub={shortDate(parseDateKey(day), t, lang)}
        actions={
          <>
            <Button variant="outline" size="sm" aria-label={t('web.admin.prevDay')} onClick={() => setDay(plusDays(day, -1))}>
              <Icon name="left" size={16} />
            </Button>
            <input type="date" aria-label={t('admin.date')} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className={`${inputClass(false)} h-9 w-auto text-[14px]`} />
            <Button variant="outline" size="sm" aria-label={t('web.admin.nextDay')} onClick={() => setDay(plusDays(day, 1))}>
              <Icon name="right" size={16} />
            </Button>
            {data.data && <AreaSelect areas={data.data.areas} value={area} onChange={setArea} />}
          </>
        }
      />
      <div className="mb-3 max-w-sm">
        <SearchInput value={text} onChange={setText} placeholder={t('admin.searchVenues')} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip selected={!sport} onClick={() => setSport(null)}>
          {t('admin.allSports')}
        </Chip>
        {SPORT_CODES.map((s) => (
          <Chip key={s} selected={sport === s} onClick={() => setSport(s)}>
            {t(`sports.${s}`)}
          </Chip>
        ))}
        <span className="mx-1 w-px bg-line" />
        {(['all', 'confirmed', 'cancelled'] as const).map((s) => (
          <Chip key={s} selected={status === s} onClick={() => setStatus(s)}>
            {s === 'all' ? t('web.admin.allStatuses') : t(`admin.booking_${s}`)}
          </Chip>
        ))}
      </div>
      <LoadState loaded={data}>
        {() => {
          const d = data.data!;
          // Typing a venue's name lists that venue's bookings for the day (same as the app).
          const needle = text.trim().toLowerCase();
          const named = needle.length >= 2 ? new Set(d.venues.filter((v) => `${v.name_en} ${v.name_ta}`.toLowerCase().includes(needle)).map((v) => v.id)) : null;
          const list = bookingsAt(d.list, venuesIn(d.venues, d.areas, area))
            .filter((b) => (!sport || b.sport_code === sport) && (status === 'all' || b.status === status) && (!named || named.has(b.venue_id)))
            .sort((a, b) => Number(a.status === 'cancelled') - Number(b.status === 'cancelled') || a.start_hour - b.start_hour || a.venue_id.localeCompare(b.venue_id) || a.court_no - b.court_no);
          const paid = list.filter((b) => b.status === 'confirmed').reduce((s, b) => s + b.paid, 0);
          const booking = d.list.find((b) => b.code === open);
          return (
            <Panel title={t('admin.bookingCount', { count: list.length })} actions={<span className="text-[13px] font-semibold text-muted">{t('web.admin.paidTotal', { amount: formatRupees(paid) })}</span>}>
              {list.length === 0 ? (
                <p className="text-[14px] text-muted">{t('admin.noBookingsDay')}</p>
              ) : (
                // Same as the app: each booking is a photo card (the venue's photo for that sport); a click opens the details.
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((b) => {
                    const venue = d.venues.find((v) => v.id === b.venue_id);
                    const title = `${t(`sports.${b.sport_code}`)} · ${unitName(b.sport_code, b.court_no, t)}`;
                    return (
                      <PhotoCard
                        key={b.code}
                        image={venueImage(b.venue_id, b.sport_code)}
                        title={title}
                        badges={<StatusPill b={b} />}
                        dim={b.status === 'cancelled'}
                        onClick={() => setOpen(b.code)}
                        height="h-28"
                      >
                        <span className="block font-bold">{slotRange(b.start_hour, b.hours)}</span>
                        <span className="block truncate text-[13px] text-muted">{venueLabel(venue, lang, b.venue_id)}</span>
                        <span className="mt-1.5 flex items-center gap-2 text-[13px]">
                          <span className="min-w-0 flex-1 truncate font-semibold">
                            {b.customer_name || t('admin.deletedUser')} · {t('admin.playerCount', { count: b.players })}
                          </span>
                          <span className="text-muted">{b.code}</span>
                        </span>
                      </PhotoCard>
                    );
                  })}
                </div>
              )}
              {booking && (
                <Modal title={t('admin.bookingDetails')} onClose={() => setOpen(null)}>
                  <BookingCard b={booking} venues={d.venues} />
                </Modal>
              )}
            </Panel>
          );
        }}
      </LoadState>
    </>
  );
}
