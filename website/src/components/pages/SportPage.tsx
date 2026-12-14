'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { CITY, getLocation } from '@/lib/location/catalog';
import { isSportCode } from '@/lib/profile';
import { useNow } from '@/lib/useNow';
import { dateKey, dayFrom, freeHoursOn } from '@/lib/venues/availability';
import { getVenueSport, venuesInArea } from '@/lib/venues/catalog';

import { DateChips } from '../DateStrip';
import { Icon } from '../Icon';
import { Segmented } from '../ui';
import { isOpenNow, VenueCard } from '../VenueCard';
import { NotFoundBlock } from './NotFoundBlock';

export function SportPage() {
  const { t, lang } = useT();
  const { code } = useParams<{ code: string }>();
  const { profile, ready } = useAccess('main');
  const now = useNow(60_000);
  const [offset, setOffset] = useState(0);
  const [sort, setSort] = useState<'nearest' | 'price'>('nearest');
  if (!ready || !profile) return null;
  if (!isSportCode(code)) return <NotFoundBlock />;

  const location = getLocation(profile.locationId);
  const date = dayFrom(now, offset);
  const hits = venuesInArea(profile.locationId)
    .flatMap((venue) => {
      const sport = getVenueSport(venue, code);
      return sport ? [{ venue, sport }] : [];
    })
    .sort((a, b) => (sort === 'price' ? a.sport.price - b.sport.price : 0) || a.venue.distanceKm - b.venue.distanceKm);
  const sportName = t(`sports.${code}`);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-6 md:px-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
        <Link href="/home" className="hover:text-ink">
          {t('web.sport.breadcrumbHome')}
        </Link>
        <Icon name="right" size={14} />
        <span aria-current="page">{sportName}</span>
      </nav>
      <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] font-extrabold">{sportName}</h1>
          <p className="text-muted">
            {t('web.sport.subtitle', { area: location ? (lang === 'ta' ? location.nameTa : location.nameEn) : '', city: CITY[lang], count: hits.length })}
          </p>
        </div>
        <Segmented
          label={t('web.sport.sort')}
          value={sort}
          onChange={setSort}
          options={[
            { value: 'nearest', label: t('sport.nearest') },
            { value: 'price', label: t('sport.cheapest') },
          ]}
        />
      </div>
      <div className="mt-5">
        <DateChips now={now} value={offset} onChange={setOffset} />
      </div>
      {hits.length ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {hits.map(({ venue, sport }) => (
            <VenueCard
              key={venue.id}
              venue={venue}
              sport={sport}
              slots={freeHoursOn(venue, sport, date, now)}
              dateKey={dateKey(date)}
              openNow={offset === 0 && isOpenNow(venue, now)}
              maxSlots={4}
            />
          ))}
        </div>
      ) : (
        <p className="mt-8 text-muted">{t('sport.empty')}</p>
      )}
    </div>
  );
}
