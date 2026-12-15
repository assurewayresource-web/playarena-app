'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { CITY, isOpenLocation, LOCATIONS, nearestLocation, type LocationEntry } from '@/lib/location/catalog';
import { useProfileStore } from '@/stores/profile';

import { Icon } from '../Icon';
import { Button, Card, Pill } from '../ui';

type GeoNotice = 'detecting' | 'denied' | 'unavailable' | 'outside' | { found: LocationEntry } | { soon: LocationEntry } | null;

export function LocationPicker() {
  const { t, lang } = useT();
  const router = useRouter();
  // ?from=home (top-bar location pill) or ?from=account (Settings): go back there after confirming.
  const from = useSearchParams().get('from');
  const { user, profile, ready } = useAccess('location');
  const setLocation = useProfileStore((s) => s.setLocation);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(
    isOpenLocation(profile?.locationId) ? (profile?.locationId ?? null) : LOCATIONS.find((l) => isOpenLocation(l.id))?.id ?? null,
  );
  const [geo, setGeo] = useState<GeoNotice>(null);

  if (!ready || !user) return null;

  const name = (l: LocationEntry) => (lang === 'ta' ? l.nameTa : l.nameEn);
  const q = query.trim().toLocaleLowerCase();
  const list = LOCATIONS.filter((l) => !q || l.nameEn.toLocaleLowerCase().includes(q) || l.nameTa.includes(query.trim()));
  const chosen = LOCATIONS.find((l) => l.id === selected);

  const detail = (l: LocationEntry) =>
    l.courts !== undefined
      ? `${t('location.venues', { count: l.venues })} · ${t('location.courts', { count: l.courts })}`
      : t('location.venues', { count: l.venues });

  const detectLocation = () => {
    if (!navigator.geolocation) return setGeo('unavailable');
    setGeo('detecting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const near = nearestLocation(pos.coords.latitude, pos.coords.longitude);
        if (!near) return setGeo('outside');
        if (!isOpenLocation(near.id)) return setGeo({ soon: near });
        setSelected(near.id);
        setGeo({ found: near });
      },
      (err) => setGeo(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { timeout: 10000 },
    );
  };

  const geoText =
    geo === null
      ? null
      : geo === 'detecting'
        ? t('location.detecting')
        : typeof geo === 'string'
          ? t(`location.${geo}`)
          : 'found' in geo
            ? t('location.found', { name: name(geo.found) })
            : t('location.soonNearest', { name: name(geo.soon) });

  const confirm = () => {
    if (!chosen || !isOpenLocation(chosen.id)) return;
    setLocation(user.uid, chosen.id);
    if (from === 'account') router.replace('/account/settings');
    else if (from && window.history.length > 1) router.back();
    else router.replace('/home');
  };

  return (
    <div className="mx-auto grid max-w-[1280px] items-start gap-8 px-4 py-10 md:px-8 lg:grid-cols-[560px_1fr]">
      <Card className="flex flex-col gap-4 p-6 sm:p-8">
        <div>
          <h1 className="text-2xl font-extrabold break-words sm:text-[28px]">{t('location.title')}</h1>
          <p className="mt-1 text-muted">{t('web.location.subtitle', { city: CITY[lang] })}</p>
        </div>
        <div className="flex h-[50px] items-center gap-2.5 rounded-xl border border-line2 px-3.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary50">
          <Icon name="search" size={18} className="text-muted" />
          <input
            type="search"
            aria-label={t('location.search')}
            placeholder={t('location.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-full flex-1 bg-transparent outline-none placeholder:text-muted2"
          />
        </div>
        <button type="button" onClick={detectLocation} className="flex items-center gap-2 self-start font-bold text-primary hover:underline">
          <Icon name="locate" size={18} /> {t('location.useCurrent')}
        </button>
        {geoText && (
          <p role="status" className="-mt-1 text-[13px] text-muted">
            {geoText}
          </p>
        )}
        <div role="radiogroup" aria-label={t('web.location.pickOne')} className="flex flex-col">
          {list.length === 0 && <p className="py-4 text-muted">{t('location.noResults', { q: query.trim() })}</p>}
          {list.map((l) => {
            const open = isOpenLocation(l.id);
            const on = selected === l.id;
            return (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={!open}
                disabled={!open}
                onClick={() => setSelected(l.id)}
                className="flex items-center gap-3 border-t border-line px-1 py-3.5 text-left disabled:cursor-not-allowed"
              >
                <span className={`flex size-11 items-center justify-center rounded-xl ${open ? 'bg-primary50 text-primary' : 'bg-bg2 text-muted'}`}>
                  <Icon name="pin" />
                </span>
                <span className="flex-1">
                  <span className={`block font-bold ${open ? '' : 'text-muted'}`}>{name(l)}</span>
                  <span className="block text-[13px] text-muted">{detail(l)}</span>
                </span>
                {open ? (
                  <span className={`size-5 rounded-full border-[1.5px] ${on ? 'border-[6px] border-primary' : 'border-line2'}`} />
                ) : (
                  <Pill>{t('location.soon')}</Pill>
                )}
              </button>
            );
          })}
        </div>
        <Button onClick={confirm} disabled={!chosen || !isOpenLocation(chosen.id)}>
          {chosen ? t('web.location.confirm', { name: name(chosen) }) : t('location.next')}
        </Button>
      </Card>
      <div aria-hidden="true" className="relative hidden h-[640px] overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#E8EEF9] to-[#F3F6FB] lg:block">
        <svg className="absolute inset-0 size-full" preserveAspectRatio="none" viewBox="0 0 700 640">
          <g stroke="#D5DDEB" strokeWidth="10" fill="none">
            <path d="M0 200 Q300 180 700 260" />
            <path d="M120 0 L260 640" />
            <path d="M480 0 Q440 300 560 640" />
            <path d="M0 470 L700 420" />
          </g>
        </svg>
        <div className="absolute left-1/2 top-1/2 flex size-36 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary bg-primary/10 text-primary">
          <Icon name="pin" size={40} strokeWidth={2} />
        </div>
        {chosen && (
          <div className="absolute bottom-6 left-6 rounded-xl border border-line bg-white px-4 py-3">
            <div className="font-bold">{name(chosen)}</div>
            <div className="text-[13px] text-muted">{t('web.location.mapCaption', { count: chosen.venues })}</div>
          </div>
        )}
      </div>
    </div>
  );
}
