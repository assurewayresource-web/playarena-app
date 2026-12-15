'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { CourtRow, VenueRow, VenueSportRow } from '@/lib/backend/types';
import { formatRupees } from '@/lib/booking/pricing';
import { formatHour } from '@/lib/format';
import { SPORT_CODES, type SportCode } from '@/lib/profile';

import { Icon } from '../../Icon';
import { inputClass, Modal } from '../../Overlay';
import { Button, ButtonLink, Card, Chip, Pill, Segmented, Switch } from '../../ui';
import { AdminTitle, DayPicker, Drawer, ErrorNote, Labeled, LoadState, useAction, useAdminData } from '../kit';
import { hourOf, unitName, venueLabel } from '../shared';

const UNIT: Record<SportCode, 'court' | 'table' | 'ring'> = { badminton: 'court', table_tennis: 'table', chess: 'table', boxing: 'ring' };
const SURFACES = ['synthetic', 'wooden', 'concrete', 'canvas'] as const;
const digits = (v: string) => v.replace(/\D/g, '');

/** Venue picker shared by Sports & courts and Pricing. */
export function VenuePicker({ venues, value, onChange }: { venues: VenueRow[]; value: string; onChange: (id: string) => void }) {
  const { t, lang } = useT();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t('admin.field_venue')}</span>
      <Icon name="building" size={16} className="pointer-events-none absolute left-3 text-muted" />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 max-w-[280px] appearance-none truncate rounded-full border border-line2 bg-white pl-9 pr-9 text-[13px] font-semibold">
        {venues.map((v) => (
          <option key={v.id} value={v.id}>
            {venueLabel(v, lang)}
          </option>
        ))}
      </select>
      <Icon name="down" size={16} className="pointer-events-none absolute right-3 text-muted" />
    </label>
  );
}

/** Web page 32 — Sports & courts (app screens 42–44). Add sport opens as a side panel, Add court as a pop-up. */
export function CourtsPage() {
  const { t, lang } = useT();
  const params = useSearchParams();
  const router = useRouter();
  const data = useAdminData(() => backend.adminVenues(), []);
  const [sportForm, setSportForm] = useState<VenueSportRow | 'new' | null>(null);
  const [courtFor, setCourtFor] = useState<VenueSportRow | null>(null);
  const act = useAction();

  return (
    <LoadState loaded={data}>
      {() => {
        const venues = data.data!;
        const venue = venues.find((v) => v.id === params.get('venue')) ?? venues[0];
        if (!venue) return <AdminTitle title={t('admin.sportsCourts')} sub={t('web.admin.noVenues')} />;
        const bookable = venue.venue_sports.some((s) => s.visible && s.courts.some((c) => c.status === 'active'));
        return (
          <>
            <AdminTitle
              title={t('admin.sportsCourts')}
              actions={
                <>
                  <VenuePicker venues={venues} value={venue.id} onChange={(id) => router.replace(`/admin/courts?venue=${id}`)} />
                  <ButtonLink href={`/admin/slots?venue=${venue.id}`} size="sm" variant="outline">
                    <Icon name="calendar" size={16} /> {t('admin.slotsTitle')}
                  </ButtonLink>
                  {venue.venue_sports.length < SPORT_CODES.length && (
                    <Button size="sm" onClick={() => setSportForm('new')}>
                      <Icon name="plus" size={16} /> {t('admin.addSport')}
                    </Button>
                  )}
                </>
              }
            />
            <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {t('admin.visible')} · {venueLabel(venue, lang)}
                </p>
                <p className="text-[13px] text-muted">{t(bookable ? 'admin.visibleHint' : 'admin.needsCourt')}</p>
              </div>
              <Pill tone={venue.status === 'active' ? 'success' : 'warning'}>{t(`admin.status_${venue.status}`)}</Pill>
              <Switch
                checked={venue.status === 'active'}
                label={t('admin.visible')}
                onChange={() => (venue.status === 'active' || bookable) && void act.run(() => backend.setVenueStatus(venue.id, venue.status === 'active' ? 'draft' : 'active'))}
              />
            </Card>
            <ErrorNote text={act.error} />
            {venue.venue_sports.length === 0 && (
              <Card className="p-8 text-center">
                <p className="font-bold">{t('web.admin.noSports')}</p>
                <Button className="mt-3" onClick={() => setSportForm('new')}>
                  {t('admin.addSport')}
                </Button>
              </Card>
            )}
            <div className="flex flex-col gap-4">
              {venue.venue_sports.map((s) => {
                const courts = [...s.courts].sort((a, b) => a.number - b.number);
                return (
                  <Card key={s.id} className="p-5">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-extrabold">{t(`sports.${s.sport_code}`)}</h2>
                        <p className="text-[13px] text-muted">
                          {t('admin.unitCount', { count: courts.length })} · {t('admin.perHour', { price: formatRupees(s.base_price) })} · {t('admin.maxPlayers')}: {s.max_players}
                        </p>
                      </div>
                      <Pill tone={s.visible ? 'success' : 'neutral'}>{s.visible ? t('web.admin.shown') : t('admin.status_hidden')}</Pill>
                      <Button size="sm" variant="outline" onClick={() => setSportForm(s)}>
                        {t('web.admin.edit')}
                      </Button>
                    </div>
                    <ul className="mt-3 flex flex-col gap-2">
                      {courts.map((c) => (
                        <CourtLine key={c.id} c={c} sport={s} />
                      ))}
                    </ul>
                    <button type="button" onClick={() => setCourtFor(s)} className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-bold text-primary hover:underline">
                      <Icon name="plus" size={16} /> {t(`admin.add_${UNIT[s.sport_code]}`)}
                    </button>
                  </Card>
                );
              })}
            </div>
            <DeleteVenue venue={venue} />
            {sportForm && <SportDrawer venue={venue} current={sportForm === 'new' ? undefined : sportForm} onClose={() => setSportForm(null)} />}
            {courtFor && <CourtModal venue={venue} sport={courtFor} onClose={() => setCourtFor(null)} />}
          </>
        );
      }}
    </LoadState>
  );
}

/** App: "Delete venue" (script 0017). Only a venue that was never booked can go; otherwise the admin is told to hide it. */
function DeleteVenue({ venue }: { venue: VenueRow }) {
  const { t } = useT();
  const router = useRouter();
  const act = useAction();
  const [ask, setAsk] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const close = () => {
    setAsk(false);
    setBlocked(false);
    act.setError(null);
  };
  const remove = async () => {
    const r = await act.run(() => backend.deleteVenue(venue.id));
    if (r?.error === 'has_bookings') return setBlocked(true);
    if (r) router.replace('/admin/venues');
  };
  return (
    <>
      <div className="mt-6 flex justify-end">
        <Button variant="outline" className="border-error text-error" onClick={() => setAsk(true)}>
          <Icon name="trash" size={16} /> {t('admin.deleteVenue')}
        </Button>
      </div>
      {ask && (
        <Modal title={t('admin.deleteVenueTitle')} onClose={close}>
          <p className="text-[15px] text-muted">{t(blocked ? 'admin.deleteVenueBlocked' : 'admin.deleteVenueBody')}</p>
          <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="sm:flex-1" onClick={close}>
              {t(blocked ? 'common.close' : 'web.common.cancel')}
            </Button>
            {!blocked && (
              <Button variant="danger" className="sm:flex-1" disabled={act.busy} onClick={() => void remove()}>
                {t('admin.delete')}
              </Button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

function CourtLine({ c, sport }: { c: CourtRow; sport: VenueSportRow }) {
  const { t } = useT();
  const act = useAction();
  const days = c.operating_days.length === 7 ? t('admin.daily') : c.operating_days.map((d) => t(`admin.day_${d}`)).join(', ');
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl bg-bg3 px-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="font-bold">{c.name || unitName(sport.sport_code, c.number, t)}</span>
        <span className="ml-2 text-[13px] text-muted">
          {t(`admin.type_${c.type}`)}
          {c.surface ? ` · ${t(`admin.surface_${c.surface}`)}` : ''} · {days}
        </span>
      </span>
      <label className="flex items-center gap-2">
        <span className="sr-only">{t('admin.status')}</span>
        <select
          value={c.status}
          disabled={act.busy}
          onChange={(e) => void act.run(() => backend.setCourtStatus(c.id, e.target.value as CourtRow['status']))}
          className={`h-8 rounded-full border px-3 text-[12px] font-bold ${c.status === 'active' ? 'border-success/30 bg-success-bg text-success' : c.status === 'maintenance' ? 'border-warning/30 bg-warning-bg text-warning' : 'border-line2 bg-white text-muted'}`}
        >
          {(['active', 'maintenance', 'hidden'] as const).map((s) => (
            <option key={s} value={s}>
              {t(`admin.court_${s}`)}
            </option>
          ))}
        </select>
      </label>
      {act.error && <p className="w-full text-[12px] text-error">{act.error}</p>}
    </li>
  );
}

/** Add sport / Edit sport (app screen 43), with equipment rental. */
function SportDrawer({ venue, current, onClose }: { venue: VenueRow; current?: VenueSportRow; onClose: () => void }) {
  const { t, lang } = useT();
  const taken = venue.venue_sports.map((s) => s.sport_code);
  const [code, setCode] = useState<SportCode | null>(current?.sport_code ?? SPORT_CODES.find((c) => !taken.includes(c)) ?? null);
  const [price, setPrice] = useState(current ? String(current.base_price / 100) : '');
  const [players, setPlayers] = useState(String(current?.max_players ?? 2));
  const [age, setAge] = useState(String(current?.min_age ?? 8));
  const [about, setAbout] = useState(current?.about_en ?? '');
  const [aboutTa, setAboutTa] = useState(current && current.about_ta !== current.about_en ? current.about_ta : '');
  const [visible, setVisible] = useState(current?.visible ?? true);
  const [removed, setRemoved] = useState<number[]>([]);
  const [added, setAdded] = useState<{ name: string; price: number; perPlayer: boolean }[]>([]);
  const [item, setItem] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [perPlayer, setPerPlayer] = useState(false);
  const act = useAction();
  const valid = !!code && Number(price) > 0 && Number(players) > 0 && Number(players) <= 20;

  const items = [
    ...(current?.equipment_items ?? []).filter((e) => !removed.includes(e.id)).map((e) => ({ key: `o${e.id}`, name: lang === 'ta' ? e.name_ta : e.name_en, price: e.price, perPlayer: e.per_player, remove: () => setRemoved([...removed, e.id]) })),
    ...added.map((e, i) => ({ key: `n${i}`, name: e.name, price: e.price, perPlayer: e.perPlayer, remove: () => setAdded(added.filter((_, n) => n !== i)) })),
  ];

  const save = async () => {
    const r = await act.run(() =>
      backend.saveSport(
        { venue_id: venue.id, sport_code: code!, base_price: Number(price) * 100, max_players: Number(players), min_age: Number(age || 0), about_en: about.trim(), about_ta: aboutTa.trim() || about.trim(), visible },
        current?.id,
        added,
        removed,
      ),
    );
    if (r !== undefined) onClose();
  };

  return (
    <Drawer
      title={t(current ? 'admin.editSport' : 'admin.addSport')}
      sub={venueLabel(venue, lang)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            {t('web.common.cancel')}
          </Button>
          <Button className="flex-1" disabled={!valid || act.busy} onClick={() => void save()}>
            {t('admin.saveSport')}
          </Button>
        </>
      }
    >
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.sportType')}</p>
        <div className="flex flex-wrap gap-2">
          {SPORT_CODES.filter((c) => (current ? c === current.sport_code : !taken.includes(c))).map((c) => (
            <Chip key={c} selected={code === c} onClick={() => setCode(c)}>
              {t(`sports.${c}`)}
            </Chip>
          ))}
        </div>
        {!code && <p className="mt-1 text-[13px] text-muted">{t('admin.allSportsAdded')}</p>}
      </div>
      <Labeled label={t('admin.basePrice')} hint={t('web.admin.gstHint')}>
        {(id) => <input id={id} inputMode="numeric" value={price} maxLength={5} onChange={(e) => setPrice(digits(e.target.value))} className={inputClass(false)} />}
      </Labeled>
      <div className="flex gap-3">
        <Labeled label={t('admin.maxPlayers')}>{(id) => <input id={id} inputMode="numeric" value={players} maxLength={2} onChange={(e) => setPlayers(digits(e.target.value))} className={inputClass(Number(players) > 20)} />}</Labeled>
        <Labeled label={t('admin.minAge')}>{(id) => <input id={id} inputMode="numeric" value={age} maxLength={2} onChange={(e) => setAge(digits(e.target.value))} className={inputClass(false)} />}</Labeled>
      </div>
      <Labeled label={t('admin.about')}>{(id) => <textarea id={id} rows={3} value={about} maxLength={400} onChange={(e) => setAbout(e.target.value)} className={`${inputClass(false)} h-auto py-3`} />}</Labeled>
      <Labeled label={t('admin.aboutTamil')}>{(id) => <textarea id={id} lang="ta" rows={3} value={aboutTa} maxLength={400} onChange={(e) => setAboutTa(e.target.value)} className={`${inputClass(false)} h-auto py-3`} />}</Labeled>
      <div className="flex items-center gap-3 rounded-xl border border-line p-3">
        <span className="flex-1">
          <span className="block text-[14px] font-bold">{t('admin.visible')}</span>
          <span className="block text-[12px] text-muted">{t('admin.sportVisibleHint')}</span>
        </span>
        <Switch checked={visible} label={t('admin.visible')} onChange={() => setVisible(!visible)} />
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.equipment')}</p>
        <ul className="flex flex-col gap-1.5">
          {items.map((e) => (
            <li key={e.key} className="flex items-center gap-2 rounded-lg bg-bg3 px-3 py-2 text-[14px]">
              <span className="flex-1">
                {e.name} · {formatRupees(e.price)}
                {e.perPlayer && <span className="text-muted"> · {t('admin.perPlayer')}</span>}
              </span>
              <button type="button" onClick={e.remove} aria-label={t('admin.remove', { name: e.name })} className="rounded p-1 text-error hover:bg-error-bg">
                <Icon name="trash" size={15} />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-line2 p-3">
          <Labeled label={t('admin.itemName')}>{(id) => <input id={id} value={item} maxLength={40} onChange={(e) => setItem(e.target.value)} className={`${inputClass(false)} h-10`} />}</Labeled>
          <div className="w-28">
            <Labeled label={t('admin.itemPrice')}>{(id) => <input id={id} inputMode="numeric" value={itemPrice} maxLength={4} onChange={(e) => setItemPrice(digits(e.target.value))} className={`${inputClass(false)} h-10`} />}</Labeled>
          </div>
          <label className="flex h-10 items-center gap-2 text-[13px]">
            <input type="checkbox" checked={perPlayer} onChange={(e) => setPerPlayer(e.target.checked)} className="size-4" /> {t('admin.perPlayer')}
          </label>
          <Button
            size="sm"
            variant="soft"
            disabled={item.trim().length < 2 || !(Number(itemPrice) > 0)}
            onClick={() => {
              setAdded([...added, { name: item.trim(), price: Number(itemPrice) * 100, perPlayer }]);
              setItem('');
              setItemPrice('');
              setPerPlayer(false);
            }}
          >
            {t('admin.addItem')}
          </Button>
        </div>
      </div>
      <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
    </Drawer>
  );
}

/** Add court / table / ring (app screen 44). */
function CourtModal({ venue, sport, onClose }: { venue: VenueRow; sport: VenueSportRow; onClose: () => void }) {
  const { t, lang } = useT();
  const number = Math.max(0, ...sport.courts.map((c) => c.number)) + 1;
  const [name, setName] = useState(unitName(sport.sport_code, number, t));
  const [type, setType] = useState<CourtRow['type']>(venue.indoor ? 'indoor' : 'outdoor');
  const [surface, setSurface] = useState<string>(sport.sport_code === 'boxing' ? 'canvas' : sport.sport_code === 'badminton' ? 'synthetic' : 'wooden');
  const [days, setDays] = useState([1, 2, 3, 4, 5, 6, 7]);
  const [status, setStatus] = useState<CourtRow['status']>('active');
  const act = useAction();
  const unit = t(`admin.add_${UNIT[sport.sport_code]}`);
  const slots = hourOf(venue.closes_at) - hourOf(venue.opens_at);

  const save = async () => {
    const r = await act.run(() => backend.addCourt({ venue_sport_id: sport.id, number, name: name.trim() || null, type, surface, operating_days: days, status }).then(() => true));
    if (r) onClose();
  };

  return (
    <Modal title={unit} onClose={onClose}>
      <p className="-mt-2 mb-4 text-[13px] text-muted">
        {t(`sports.${sport.sport_code}`)} · {venueLabel(venue, lang)}
      </p>
      <div className="flex flex-col gap-4">
        <Labeled label={t('admin.courtName')}>{(id) => <input id={id} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} className={inputClass(false)} />}</Labeled>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.type')}</p>
          <Segmented label={t('admin.type')} value={type} onChange={setType} options={(['indoor', 'outdoor'] as const).map((x) => ({ value: x, label: t(`admin.type_${x}`) }))} />
        </div>
        <Labeled label={t('admin.surface')}>
          {(id) => (
            <select id={id} value={surface} onChange={(e) => setSurface(e.target.value)} className={inputClass(false)}>
              {SURFACES.map((s) => (
                <option key={s} value={s}>
                  {t(`admin.surface_${s}`)}
                </option>
              ))}
            </select>
          )}
        </Labeled>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.days')}</p>
          <DayPicker value={days} onChange={setDays} />
          <p className="mt-1.5 text-[12px] text-muted">{t('admin.venueHours', { from: formatHour(hourOf(venue.opens_at)), to: formatHour(hourOf(venue.closes_at)) })}</p>
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.status')}</p>
          <Segmented label={t('admin.status')} value={status} onChange={setStatus} options={(['active', 'maintenance', 'hidden'] as const).map((x) => ({ value: x, label: t(`admin.court_${x}`) }))} />
        </div>
        <p className="text-[13px] text-muted">{t('admin.slotsInfo', { count: slots, price: formatRupees(sport.base_price) })}</p>
        <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="sm:flex-1" onClick={onClose}>
            {t('web.common.cancel')}
          </Button>
          <Button className="sm:flex-1" disabled={act.busy || days.length === 0} onClick={() => void save()}>
            {unit}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
