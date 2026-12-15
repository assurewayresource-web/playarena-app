'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { formatHour } from '@/lib/format';
import { DEFAULT_FILTERS, effectiveFilters, isSportFilter, parseQuery, type SearchFilters, type When } from '@/lib/search/query';
import { dayOffsetFor, searchEvents, searchVenues, type SearchHit } from '@/lib/search/results';
import { useLive } from '@/lib/live';
import { SPORT_CODES } from '@/lib/profile';
import { useNow } from '@/lib/useNow';
import { dateKey, dayFrom, type DayPart } from '@/lib/venues/availability';
import { useDiscover } from '@/stores/discover';

import { Icon } from '../Icon';
import { bookHref, venueHref } from '../VenueCard';
import { Button, Card, Chip, Rating, Segmented } from '../ui';
import { EventCard } from '../EventCard';
import { Photo } from '../Photo';

const WHENS: When[] = ['today', 'tomorrow', 'weekend', 'nextWeek'];
const PARTS: (DayPart | 'any')[] = ['any', 'morning', 'afternoon', 'evening'];

function readFilters(params: URLSearchParams): SearchFilters {
  const sport = params.get('sport');
  const when = params.get('when') as When | null;
  const part = params.get('part') as DayPart | 'any' | null;
  return {
    sport: isSportFilter(sport) ? sport : DEFAULT_FILTERS.sport,
    when: when && WHENS.includes(when) ? when : DEFAULT_FILTERS.when,
    part: part && PARTS.includes(part) ? part : DEFAULT_FILTERS.part,
  };
}

function ResultRow({ hit, date }: { hit: SearchHit; date: string }) {
  const { t, lang } = useT();
  const { venue, sport, slots } = hit;
  return (
    <Card className="group flex flex-col gap-4 p-3.5 sm:flex-row sm:gap-5 transition duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink/5">
      <Link href={venueHref(venue.id, sport.code)} className="relative block h-40 shrink-0 overflow-hidden rounded-xl sm:h-[150px] sm:w-[260px]">
        <Photo src={venue.photos[sport.code] ?? venue.cover} alt="" fill sizes="260px" className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" />
      </Link>
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold">
            <Link href={venueHref(venue.id, sport.code)} className="hover:text-primary">
              {lang === 'ta' ? venue.nameTa : venue.nameEn}
            </Link>
          </h3>
          <Rating rating={venue.rating} count={venue.ratingCount} />
        </div>
        <p className="text-[13px] text-muted">
          {[t(`sports.${sport.code}`), `${venue.distanceKm} km`, t(venue.indoor ? 'venue.indoor' : 'venue.outdoor'), t(`venue.${sport.code}`, { count: sport.units })].join(' · ')}
        </p>
        <div className="flex flex-wrap gap-2">
          {slots.length ? (
            slots.slice(0, 5).map((h) => (
              <Link key={h} href={bookHref(venue.id, sport.code, date, h)} className="inline-flex h-8 items-center rounded-full border border-primary200 bg-primary50 px-3 text-[13px] font-semibold text-primary hover:bg-primary200/50">
                {formatHour(h)}
              </Link>
            ))
          ) : (
            <span className="text-[13px] text-muted">{t('venue.noSlots')}</span>
          )}
        </div>
        <div className="mt-auto flex items-center justify-between pt-1">
          <span className="text-muted">{t('search.from', { price: sport.price })}</span>
          <Link href={venueHref(venue.id, sport.code)} className="inline-flex h-9 items-center rounded-[10px] bg-primary px-3.5 text-sm font-bold text-white hover:bg-primary900">
            {t('web.search.viewVenue')}
          </Link>
        </div>
      </div>
    </Card>
  );
}

export function Search() {
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const { profile, ready } = useAccess('main');
  const now = useNow(60_000);
  const recent = useDiscover((s) => s.recent);
  const addRecent = useDiscover((s) => s.addRecent);
  const removeRecent = useDiscover((s) => s.removeRecent);

  const liveEvents = useLive((s) => s.events);
  const q = params.get('q') ?? '';
  const sortByPrice = params.get('sort') === 'price';
  const chips = readFilters(params);
  const [text, setText] = useState(q);
  // The box follows the URL when it changes from outside (recent search chip, Back button).
  const [seenQ, setSeenQ] = useState(q);
  if (seenQ !== q) {
    setSeenQ(q);
    setText(q);
  }

  if (!ready || !profile) return null;

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    router.replace(`/search${next.size ? `?${next}` : ''}`, { scroll: false });
  };
  const runSearch = (value: string) => {
    const query = value.trim().replace(/\s+/g, ' ');
    if (query) addRecent(query);
    update({ q: query || null });
  };

  const parsed = parseQuery(q);
  const filters = effectiveFilters(chips, parsed);
  const hits = searchVenues(profile.locationId, filters, parsed, now, sortByPrice);
  // Tournaments and events on the chosen day(s); hidden while searching for a venue by name (same as the app).
  const events = parsed.words.length ? [] : searchEvents(profile.locationId, filters, liveEvents, now);
  const date = dateKey(dayFrom(now, dayOffsetFor(filters.when, now)));
  const activeCount = (chips.sport !== 'all' ? 1 : 0) + (chips.when !== 'today' ? 1 : 0) + (chips.part !== 'any' ? 1 : 0);

  const filterBlock = (title: string, children: React.ReactNode) => (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 font-bold">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-6 md:px-8">
      <h1 className="sr-only">{t('web.nav.explore')}</h1>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(text);
        }}
        className="flex gap-3"
      >
        <div className="flex h-[54px] flex-1 items-center gap-2.5 rounded-xl border border-line2 bg-white px-4 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary50">
          <Icon name="search" className="text-muted" />
          <input
            type="search"
            aria-label={t('search.placeholder')}
            placeholder={t('search.placeholder')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="h-full flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-muted"
          />
          {text && (
            <button
              type="button"
              aria-label={t('search.clear')}
              onClick={() => {
                setText('');
                update({ q: null });
              }}
              className="text-muted hover:text-ink"
            >
              <Icon name="x" size={18} />
            </button>
          )}
        </div>
        <Button type="submit" size="lg" className="max-sm:hidden">
          {t('web.search.button')}
        </Button>
      </form>

      {recent.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-muted">{t('web.search.recent')}</span>
          {recent.map((r) => (
            <span key={r} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line2 bg-white pl-3 pr-1.5 text-[13px] font-semibold">
              <button type="button" onClick={() => runSearch(r)} className="flex items-center gap-1.5 hover:text-primary">
                <Icon name="clock" size={14} /> {r}
              </button>
              <button type="button" aria-label={t('search.removeRecent', { q: r })} onClick={() => removeRecent(r)} className="rounded-full p-0.5 text-muted hover:bg-bg2 hover:text-ink">
                <Icon name="x" size={14} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="flex flex-col gap-5 p-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">{activeCount ? t('search.filtersCount', { count: activeCount }) : t('search.filters')}</h2>
            {activeCount > 0 && (
              <button type="button" onClick={() => update({ sport: null, when: null, part: null })} className="text-[13px] font-semibold text-primary hover:underline">
                {t('web.search.clearAll')}
              </button>
            )}
          </div>
          {filterBlock(
            t('search.filterSport'),
            (['all', ...SPORT_CODES] as const).map((s) => (
              <Chip key={s} selected={filters.sport === s} onClick={() => update({ sport: s === 'all' ? null : s })} className="h-8">
                {s === 'all' ? t('search.all') : t(`sports.${s}`)}
              </Chip>
            )),
          )}
          {filterBlock(
            t('search.filterDay'),
            WHENS.map((w) => (
              <Chip key={w} selected={filters.when === w} onClick={() => update({ when: w === 'today' ? null : w })} className="h-8">
                {t(`search.${w}`)}
              </Chip>
            )),
          )}
          {filterBlock(
            t('search.filterTime'),
            PARTS.map((p) => (
              <Chip key={p} selected={filters.part === p} onClick={() => update({ part: p === 'any' ? null : p })} className="h-8">
                {t(p === 'any' ? 'search.anyTime' : `search.${p}`)}
              </Chip>
            )),
          )}
        </Card>

        <section aria-live="polite" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted">
              <b className="text-ink">{t('search.resultCount', { count: hits.length })}</b>
              {filters.sport !== 'all' && ` · ${t(`sports.${filters.sport}`)}`} · {t(`search.${filters.when}`)}
              {filters.part !== 'any' && ` · ${t(`search.${filters.part}`)}`}
            </p>
            <Segmented
              label={t('web.sport.sort')}
              value={sortByPrice ? 'price' : 'nearest'}
              onChange={(v) => update({ sort: v === 'price' ? 'price' : null })}
              options={[
                { value: 'nearest', label: t('sport.nearest') },
                { value: 'price', label: t('sport.cheapest') },
              ]}
            />
          </div>
          {events.length > 0 && (
            <>
              <h2 className="font-bold">{t('search.events')}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {events.map((e) => (
                  <EventCard key={e.id} event={e} />
                ))}
              </div>
            </>
          )}
          {hits.length ? (
            hits.map((hit) => <ResultRow key={`${hit.venue.id}-${hit.sport.code}`} hit={hit} date={date} />)
          ) : events.length ? null : (
            <Card className="flex flex-col items-center gap-2 p-10 text-center">
              <p className="text-lg font-bold">{t('search.noResults')}</p>
              <p className="text-muted">{t('search.noResultsHint')}</p>
              <Button variant="outline" className="mt-2" onClick={() => update({ q: null, sport: null, when: null, part: null })}>
                {t('search.clearFilters')}
              </Button>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
