'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { bookingTitle, bookingWhen, dueLabel, venueName } from '@/lib/bookingText';
import { useNow } from '@/lib/useNow';
import { bookingPhase, myBookings, refundStage, useBookings, type Booking, type BookingPhase } from '@/stores/bookings';

import { Icon } from '../Icon';
import { ButtonLink, Card, Pill, Segmented } from '../ui';
import { StatusPill, venuePhoto } from './BookingPages';
import { RateDialog, Stars } from './Rating';
import { Photo } from '../Photo';

const TABS: BookingPhase[] = ['upcoming', 'completed', 'cancelled'];

/** Web pages 17, 18 and 23 — My bookings, its empty state, and the rating pop-up after a completed booking. */
export function MyBookings() {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { user, ready } = useAccess('main');
  const all = useBookings((s) => s.bookings);
  const now = useNow(60_000);
  const [rating, setRating] = useState<string | null>(null);
  // Offer the rating once per visit; "Not now" marks the booking so it is not asked again.
  const [prompted, setPrompted] = useState(false);
  if (!ready || !user) return null;

  const mine = myBookings(all, user.uid);
  const groups: Record<BookingPhase, Booking[]> = { upcoming: [], completed: [], cancelled: [] };
  for (const b of mine) groups[bookingPhase(b, now)].push(b);
  // Upcoming: soonest first. Completed: most recent first.
  groups.upcoming.sort((a, b) => a.date.localeCompare(b.date) || a.startHour - b.startHour);
  groups.completed.sort((a, b) => b.date.localeCompare(a.date) || b.startHour - a.startHour);

  const param = params.get('tab') as BookingPhase | null;
  const tab: BookingPhase = param && TABS.includes(param) ? param : 'upcoming';
  const list = groups[tab];

  const toRate = groups.completed.find((b) => !b.rating && !b.ratingSkipped);
  if (tab === 'completed' && toRate && !prompted && !rating) {
    setPrompted(true);
    setRating(toRate.id);
  }
  const ratingBooking = rating ? mine.find((b) => b.id === rating) : undefined;

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-6 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold break-words sm:text-[28px] md:text-[32px]">{t('web.nav.bookings')}</h1>
        <div className="no-scrollbar max-w-full overflow-x-auto">
          <Segmented
            label={t('web.nav.bookings')}
            value={tab}
            onChange={(v) => router.replace(v === 'upcoming' ? pathname : `${pathname}?tab=${v}`, { scroll: false })}
            options={TABS.map((x) => ({ value: x, label: `${t(`web.bookings.tabs.${x}`)} · ${groups[x].length}` }))}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <Card className="mt-5 flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-24 items-center justify-center rounded-[28px] bg-primary50 text-primary">
            <Icon name="calendar" size={46} strokeWidth={1.6} />
          </span>
          <h2 className="text-2xl font-extrabold">{mine.length === 0 ? t('web.bookings.emptyTitle') : t(`web.bookings.emptyTab.${tab}`)}</h2>
          <p className="max-w-[420px] text-muted">{t('web.bookings.emptyBody')}</p>
          <ButtonLink href="/search" className="mt-2">
            {t('web.bookings.bookSlot')}
          </ButtonLink>
          <Link href="/account/help" className="text-[13px] font-bold text-primary hover:underline">
            {t('web.bookings.cantFind')}
          </Link>
        </Card>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {list.map((b) => (
            <BookingRow key={b.id} booking={b} now={now} onRate={() => setRating(b.id)} />
          ))}
        </ul>
      )}

      {ratingBooking && <RateDialog booking={ratingBooking} onClose={() => setRating(null)} />}
    </div>
  );
}

function BookingRow({ booking: b, now, onRate }: { booking: Booking; now: Date; onRate: () => void }) {
  const { t, lang } = useT();
  const phase = bookingPhase(b, now);
  return (
    <li>
      <Card className="group flex flex-col gap-4 p-3.5 sm:flex-row sm:items-center sm:gap-5 transition duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink/5">
        <Link href={`/booking/${b.id}`} className="relative block h-36 shrink-0 overflow-hidden rounded-xl sm:h-[112px] sm:w-[180px]">
          <Photo src={venuePhoto(b)} alt="" fill sizes="180px" className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            <StatusPill booking={b} now={now} />
            {phase === 'upcoming' && <Pill tone="primary">{dueLabel(b.date, now, t)}</Pill>}
            {phase === 'completed' && <Pill tone="primary">{t('web.bookings.played')}</Pill>}
            {phase === 'cancelled' && b.refund && <Pill tone="primary">{t(`web.refund.pill.${refundStage(b.refund, now)}`)}</Pill>}
          </div>
          <Link href={`/booking/${b.id}`} className="text-lg font-bold hover:text-primary">
            {bookingTitle(b, t)}
          </Link>
          <p className="text-muted">
            {bookingWhen(b, t, lang)} · {venueName(b.venueId, lang)}
          </p>
          <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
            {t('web.bookings.idLine', { id: b.id })}
            {b.rating && <Stars value={b.rating.stars} size={14} />}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0 sm:flex-col">
          <ButtonLink href={`/booking/${b.id}`} size="sm" variant="outline" className="flex-1 sm:flex-none">
            {t('web.bookings.view')}
          </ButtonLink>
          {phase === 'upcoming' && (
            <ButtonLink href={`/booking/${b.id}/ticket`} size="sm" variant="soft" className="flex-1 sm:flex-none">
              <Icon name="download" size={16} /> {t('web.bookings.ticket')}
            </ButtonLink>
          )}
          {phase === 'completed' && !b.rating && (
            <button type="button" onClick={onRate} className="h-9 flex-1 rounded-[10px] bg-primary50 px-3.5 text-sm font-bold text-primary hover:bg-primary200/60">
              {t('web.rate.rate')}
            </button>
          )}
          {phase === 'cancelled' && b.refund && (
            <ButtonLink href={`/booking/${b.id}/refund`} size="sm" variant="soft" className="h-auto! min-h-9 flex-1 py-1.5 text-center whitespace-normal! sm:flex-none">
              {t('web.cancelled.track')}
            </ButtonLink>
          )}
        </div>
      </Card>
    </li>
  );
}
