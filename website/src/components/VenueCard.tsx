'use client';

import Link from 'next/link';

import { useT } from '@/i18n';
import { formatHour } from '@/lib/format';
import type { Venue, VenueSport } from '@/lib/venues/catalog';

import { Icon } from './Icon';
import { Rating } from './ui';
import { Photo } from './Photo';

export function venueHref(venueId: string, sport: string) {
  return `/venue/${venueId}?sport=${sport}`;
}

export function bookHref(venueId: string, sport: string, date?: string, hour?: number) {
  const q = new URLSearchParams({ sport });
  if (date) q.set('date', date);
  if (hour !== undefined) q.set('hour', String(hour));
  return `/book/${venueId}?${q}`;
}

export function isOpenNow(venue: Venue, now: Date) {
  const h = now.getHours();
  return h >= venue.opens && h < venue.closes;
}

/** Photo card (app screens 12–14): open status, rating, place, units, free slot chips and price per hour. */
export function VenueCard({
  venue,
  sport,
  slots,
  dateKey,
  openNow,
  showPrice = true,
  showDistance = true,
  maxSlots = 3,
}: {
  venue: Venue;
  sport: VenueSport;
  slots: number[];
  dateKey: string;
  openNow: boolean;
  showPrice?: boolean;
  /** Home's featured cards leave distance out (owner change in the app). */
  showDistance?: boolean;
  maxSlots?: number;
}) {
  const { t, lang } = useT();
  const name = lang === 'ta' ? venue.nameTa : venue.nameEn;
  const meta = [showDistance ? `${venue.distanceKm} km` : null, t(venue.indoor ? 'venue.indoor' : 'venue.outdoor'), t(`venue.${sport.code}`, { count: sport.units })].filter(Boolean).join(' · ');

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink/5">
      <Link href={venueHref(venue.id, sport.code)} className="group relative block h-44">
        <Photo src={venue.photos[sport.code] ?? venue.cover} alt="" fill sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${openNow ? 'bg-success-bg text-success' : 'bg-error-bg text-error'}`}>
            <span className={`size-1.5 rounded-full ${openNow ? 'bg-success' : 'bg-error'}`} />
            {openNow ? t('venue.openTill', { time: formatHour(venue.closes) }) : t('venue.closed')}
          </span>
          <Rating rating={venue.rating} count={venue.ratingCount} />
        </div>
        <h3 className="text-lg font-bold leading-snug">
          <Link href={venueHref(venue.id, sport.code)} className="hover:text-primary">
            {name}
          </Link>
        </h3>
        <p className="flex items-center gap-1.5 text-[13px] text-muted">
          <Icon name="pin" size={14} /> {meta}
        </p>
        <div className="mt-1 flex flex-wrap gap-2">
          {slots.length ? (
            slots.slice(0, maxSlots).map((h) => (
              <Link key={h} href={bookHref(venue.id, sport.code, dateKey, h)} className="inline-flex h-8 items-center rounded-full border border-primary200 bg-primary50 px-3 text-[13px] font-semibold text-primary hover:bg-primary200/50">
                {formatHour(h)}
              </Link>
            ))
          ) : (
            <span className="text-[13px] text-muted">{t('venue.noSlots')}</span>
          )}
        </div>
        <div className="mt-auto flex items-center justify-between pt-2">
          {showPrice ? (
            <span>
              <span className="text-lg font-extrabold">₹{sport.price}</span>
              <span className="text-muted"> {t('venue.perHour')}</span>
            </span>
          ) : (
            <span />
          )}
          <Link href={venueHref(venue.id, sport.code)} className="flex items-center gap-1 font-bold text-primary hover:underline">
            {t('web.home.book')} <Icon name="right" size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
