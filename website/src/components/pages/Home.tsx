'use client';

import Image from 'next/image';
import Link from 'next/link';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { featuredCoupon } from '@/lib/booking/coupons';
import { bookingTitle, bookingWhen, venueName } from '@/lib/bookingText';
import { greetingKey } from '@/lib/dates';
import { useLive } from '@/lib/live';
import { SPORT_CODES, SPORT_IMAGES, type SportCode } from '@/lib/profile';
import { useNow } from '@/lib/useNow';
import { dateKey, freeHoursOn } from '@/lib/venues/availability';
import { venuesInArea } from '@/lib/venues/catalog';
import { bookingPhase, myBookings, useBookings } from '@/stores/bookings';

import { useCouponText } from '../CouponText';
import { EventCard } from '../EventCard';
import { Icon } from '../Icon';
import { SearchBox } from '../SearchBox';
import { isOpenNow, VenueCard } from '../VenueCard';
import { Card } from '../ui';

function SportTile({ code, sub, small }: { code: SportCode; sub?: string; small?: boolean }) {
  const { t } = useT();
  return (
    <Link href={`/sport/${code}`} className={`group relative block overflow-hidden rounded-2xl transition duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink/5 ${small ? 'h-24' : 'h-36 sm:h-[150px]'}`}>
      <Image src={SPORT_IMAGES[code]} alt="" fill sizes="(min-width: 1024px) 300px, 50vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
      <span className="absolute inset-0 bg-gradient-to-b from-transparent from-35% to-ink/75" />
      <span className="absolute bottom-3 left-4 text-white">
        <span className={`block font-bold ${small ? 'text-base' : 'text-lg'}`}>{t(`sports.${code}`)}</span>
        {sub && <span className="block text-xs opacity-85">{sub}</span>}
      </span>
    </Link>
  );
}

export function Home() {
  const { t, lang } = useT();
  const { user, profile, ready } = useAccess('main');
  const now = useNow(60_000);
  const bookings = useBookings((s) => s.bookings);
  const events = useLive((s) => s.events);
  const couponText = useCouponText();
  if (!ready || !profile) return null;

  // Same as the app: the next game, tournaments the admin posted for this area, and the offer that is running now.
  const next = myBookings(bookings, user?.uid)
    .filter((b) => bookingPhase(b, now) === 'upcoming')
    .sort((a, b) => a.date.localeCompare(b.date) || a.startHour - b.startHour)[0];
  const posted = events.filter((e) => e.location_id === profile.locationId).slice(0, 6);
  const offer = featuredCoupon(dateKey(now));

  const venues = venuesInArea(profile.locationId);
  const today = dateKey(now);
  // Same rule as the app: one featured card per sport, its top-rated venue (ties go to the nearer).
  const featured = SPORT_CODES.flatMap((code) => {
    const [venue] = venues.filter((v) => v.sports.some((s) => s.code === code)).sort((a, b) => b.rating - a.rating);
    const sport = venue?.sports.find((s) => s.code === code);
    return venue && sport ? [{ venue, sport }] : [];
  });
  const mySports = profile.sports.map((code) => ({ code, count: venues.filter((v) => v.sports.some((s) => s.code === code)).length }));
  const firstName = profile.fullName.trim().split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-7 md:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <h1 className="text-2xl font-extrabold break-words sm:text-[28px] sm:text-[32px]">{t(greetingKey(now), { name: firstName })} 👋</h1>
        <SearchBox placeholder={t('web.home.searchPlaceholder')} className="md:w-[520px]" />
      </div>

      {next && (
        <section aria-labelledby="upcoming" className="mt-8">
          <div className="flex items-center justify-between">
            <h2 id="upcoming" className="text-xl font-bold">
              {t('home.upcoming')}
            </h2>
            <Link href="/bookings" className="font-bold text-primary hover:underline">
              {t('web.home.seeAll')}
            </Link>
          </div>
          <Link href={`/booking/${next.id}`} className="mt-3 flex items-center gap-4 rounded-2xl border border-line bg-white p-4 hover:border-primary transition duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink/5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ink text-white">
              <Icon name="calendar" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{bookingTitle(next, t)}</span>
              <span className="block text-[14px] text-muted">
                {bookingWhen(next, t, lang)} · {venueName(next.venueId, lang)}
              </span>
            </span>
            <Icon name="right" className="text-muted2" />
          </Link>
        </section>
      )}

      <section aria-labelledby="by-sport" className="mt-8">
        <h2 id="by-sport" className="text-xl font-bold">
          {t('home.bookBySport')}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {SPORT_CODES.map((code) => (
            <SportTile key={code} code={code} sub={t('home.venueCount', { count: venues.filter((v) => v.sports.some((s) => s.code === code)).length })} />
          ))}
        </div>
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_340px]">
        <section aria-labelledby="featured">
          <div className="flex items-center justify-between">
            <h2 id="featured" className="text-xl font-bold">
              {t('home.featured')}
            </h2>
            <Link href="/search" className="font-bold text-primary hover:underline">
              {t('web.home.seeAll')}
            </Link>
          </div>
          {featured.length ? (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {featured.map(({ venue, sport }) => (
                <VenueCard key={`${venue.id}-${sport.code}`} venue={venue} sport={sport} slots={freeHoursOn(venue, sport, now, now)} dateKey={today} openNow={isOpenNow(venue, now)} showDistance={false} />
              ))}
            </div>
          ) : (
            <p className="mt-3 text-muted">{t('home.noVenues')}</p>
          )}
        </section>
        <section aria-labelledby="your-sports">
          <h2 id="your-sports" className="text-xl font-bold">
            {t('home.yourSports')}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {mySports.map(({ code, count }) => (
              <SportTile key={code} code={code} small sub={t('home.venueCount', { count })} />
            ))}
          </div>
          {offer && (
            <Card className="mt-6 flex items-start gap-3 border-primary200 bg-primary50 p-4">
              <Icon name="tag" className="mt-0.5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="font-bold">{couponText.title(offer)}</p>
                <p className="text-[13px] text-ink2">{t('web.home.offerUse', { code: offer.code })}</p>
                <p className="mt-0.5 text-[12px] text-muted">{couponText.terms(offer)}</p>
              </div>
            </Card>
          )}
        </section>
      </div>

      {posted.length > 0 && (
        <section aria-labelledby="events" className="mt-8">
          <h2 id="events" className="text-xl font-bold">
            {t('home.events')}
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posted.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
