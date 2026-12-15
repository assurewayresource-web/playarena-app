'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { formatHour } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { nextFreeHour } from '@/lib/venues/availability';
import { directionsUrl, getVenue, venueGallery, KNOWN_AMENITIES, type Amenity } from '@/lib/venues/catalog';
import { useDiscover } from '@/stores/discover';

import { Icon, type IconName } from '../Icon';
import { bookHref, isOpenNow } from '../VenueCard';
import { ButtonLink, Card, Chip, Pill, Rating } from '../ui';
import { CancellationTable } from '../Overlay';
import { NotFoundBlock } from './NotFoundBlock';
import { Photo } from '../Photo';

const isKnownAmenity = (a: string): a is Amenity => (KNOWN_AMENITIES as readonly string[]).includes(a);

const AMENITY_ICONS: Record<Amenity, IconName> = {
  parking: 'parking',
  cctv: 'camera',
  changingRoom: 'shirt',
  powerBackup: 'bolt',
  drinkingWater: 'drop',
  washroom: 'restroom',
};

export function VenueDetails() {
  const { t, lang } = useT();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const { ready } = useAccess('main');
  const now = useNow(60_000);
  const [readMore, setReadMore] = useState(false);
  if (!ready) return null;

  const venue = getVenue(id);
  if (!venue) return <NotFoundBlock body={t('web.venue.notFound')} />;
  const sport = venue.sports.find((s) => s.code === params.get('sport')) ?? venue.sports[0];
  const ta = lang === 'ta';
  const name = ta ? venue.nameTa : venue.nameEn;
  const photos = venueGallery(venue, sport.code);
  const open = isOpenNow(venue, now);
  const unitName = (n: number) => t(`venueDetail.unit_${sport.code}`, { n });
  const about = ta ? sport.aboutTa : sport.aboutEn;
  const directions = directionsUrl(venue);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-5 md:px-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        <Link href="/search" className="hover:text-ink">
          {t('web.nav.explore')}
        </Link>
        <Icon name="right" size={14} />
        <Link href={`/sport/${sport.code}`} className="hover:text-ink">
          {t(`sports.${sport.code}`)}
        </Link>
        <Icon name="right" size={14} />
        <span aria-current="page">{name}</span>
      </nav>

      {/* Gallery: one large photo plus up to four small ones. */}
      <div className={`mt-3 grid h-[220px] gap-2 overflow-hidden rounded-2xl sm:h-[300px] ${photos.length > 1 ? 'sm:grid-cols-[2fr_1fr]' : ''}`}>
        <div className="relative">
          <Photo src={photos[0]} alt={name} fill priority sizes="(min-width: 640px) 66vw, 100vw" className="object-cover" />
        </div>
        {photos.length > 1 && (
          <div className="hidden grid-cols-2 gap-2 sm:grid">
            {photos.slice(1, 5).map((p, i) => (
              <div
                key={p}
                className={`relative ${photos.length - 1 === 1 ? 'col-span-2 row-span-2' : photos.length - 1 === 2 ? 'row-span-2' : photos.length - 1 === 3 && i === 2 ? 'col-span-2' : ''}`}
              >
                <Photo src={p} alt="" fill sizes="25vw" className="object-cover" />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-extrabold break-words sm:text-[28px] sm:text-[32px]">{name}</h1>
              <Pill tone={open ? 'success' : 'error'}>{open ? t('venueDetail.openNow', { time: formatHour(venue.closes) }) : t('venueDetail.closedNow', { time: formatHour(venue.opens) })}</Pill>
              <FavouriteButton venueId={venue.id} name={name} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
              <Rating rating={venue.rating} count={venue.ratingCount} />
              <span className="flex items-center gap-1">
                <Icon name="pin" size={16} /> {ta ? venue.addressTa : venue.addressEn} · {venue.distanceKm} km
              </span>
              <span>{t(venue.indoor ? 'venue.indoor' : 'venue.outdoor')}</span>
            </div>
          </div>

          {venue.sports.length > 1 && (
            <div role="tablist" aria-label={t('search.filterSport')} className="flex flex-wrap gap-2">
              {venue.sports.map((s) => (
                <Chip
                  key={s.code}
                  role="tab"
                  aria-selected={s.code === sport.code}
                  aria-pressed={undefined}
                  selected={s.code === sport.code}
                  onClick={() => router.replace(`/venue/${venue.id}?sport=${s.code}`, { scroll: false })}
                >
                  {t(`sports.${s.code}`)}
                </Chip>
              ))}
            </div>
          )}

          <div className="grid gap-8 md:grid-cols-2">
            <div className="flex flex-col gap-6">
              <section>
                <h2 className="text-lg font-bold">{t(`book.unitTitle_${sport.code}`)}</h2>
                <ul className="mt-2.5 flex flex-col gap-2">
                  {Array.from({ length: sport.units }, (_, c) => {
                    const next = nextFreeHour(venue, sport.code, c, now, now);
                    return (
                      <li key={c} className="flex items-center justify-between rounded-xl border border-line px-4 py-3">
                        <span className="font-semibold">{unitName(c + 1)}</span>
                        {next === null ? <Pill tone="neutral">{t('venueDetail.fullToday')}</Pill> : <Pill tone="success">{t('venueDetail.nextFree', { time: formatHour(next) })}</Pill>}
                      </li>
                    );
                  })}
                </ul>
              </section>
              <section>
                <h2 className="text-lg font-bold">{t('venueDetail.about')}</h2>
                <p className={`mt-1.5 leading-relaxed text-muted ${readMore ? '' : 'line-clamp-3'}`}>{about}</p>
                <button type="button" onClick={() => setReadMore((r) => !r)} className="mt-1 font-semibold text-primary hover:underline">
                  {t(readMore ? 'venueDetail.readLess' : 'venueDetail.readMore')}
                </button>
              </section>
              <section>
                <h2 className="text-lg font-bold">{t('venueDetail.includedTitle')}</h2>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {sport.included.map((k) => (
                    <li key={k} className="inline-flex items-center gap-1.5 rounded-full border border-line2 px-3 py-1.5 text-[13px] font-semibold">
                      <Icon name="check" size={14} strokeWidth={2.4} className="text-success" /> {t(`venueDetail.included.${k}`)}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <div className="flex flex-col gap-6">
              <section>
                <h2 className="text-lg font-bold">{t('venueDetail.amenitiesTitle')}</h2>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {venue.amenities.map((a) => (
                    <li key={a} className="inline-flex items-center gap-1.5 rounded-full border border-line2 px-3 py-1.5 text-[13px] font-semibold">
                      {isKnownAmenity(a) ? (
                        <>
                          <Icon name={AMENITY_ICONS[a]} size={16} /> {t(`venueDetail.amenities.${a}`)}
                        </>
                      ) : (
                        a
                      )}
                    </li>
                  ))}
                </ul>
              </section>
              {sport.equipment.length > 0 && (
                <section>
                  <h2 className="text-lg font-bold">{t('venueDetail.equipment')}</h2>
                  <Card className="mt-2.5 divide-y divide-line">
                    {sport.equipment.map((e) => (
                      <div key={e.id} className="flex justify-between px-4 py-2.5">
                        <span>{ta ? e.nameTa : e.nameEn}</span>
                        <b>₹{e.price}</b>
                      </div>
                    ))}
                  </Card>
                </section>
              )}
              <section>
                <h2 className="text-lg font-bold">{t('venueDetail.policy')}</h2>
                <div className="mt-2.5 bg-white">
                  <CancellationTable />
                </div>
              </section>
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <Card className="flex flex-col gap-3 p-6 shadow-sm">
            <span className="text-muted">{t('venueDetail.startingFrom')}</span>
            <p>
              <span className="text-[32px] font-extrabold">₹{sport.price}</span>
              <span className="text-muted"> {t('web.venue.perHourGst')}</span>
            </p>
            <p className="flex items-center gap-2 text-[13px] text-muted">
              <Icon name="clock" size={16} /> {t('web.venue.slotsLine', { from: formatHour(venue.opens), to: formatHour(venue.closes) })}
            </p>
            <p className="flex items-center gap-2 text-[13px] text-muted">
              <Icon name="users" size={16} /> {t(`book.maxPlayers_${sport.code}`, { count: sport.maxPlayers })}
            </p>
            <ButtonLink href={bookHref(venue.id, sport.code)} className="mt-1.5">
              {t('venueDetail.checkAvailability')}
            </ButtonLink>
          </Card>
          <Card className="overflow-hidden">
            <div aria-hidden="true" className="flex h-32 items-center justify-center bg-gradient-to-br from-[#E8EEF9] to-[#F3F6FB] text-primary">
              <Icon name="pin" size={34} strokeWidth={2} />
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-[13px] text-muted">{ta ? venue.addressTa : venue.addressEn}</span>
              <a href={directions} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-primary hover:underline">
                <Icon name="nav" size={14} /> {t('venueDetail.directions')}
              </a>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/** The heart on the app's venue page (screens 17–18); the list is on Account → Favourites. */
function FavouriteButton({ venueId, name }: { venueId: string; name: string }) {
  const { t } = useT();
  const saved = useDiscover((s) => s.favourites.includes(venueId));
  const toggle = useDiscover((s) => s.toggleFavourite);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={t(saved ? 'web.venue.unsave' : 'web.venue.save', { name })}
      onClick={() => toggle(venueId)}
      className={`ml-auto flex size-10 items-center justify-center rounded-full border transition-colors ${saved ? 'border-error/30 bg-error-bg text-error' : 'border-line2 text-muted hover:text-ink'}`}
    >
      <Icon name="heart" size={20} className={saved ? 'fill-current' : ''} />
    </button>
  );
}
