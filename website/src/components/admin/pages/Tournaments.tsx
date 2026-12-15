'use client';

import { useRef, useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { EventRow, LocationRow, VenueRow } from '@/lib/backend/types';
import { parseDateKey } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { formatHour } from '@/lib/format';
import { LAUNCH_LOCATION_ID } from '@/lib/location/catalog';
import { SPORT_CODES, type SportCode } from '@/lib/profile';

import { Icon } from '../../Icon';
import { inputClass, Modal } from '../../Overlay';
import { Photo } from '../../Photo';
import { Button, Card, Pill, Segmented, Switch } from '../../ui';
import { AdminTitle, Drawer, ErrorNote, HourSelect, Labeled, LoadState, SearchInput, todayKey, useAction, useAdminData } from '../kit';
import { PhotoCard } from '../PhotoCard';
import { areaLabel, venueImage, venueLabel } from '../shared';

/** Web page 38 — Tournaments (app: admin/events + event-new). Shown on players' Home in that area while published. */
export function TournamentsPage() {
  const { t, lang } = useT();
  const data = useAdminData(async () => {
    const [events, venues, areas] = await Promise.all([backend.adminEvents(), backend.adminVenues(), backend.adminLocations()]);
    return { events, venues, areas };
  }, []);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [editing, setEditing] = useState<EventRow | 'new' | null>(null);
  const [text, setText] = useState('');
  const act = useAction();
  const today = todayKey();

  return (
    <>
      <AdminTitle
        title={t('web.admin.tournaments')}
        sub={t('web.admin.tournamentsSub')}
        actions={
          <Button size="sm" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} /> {t('web.admin.addTournament')}
          </Button>
        }
      />
      <LoadState loaded={data}>
        {() => {
          const { events, venues, areas } = data.data!;
          const isPast = (e: EventRow) => (e.ends_on ?? e.starts_on) < today;
          const upcoming = events.filter((e) => !isPast(e)).sort((a, b) => a.starts_on.localeCompare(b.starts_on));
          const past = events.filter(isPast);
          const needle = text.trim().toLowerCase();
          const list = (tab === 'upcoming' ? upcoming : past).filter(
            (e) => !needle || `${e.title_en} ${e.title_ta ?? ''} ${e.venue_name ?? ''} ${venueLabel(venues.find((v) => v.id === e.venue_id), 'en')}`.toLowerCase().includes(needle),
          );
          return (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="w-full max-w-sm">
                  <SearchInput value={text} onChange={setText} placeholder={t('admin.searchEvents')} />
                </div>
                <Segmented
                  label={t('web.admin.tournaments')}
                  value={tab}
                  onChange={setTab}
                  options={[
                    { value: 'upcoming', label: `${t('web.admin.upcoming')} · ${upcoming.length}` },
                    { value: 'past', label: `${t('web.admin.past')} · ${past.length}` },
                  ]}
                />
              </div>
              <ErrorNote text={act.error} />
              {list.length === 0 ? (
                <Card className="p-8 text-center text-muted">{t('admin.eventsNone')}</Card>
              ) : (
                // Same as the app: photo cards; a card opens the event for editing, where Publish and Delete are.
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((e) => {
                    const venue = venues.find((v) => v.id === e.venue_id);
                    const area = areas.find((a) => a.id === e.location_id);
                    const name = lang === 'ta' && e.title_ta ? e.title_ta : e.title_en;
                    return (
                      <PhotoCard
                        key={e.id}
                        image={e.image_url || venueImage(e.venue_id ?? '', e.sport_code)}
                        title={name}
                        label={`${t('admin.eventEdit')}: ${name}`}
                        dim={e.status !== 'published'}
                        onClick={() => setEditing(e)}
                        badges={
                          <>
                            {e.status !== 'published' && <Pill tone="warning">{t('admin.eventHidden')}</Pill>}
                            {isPast(e) && <Pill tone="neutral">{t('admin.eventPast')}</Pill>}
                          </>
                        }
                      >
                        <span className="block text-[13px] text-muted">
                          {shortDate(parseDateKey(e.starts_on), t, lang)}
                          {e.start_hour !== null ? ` · ${formatHour(e.start_hour)}` : ''}
                          {e.sport_code ? ` · ${t(`sports.${e.sport_code}`)}` : ''}
                        </span>
                        <span className="block truncate text-[13px] text-muted">{[venue ? venueLabel(venue, lang) : e.venue_name, area && areaLabel(area, lang)].filter(Boolean).join(' · ')}</span>
                      </PhotoCard>
                    );
                  })}
                </div>
              )}
              {editing && <EventDrawer existing={editing === 'new' ? undefined : editing} venues={venues} areas={areas} onClose={() => setEditing(null)} />}
            </>
          );
        }}
      </LoadState>
    </>
  );
}

function EventDrawer({ existing, venues, areas, onClose }: { existing?: EventRow; venues: VenueRow[]; areas: LocationRow[]; onClose: () => void }) {
  const { t, lang } = useT();
  const today = todayKey();
  const [title, setTitle] = useState(existing?.title_en ?? '');
  const [titleTa, setTitleTa] = useState(existing?.title_ta ?? '');
  const [about, setAbout] = useState(existing?.description_en ?? '');
  const [aboutTa, setAboutTa] = useState(existing?.description_ta ?? '');
  const [area, setArea] = useState(existing?.location_id ?? areas.find((a) => a.id === LAUNCH_LOCATION_ID)?.id ?? areas[0]?.id ?? '');
  const [venueId, setVenueId] = useState(existing?.venue_id ?? '');
  // A venue that is not in the list, typed by the admin (database script 0015).
  const [venueText, setVenueText] = useState(existing?.venue_name ?? '');
  const [sport, setSport] = useState<SportCode | ''>(existing?.sport_code ?? '');
  const [date, setDate] = useState(existing?.starts_on ?? today);
  const [endDate, setEndDate] = useState(existing?.ends_on ?? '');
  const [hasHour, setHasHour] = useState(existing ? existing.start_hour !== null : true);
  const [hour, setHour] = useState(existing?.start_hour ?? 9);
  const [show, setShow] = useState(existing ? existing.status === 'published' : true);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const act = useAction();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = async () => {
    if (!existing) return;
    if (await act.run(() => backend.removeEvent(existing.id).then(() => true))) onClose();
  };

  const wards = new Set(areas.find((a) => a.id === area)?.wards.map((w) => w.id));
  const venuesHere = venues.filter((v) => wards.has(v.ward_id));
  const valid = title.trim().length > 2 && !!area && !!date && (!endDate || endDate >= date);

  const save = async () => {
    const r = await act.run(async () => {
      const image = photo ? await backend.uploadPhoto('events', photo.file) : (existing?.image_url ?? null);
      const fields = {
        location_id: area,
        venue_id: venueId || null,
        sport_code: sport || null,
        title_en: title.trim(),
        title_ta: titleTa.trim() || null,
        description_en: about.trim() || null,
        description_ta: aboutTa.trim() || null,
        starts_on: date,
        ends_on: endDate || null,
        start_hour: hasHour ? hour : null,
        image_url: image,
        status: show ? ('published' as const) : ('draft' as const),
        // Only sent when used, so saving also works on a database without script 0015 (same as the app).
        ...(!venueId && venueText.trim() ? { venue_name: venueText.trim() } : existing?.venue_name ? { venue_name: null } : {}),
      };
      if (existing) await backend.updateEvent(existing.id, fields);
      else await backend.addEvent(fields);
      return true;
    });
    if (r) onClose();
  };

  const areaName = areas.find((a) => a.id === area);
  return (
    <Drawer
      title={existing ? t('admin.eventEdit') : t('web.admin.addTournament')}
      sub={areaName ? t('web.admin.shownOnHome', { area: areaLabel(areaName, lang) }) : undefined}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            {t('web.common.cancel')}
          </Button>
          <Button className="flex-1" disabled={!valid || act.busy} onClick={() => void save()}>
            {show ? t('web.admin.publishTournament') : t('web.admin.saveHidden')}
          </Button>
        </>
      }
    >
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.eventPhoto')}</p>
        <div className="relative aspect-[3/1] overflow-hidden rounded-xl bg-bg2">
          {photo || existing?.image_url ? (
            <Photo src={photo?.url ?? existing!.image_url!} alt="" fill sizes="480px" className="object-cover" />
          ) : (
            <Icon name="image" size={28} className="absolute inset-0 m-auto text-muted2" />
          )}
          <button type="button" onClick={() => file.current?.click()} className="absolute bottom-2 right-2 rounded-full bg-white px-3 py-1.5 text-[13px] font-bold shadow">
            {photo || existing?.image_url ? t('admin.changePhoto') : t('admin.addPhoto')}
          </button>
        </div>
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPhoto({ file: f, url: URL.createObjectURL(f) });
            e.target.value = '';
          }}
        />
      </div>
      <Labeled label={t('admin.eventTitle')}>{(id) => <input id={id} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className={inputClass(false)} />}</Labeled>
      <Labeled label={t('admin.eventTitleTa')}>{(id) => <input id={id} lang="ta" value={titleTa} maxLength={80} onChange={(e) => setTitleTa(e.target.value)} className={inputClass(false)} />}</Labeled>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.eventSport')}</p>
        <Segmented
          label={t('admin.eventSport')}
          value={sport}
          onChange={setSport}
          options={[{ value: '' as const, label: t('admin.allSports') }, ...SPORT_CODES.map((s) => ({ value: s, label: t(`sports.${s}`) }))]}
        />
      </div>
      <Labeled label={t('admin.location')}>
        {(id) => (
          <select
            id={id}
            value={area}
            onChange={(e) => {
              setArea(e.target.value);
              setVenueId('');
            }}
            className={inputClass(false)}
          >
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {areaLabel(a, lang)}
              </option>
            ))}
          </select>
        )}
      </Labeled>
      <Labeled label={t('admin.eventVenue')}>
        {(id) => (
          <select
            id={id}
            value={venueId}
            onChange={(e) => {
              setVenueId(e.target.value);
              if (e.target.value) setVenueText('');
            }}
            className={inputClass(false)}
          >
            <option value="">{t('admin.eventNoVenue')}</option>
            {venuesHere.map((v) => (
              <option key={v.id} value={v.id}>
                {venueLabel(v, lang)}
              </option>
            ))}
          </select>
        )}
      </Labeled>
      <Labeled label={t('admin.eventVenueOther')}>
        {(id) => (
          <input
            id={id}
            value={venueText}
            maxLength={80}
            onChange={(e) => {
              setVenueText(e.target.value);
              if (e.target.value) setVenueId('');
            }}
            className={inputClass(false)}
          />
        )}
      </Labeled>
      <div className="flex gap-3">
        <Labeled label={t('admin.eventDate')}>
          {(id) => <input id={id} type="date" min={existing ? undefined : today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={inputClass(false)} />}
        </Labeled>
        <Labeled label={t('web.admin.endDate')}>
          {(id) => <input id={id} type="date" min={date} value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass(!!endDate && endDate < date)} />}
        </Labeled>
      </div>
      <div className="flex items-end gap-3">
        <label className="flex h-12 items-center gap-3 text-[14px] font-semibold">
          <Switch checked={hasHour} label={t('admin.eventHour')} onChange={() => setHasHour(!hasHour)} /> {t('admin.eventHour')}
        </label>
        {hasHour && <div className="w-40">{<HourSelect id="event-hour" value={hour} onChange={setHour} from={5} to={23} />}</div>}
      </div>
      <Labeled label={t('admin.eventAbout')}>
        {(id) => <textarea id={id} rows={3} value={about} maxLength={500} onChange={(e) => setAbout(e.target.value)} className={`${inputClass(false)} h-auto py-3`} />}
      </Labeled>
      <Labeled label={t('admin.eventAboutTa')}>
        {(id) => <textarea id={id} lang="ta" rows={3} value={aboutTa} maxLength={500} onChange={(e) => setAboutTa(e.target.value)} className={`${inputClass(false)} h-auto py-3`} />}
      </Labeled>
      <div className="flex items-center gap-3 rounded-xl border border-line p-3">
        <span className="flex-1">
          <span className="block text-[14px] font-bold">{t('web.admin.showOnHome')}</span>
          <span className="block text-[12px] text-muted">{areaName ? t('web.admin.playersInArea', { area: areaLabel(areaName, lang) }) : ''}</span>
        </span>
        <Switch checked={show} label={t('web.admin.showOnHome')} onChange={() => setShow(!show)} />
      </div>
      {existing && (
        <Button variant="outline" className="border-error text-error" onClick={() => setConfirmDelete(true)}>
          <Icon name="trash" size={16} /> {t('admin.deleteEvent')}
        </Button>
      )}
      <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
      {confirmDelete && (
        <Modal title={t('admin.removeEventTitle')} onClose={() => setConfirmDelete(false)}>
          <p className="text-[15px] text-muted">{t('admin.removeEventBody')}</p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="sm:flex-1" onClick={() => setConfirmDelete(false)}>
              {t('web.common.cancel')}
            </Button>
            <Button variant="danger" className="sm:flex-1" disabled={act.busy} onClick={() => void remove()}>
              {t('admin.delete')}
            </Button>
          </div>
        </Modal>
      )}
    </Drawer>
  );
}
