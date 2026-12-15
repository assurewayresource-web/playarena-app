'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { VenueInput } from '@/lib/backend/api';
import type { LocationRow, VenueRow } from '@/lib/backend/types';
import { formatHour } from '@/lib/format';
import { KNOWN_AMENITIES } from '@/lib/venues/catalog';

import { Icon } from '../../Icon';
import { inputClass, Modal } from '../../Overlay';
import { Photo } from '../../Photo';
import { Button, Card, Chip, Pill, Switch } from '../../ui';
import { AdminTitle, Drawer, ErrorNote, HourSelect, Labeled, LoadState, SearchInput, useAction, useAdminData } from '../kit';
import { areaLabel, hourOf, venueImage, venueLabel } from '../shared';

const AMENITIES = KNOWN_AMENITIES;
const MAX_PHOTOS = 8;

/** Web page 31 — Locations & venues (app screens 40 + 41). Add / edit venue opens as a side panel. */
export function VenuesPage() {
  const { t, lang } = useT();
  const data = useAdminData(async () => {
    const [venues, areas] = await Promise.all([backend.adminVenues(), backend.adminLocations()]);
    return { venues, areas };
  }, []);
  const [editing, setEditing] = useState<VenueRow | 'new' | null>(null);
  const [addArea, setAddArea] = useState(false);
  const [photos, setPhotos] = useState<string | null>(null);
  const [text, setText] = useState('');
  const needle = text.trim().toLowerCase();
  const act = useAction();

  return (
    <>
      <AdminTitle
        title={t('admin.locationsVenues')}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setAddArea(true)}>
              <Icon name="plus" size={16} /> {t('admin.addLocation')}
            </Button>
            <Button size="sm" onClick={() => setEditing('new')}>
              <Icon name="plus" size={16} /> {t('admin.addVenue')}
            </Button>
          </>
        }
      />
      <ErrorNote text={act.error} />
      <div className="mb-4 max-w-sm">
        <SearchInput value={text} onChange={setText} placeholder={t('admin.searchVenues')} />
      </div>
      <LoadState loaded={data}>
        {() => {
          const { venues, areas } = data.data!;
          return (
            <div className="flex flex-col gap-4">
              {areas.map((area) => {
                const wards = new Set(area.wards.map((w) => w.id));
                const here = venues.filter((v) => wards.has(v.ward_id) && (!needle || `${v.name_en} ${v.name_ta} ${v.address_en}`.toLowerCase().includes(needle)));
                if (needle && here.length === 0) return null;
                return (
                  <Card key={area.id} className="overflow-hidden">
                    <div className="flex flex-wrap items-center gap-3 border-b border-line bg-bg3 px-5 py-3">
                      <Icon name="pin" size={18} className="text-primary" />
                      <h2 className="flex-1 text-[17px] font-extrabold">
                        {areaLabel(area, lang)}{' '}
                        {area.wards.length > 0 && <span className="text-[13px] font-medium text-muted">· {area.wards.map((w) => t('admin.ward', { number: w.number })).join(', ')}</span>}
                      </h2>
                      <span className={`text-[13px] font-semibold ${area.status === 'active' ? 'text-success' : 'text-muted'}`}>
                        {t(area.status === 'active' ? 'admin.areaOpen' : 'admin.areaSoon')}
                      </span>
                      <Switch checked={area.status === 'active'} label={t('admin.areaOpenHint')} onChange={() => void act.run(() => backend.setLocationOpen(area.id, area.status !== 'active'))} />
                    </div>
                    {here.length === 0 ? (
                      <p className="px-5 py-4 text-[14px] text-muted">{t('web.admin.noVenuesHere')}</p>
                    ) : (
                      <ul className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
                        {here.map((v) => (
                          <VenueTile key={v.id} v={v} onEdit={() => setEditing(v)} onPhotos={() => setPhotos(v.id)} />
                        ))}
                      </ul>
                    )}
                  </Card>
                );
              })}
              {editing && <VenueDrawer existing={editing === 'new' ? undefined : editing} areas={areas} onClose={() => setEditing(null)} />}
              {photos && venues.find((v) => v.id === photos) && <PhotosModal venue={venues.find((v) => v.id === photos)!} onClose={() => setPhotos(null)} />}
            </div>
          );
        }}
      </LoadState>
      {addArea && <AreaModal onClose={() => setAddArea(false)} />}
    </>
  );
}

/**
 * One venue as a photo card (same as the app): uploaded cover, else the bundled one. The photo opens its sports & courts
 * (where "Visible to players" now lives, as in the app); below are Edit details, Photos and Slots & bookings.
 */
function VenueTile({ v, onEdit, onPhotos }: { v: VenueRow; onEdit: () => void; onPhotos: () => void }) {
  const { t, lang } = useT();
  const units = v.venue_sports.reduce((n, s) => n + s.courts.length, 0);
  const bookable = v.venue_sports.some((s) => s.visible && s.courts.some((c) => c.status === 'active'));
  return (
    <li className={`flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition duration-200 hover:shadow-lg hover:shadow-ink/5 ${v.status === 'active' ? '' : 'opacity-85'}`}>
      <Link href={`/admin/courts?venue=${v.id}`} aria-label={`${venueLabel(v, lang)} · ${t('admin.sportsCourts')}`} className="group relative flex h-32 items-end overflow-hidden bg-bg2">
        <Photo src={venueImage(v.id, null, v.photo_urls)} alt="" fill sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" />
        <span className="absolute inset-0 bg-gradient-to-b from-transparent from-20% to-ink/85" aria-hidden />
        <span className="absolute top-2.5 right-2.5">
          <Pill tone={v.status === 'active' ? 'success' : v.status === 'draft' ? 'warning' : 'neutral'}>{t(`admin.status_${v.status}`)}</Pill>
        </span>
        <span className="relative line-clamp-2 px-4 pb-2.5 text-lg font-bold text-white">{venueLabel(v, lang)}</span>
      </Link>
      <div className="flex flex-1 flex-col gap-3 px-4 py-3">
        <p className="text-[13px] text-muted">
          {t('admin.sportCount', { count: v.venue_sports.length })} · {t('admin.unitCount', { count: units })} · {formatHour(hourOf(v.opens_at))} – {formatHour(hourOf(v.closes_at))}
        </p>
        {!bookable && v.status !== 'active' && <p className="-mt-2 text-[12px] text-warning">{t('admin.needsCourt')}</p>}
        <div className="mt-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Icon name="edit" size={15} /> {t('admin.editDetails')}
          </Button>
          <Button size="sm" variant="outline" onClick={onPhotos}>
            <Icon name="image" size={15} /> {t('admin.photos')}
          </Button>
          <Link href={`/admin/slots?venue=${v.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-primary50 px-3.5 text-sm font-bold text-primary hover:bg-primary200/60">
            <Icon name="calendar" size={15} /> {t('admin.slotsTitle')}
          </Link>
        </div>
      </div>
    </li>
  );
}

/** Add venue / Edit venue (app screen 41). A new venue starts as a draft; it is shown to players once it has a court. */
function VenueDrawer({ existing, areas, onClose }: { existing?: VenueRow; areas: LocationRow[]; onClose: () => void }) {
  const { t, lang } = useT();
  const [name, setName] = useState(existing?.name_en ?? '');
  const [nameTa, setNameTa] = useState(existing && existing.name_ta !== existing.name_en ? existing.name_ta : '');
  const [wardId, setWardId] = useState(existing?.ward_id ?? areas[0]?.wards[0]?.id ?? '');
  const [address, setAddress] = useState(existing?.address_en ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  // Coordinates are no longer asked for (same as the app): the map link is required. An existing venue keeps the ones it has.
  const pin = existing?.lat != null && existing.lng != null ? { lat: existing.lat, lng: existing.lng } : null;
  const [mapUrl, setMapUrl] = useState(existing?.map_url ?? '');
  const [opens, setOpens] = useState(existing ? hourOf(existing.opens_at) : 9);
  const [closes, setCloses] = useState(existing ? hourOf(existing.closes_at) : 22);
  const [indoor, setIndoor] = useState(existing?.indoor ?? true);
  const [amenities, setAmenities] = useState<string[]>(existing?.amenities ?? []);
  const [otherAmenity, setOtherAmenity] = useState('');
  const customAmenities = amenities.filter((a) => !(AMENITIES as readonly string[]).includes(a));
  const addAmenity = () => {
    const text = otherAmenity.trim().replace(/\s+/g, ' ');
    if (!text || amenities.some((a) => a.toLowerCase() === text.toLowerCase()) || customAmenities.length >= 12) return;
    setAmenities([...amenities, text]);
    setOtherAmenity('');
  };
  const act = useAction();
  const router = useRouter();

  const link = mapUrl.trim();
  const linkOk = /^https:\/\/\S+$/.test(link);
  const phoneDigits = phone.replace(/\D/g, '');
  const phoneOk = phone.trim() === '' || /^(91)?[6-9]\d{9}$/.test(phoneDigits) || /^0\d{9,11}$/.test(phoneDigits);
  const valid = name.trim().length > 2 && !!wardId && address.trim().length > 5 && linkOk && phoneOk && closes > opens;

  const input = (): VenueInput => ({
    name: name.trim(),
    nameTa: nameTa.trim() || name.trim(),
    wardId,
    address: address.trim(),
    lat: pin?.lat ?? null,
    lng: pin?.lng ?? null,
    mapUrl: link,
    phone: phone.trim() ? `+91${phoneDigits.slice(-10)}` : null,
    amenities,
    opens,
    closes,
    indoor,
  });

  const save = async (next: boolean) => {
    const ok = await act.run(async () => {
      if (existing) await backend.updateVenue(existing.id, input());
      else return backend.addVenue(input(), false);
      return existing.id;
    });
    if (ok === undefined) return;
    if (next && !existing) router.push(`/admin/courts?venue=${ok}`);
    else onClose();
  };

  return (
    <Drawer
      title={t(existing ? 'admin.editVenue' : 'admin.addVenue')}
      sub={t('admin.basicDetails')}
      onClose={onClose}
      footer={
        existing ? (
          <>
            <Button variant="outline" className="flex-1" onClick={onClose}>
              {t('web.common.cancel')}
            </Button>
            <Button className="flex-1" disabled={!valid || act.busy} onClick={() => void save(false)}>
              {t('admin.saveChanges')}
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" className="flex-1" disabled={!valid || act.busy} onClick={() => void save(false)}>
              {t('admin.saveDraft')}
            </Button>
            <Button className="flex-1" disabled={!valid || act.busy} onClick={() => void save(true)}>
              {t('web.admin.nextSports')}
            </Button>
          </>
        )
      }
    >
      <Labeled label={t('admin.venueName')}>{(id) => <input id={id} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputClass(false)} />}</Labeled>
      <Labeled label={t('web.admin.venueNameTa')}>
        {(id) => <input id={id} lang="ta" value={nameTa} maxLength={80} onChange={(e) => setNameTa(e.target.value)} className={inputClass(false)} />}
      </Labeled>
      <Labeled label={t('admin.location')}>
        {(id) => (
          <select id={id} value={wardId} onChange={(e) => setWardId(e.target.value)} className={inputClass(false)}>
            {areas.flatMap((a) =>
              a.wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {areaLabel(a, lang)} · {t('admin.ward', { number: w.number })}
                </option>
              )),
            )}
          </select>
        )}
      </Labeled>
      <Labeled label={t('admin.address')}>
        {(id) => <textarea id={id} rows={2} value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} className={`${inputClass(false)} h-auto py-3`} />}
      </Labeled>
      <Labeled label={t('admin.mapLink')} hint={t('admin.mapLinkHint')}>
        {(id) => (
          <input id={id} type="url" inputMode="url" value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} className={inputClass(link !== '' && !linkOk)} placeholder="https://maps.app.goo.gl/…" />
        )}
      </Labeled>
      {link !== '' && !linkOk && <p className="-mt-2 text-[13px] text-error">{t('admin.mapLinkBad')}</p>}
      <Labeled label={t('web.admin.venuePhone')}>
        {(id) => <input id={id} type="tel" inputMode="tel" value={phone} maxLength={16} onChange={(e) => setPhone(e.target.value)} className={inputClass(!phoneOk)} placeholder="98765 43210" />}
      </Labeled>
      {!phoneOk && <p className="-mt-2 text-[13px] text-error">{t('web.admin.phoneBad')}</p>}
      <div className="flex gap-3">
        <Labeled label={t('admin.opens')}>{(id) => <HourSelect id={id} value={opens} onChange={setOpens} from={5} to={12} />}</Labeled>
        <Labeled label={t('admin.closes')}>{(id) => <HourSelect id={id} value={closes} onChange={setCloses} from={14} to={24} />}</Labeled>
      </div>
      <p className="-mt-2 text-[12px] text-muted">{t('web.admin.slotNote')}</p>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.type')}</p>
        <div className="flex gap-2">
          {[true, false].map((x) => (
            <Chip key={String(x)} selected={indoor === x} onClick={() => setIndoor(x)}>
              {t(x ? 'admin.type_indoor' : 'admin.type_outdoor')}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.amenities')}</p>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => (
            <Chip key={a} selected={amenities.includes(a)} onClick={() => setAmenities(amenities.includes(a) ? amenities.filter((x) => x !== a) : [...amenities, a])}>
              {t(`venueDetail.amenities.${a}`)}
            </Chip>
          ))}
          {customAmenities.map((a) => (
            <Chip key={a} selected onClick={() => setAmenities(amenities.filter((x) => x !== a))}>
              {a} ✕
            </Chip>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addAmenity();
          }}
        >
          <input
            aria-label={t('admin.otherAmenity')}
            placeholder={t('admin.otherAmenity')}
            value={otherAmenity}
            maxLength={30}
            onChange={(e) => setOtherAmenity(e.target.value)}
            className={`${inputClass(false)} min-w-0 flex-1`}
          />
          <Button type="submit" variant="outline" disabled={!otherAmenity.trim() || customAmenities.length >= 12}>
            {t('admin.addAmenity')}
          </Button>
        </form>
      </div>
      <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
    </Drawer>
  );
}

function AreaModal({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const [name, setName] = useState('');
  const [nameTa, setNameTa] = useState('');
  const [ward, setWard] = useState('');
  const act = useAction();
  const valid = name.trim().length > 2 && Number(ward) > 0;
  return (
    <Modal title={t('admin.addLocation')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Labeled label={t('admin.locationName')}>{(id) => <input id={id} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputClass(false)} />}</Labeled>
        <Labeled label={t('admin.tamilName')}>{(id) => <input id={id} lang="ta" value={nameTa} maxLength={60} onChange={(e) => setNameTa(e.target.value)} className={inputClass(false)} />}</Labeled>
        <Labeled label={t('admin.wardNumber')}>
          {(id) => <input id={id} inputMode="numeric" value={ward} maxLength={3} onChange={(e) => setWard(e.target.value.replace(/\D/g, ''))} className={`${inputClass(false)} w-32`} />}
        </Labeled>
        <p className="text-[13px] text-muted">{t('web.admin.areaNote')}</p>
        <ErrorNote text={act.error} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="sm:flex-1" onClick={onClose}>
            {t('web.common.cancel')}
          </Button>
          <Button
            className="sm:flex-1"
            disabled={!valid || act.busy}
            onClick={async () => (await act.run(() => backend.addLocation(name.trim(), nameTa.trim(), Number(ward)))) !== undefined && onClose()}
          >
            {t('admin.saveLocation')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Venue photos (app PhotoStrip): the first is the cover; up to 8. */
function PhotosModal({ venue, onClose }: { venue: VenueRow; onClose: () => void }) {
  const { t, lang } = useT();
  const file = useRef<HTMLInputElement>(null);
  const act = useAction();
  const urls = venue.photo_urls;
  const set = (next: string[]) => act.run(() => backend.setVenuePhotos(venue.id, next));
  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return act.setError(t('admin.photosHint'));
    await act.run(async () => {
      const url = await backend.uploadPhoto(venue.id, f);
      await backend.setVenuePhotos(venue.id, [...urls, url]);
    });
  };
  return (
    <Modal title={`${t('admin.photos')} · ${venueLabel(venue, lang)}`} onClose={onClose} wide>
      <p className="text-[13px] text-muted">{t('admin.photosHint')}</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {urls.map((u, i) => (
          <div key={u} className="overflow-hidden rounded-xl border border-line">
            <div className="relative aspect-[4/3] bg-bg2">
              <Photo src={u} alt="" fill sizes="200px" className="object-cover" />
              {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">{t('admin.cover')}</span>}
            </div>
            <div className="flex gap-1 p-1.5">
              {i > 0 && (
                <button
                  type="button"
                  disabled={act.busy}
                  onClick={() => void set([u, ...urls.filter((x) => x !== u)])}
                  className="flex-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-primary hover:bg-primary50"
                >
                  {t('admin.makeCover')}
                </button>
              )}
              <button
                type="button"
                disabled={act.busy}
                aria-label={t('admin.removePhotoTitle')}
                onClick={() => window.confirm(`${t('admin.removePhotoTitle')}\n${t('admin.removePhotoBody')}`) && void set(urls.filter((x) => x !== u))}
                className="ml-auto rounded-lg p-1 text-error hover:bg-error-bg"
              >
                <Icon name="trash" size={16} />
              </button>
            </div>
          </div>
        ))}
        {urls.length < MAX_PHOTOS && (
          <button
            type="button"
            disabled={act.busy}
            onClick={() => file.current?.click()}
            className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line2 text-[13px] font-semibold text-muted hover:bg-bg3"
          >
            <Icon name="plus" size={22} />
            {act.busy ? t('web.admin.uploading') : t('admin.addPhoto')}
          </button>
        )}
      </div>
      {urls.length >= MAX_PHOTOS && <p className="mt-2 text-[13px] text-muted">{t('admin.photoLimit')}</p>}
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void upload(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
      <ErrorNote text={act.error && `${t('admin.uploadFailed')}: ${act.error}`} />
    </Modal>
  );
}
