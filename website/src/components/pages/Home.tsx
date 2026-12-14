'use client';

import Image from 'next/image';
import Link from 'next/link';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { greetingKey } from '@/lib/dates';
import { SPORT_CODES, SPORT_IMAGES, type SportCode } from '@/lib/profile';
import { useNow } from '@/lib/useNow';
import { dateKey, freeHoursOn } from '@/lib/venues/availability';
import { venuesInArea } from '@/lib/venues/catalog';

import { SearchBox } from '../SearchBox';
import { isOpenNow, VenueCard } from '../VenueCard';

function SportTile({ code, sub, small }: { code: SportCode; sub?: string; small?: boolean }) {
  const { t } = useT();
  return (
    <Link href={`/sport/${code}`} className={`group relative block overflow-hidden rounded-2xl ${small ? 'h-24' : 'h-36 sm:h-[150px]'}`}>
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
  const { t } = useT();
  const { profile, ready } = useAccess('main');
  const now = useNow(60_000);
  if (!ready || !profile) return null;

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
        <h1 className="text-[28px] font-extrabold sm:text-[32px]">{t(greetingKey(now), { name: firstName })} 👋</h1>
        <SearchBox placeholder={t('web.home.searchPlaceholder')} className="md:w-[520px]" />
      </div>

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
        </section>
      </div>
    </div>
  );
}
