'use client';

import Link from 'next/link';

import { useT } from '@/i18n';
import type { EventRow } from '@/lib/backend/types';
import { parseDateKey } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { formatHour } from '@/lib/format';
import { isSportCode, SPORT_IMAGES } from '@/lib/profile';
import { getVenue } from '@/lib/venues/catalog';

import { Photo } from './Photo';
import { bookHref } from './VenueCard';

/**
 * A tournament or event posted by the admin (Home and Search, as in the app's EventCard). Photo: its own, else the
 * venue's photo for that sport, else the venue's cover, else a sport picture. The venue may be typed text (script 0015).
 */
export function EventCard({ event: e }: { event: EventRow }) {
  const { t, lang } = useT();
  const venue = getVenue(e.venue_id ?? undefined);
  const sport = e.sport_code && isSportCode(e.sport_code) ? e.sport_code : null;
  const title = (lang === 'ta' ? e.title_ta : null) || e.title_en;
  const about = (lang === 'ta' ? e.description_ta : null) || e.description_en;
  const where = venue ? (lang === 'ta' ? venue.nameTa : venue.nameEn) : e.venue_name?.trim() || '';
  const when = [shortDate(parseDateKey(e.starts_on), t, lang), e.ends_on && e.ends_on !== e.starts_on ? shortDate(parseDateKey(e.ends_on), t, lang) : null].filter(Boolean).join(' – ');
  const image = e.image_url || (sport && venue?.photos[sport]) || venue?.cover || SPORT_IMAGES[sport ?? 'badminton'];
  const body = (
    <>
      <span className="relative block h-32 overflow-hidden bg-bg2">
        <Photo src={image} alt="" fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" />
      </span>
      <span className="block p-4">
        <span className="block font-bold">{title}</span>
        <span className="block text-[13px] text-muted">
          {when}
          {e.start_hour !== null && ` · ${formatHour(e.start_hour)}`}
          {where && ` · ${where}`}
        </span>
        {about && <span className="mt-1 line-clamp-2 block text-[13px] text-ink2">{about}</span>}
      </span>
    </>
  );
  return venue && sport ? (
    <Link href={bookHref(venue.id, sport)} className="group overflow-hidden rounded-2xl border border-line bg-white transition duration-200 hover:border-primary hover:shadow-lg hover:shadow-ink/5 motion-safe:hover:-translate-y-0.5">
      {body}
    </Link>
  ) : (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">{body}</div>
  );
}
