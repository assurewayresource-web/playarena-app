'use client';

import { useEffect, useState } from 'react';

import { useT } from '@/i18n';
import { blockOnDate, dayStatus } from '@/lib/admin/blocks';
import { backend } from '@/lib/backend';
import type { BlockInput, BlockReason, BlockRow, VenueRow } from '@/lib/backend/types';
import { formatRupees } from '@/lib/booking/pricing';
import { parseDateKey } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { formatHour } from '@/lib/format';
import type { SportCode } from '@/lib/profile';

import { Icon } from '../../Icon';
import { inputClass, Modal } from '../../Overlay';
import { Button, Chip, Switch } from '../../ui';
import { AdminTitle, ErrorNote, HourSelect, Labeled, LoadState, Panel, todayKey, useAction, useAdminData } from '../kit';
import { hourOf, unitName, venueLabel } from '../shared';
import { VenuePicker } from './Courts';

const REASONS: BlockReason[] = ['holiday', 'maintenance', 'rain', 'power', 'event', 'coaching'];
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Web page 35 — Holidays & blocks (app screens 47 + 48): month calendar, scheduled blocks, Block slots pop-up. */
export function BlocksPage() {
  const { t, lang } = useT();
  const venues = useAdminData(() => backend.adminVenues(), []);
  const [venueId, setVenueId] = useState<string | null>(null);
  const venue = venues.data?.find((v) => v.id === venueId) ?? venues.data?.[0];
  const blocks = useAdminData(() => (venue ? backend.blocks(venue.id) : Promise.resolve([] as BlockRow[])), [venue?.id]);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [adding, setAdding] = useState<string | null>(null);
  const [removing, setRemoving] = useState<BlockRow | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const today = todayKey();
  const first = (month.getDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((first + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - first + 1));
  const monthName = month.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { month: 'long', year: 'numeric' });

  const scope = (b: BlockRow) => (b.sport_code ? `${t(`sports.${b.sport_code}`)}${b.court_no ? ` · ${unitName(b.sport_code, b.court_no, t)}` : ''}` : t('admin.allCourts'));
  const when = (b: BlockRow) => {
    const day = (k: string) => shortDate(parseDateKey(k.slice(0, 10)), t, lang);
    const dates = b.recurrence === 'weekly' ? t('admin.everyDay', { day: t(`admin.dayFull_${b.weekday ?? 1}`) }) : b.date_to && b.date_to !== b.date_from ? `${day(b.date_from)} – ${day(b.date_to)}` : day(b.date_from);
    return `${dates} · ${b.start_hour === null ? t('admin.allDay') : `${formatHour(b.start_hour)} – ${formatHour(b.end_hour ?? 24)}`}`;
  };

  return (
    <>
      <AdminTitle
        title={t('admin.holidays')}
        actions={
          venue && (
            <>
              <VenuePicker venues={venues.data!} value={venue.id} onChange={setVenueId} />
              <Button size="sm" onClick={() => setAdding(selected && selected >= today ? selected : today)}>
                <Icon name="plus" size={16} /> {t('admin.addBlock')}
              </Button>
            </>
          )
        }
      />
      <LoadState loaded={venues}>
        {() =>
          !venue ? (
            <p className="text-muted">{t('web.admin.noVenues')}</p>
          ) : (
            <LoadState loaded={blocks}>
              {() => {
                const list = blocks.data!;
                const upcoming = list.filter((b) => b.recurrence === 'weekly' ? !b.date_to || b.date_to >= today : (b.date_to ?? b.date_from).slice(0, 10) >= today);
                const past = list.filter((b) => !upcoming.includes(b));
                const shown = selected ? list.filter((b) => blockOnDate(b, selected)) : upcoming;
                return (
                  <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
                    <Panel>
                      <div className="mb-3 flex items-center gap-2">
                        <button type="button" aria-label={t('web.admin.prevMonth')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-lg p-1.5 hover:bg-bg2">
                          <Icon name="left" size={18} />
                        </button>
                        <h2 className="flex-1 text-center text-lg font-extrabold">{monthName}</h2>
                        <button type="button" aria-label={t('web.admin.nextMonth')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-lg p-1.5 hover:bg-bg2">
                          <Icon name="right" size={18} />
                        </button>
                      </div>
                      <div className="grid grid-cols-7 gap-1 text-center">
                        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                          <span key={d} className="py-1 text-[12px] font-semibold text-muted2">
                            {t(`admin.day_${d}`)}
                          </span>
                        ))}
                        {cells.map((d) => {
                          const k = key(d);
                          const status = dayStatus(list, k);
                          const inMonth = d.getMonth() === month.getMonth();
                          return (
                            <button
                              key={k}
                              type="button"
                              aria-pressed={selected === k}
                              aria-label={`${shortDate(d, t, lang)}${status ? ` · ${t(status === 'closed' ? 'admin.venueClosed' : 'admin.partialBlock')}` : ''}`}
                              onClick={() => setSelected(selected === k ? null : k)}
                              className={`flex h-14 flex-col items-start rounded-lg p-1.5 text-left text-[13px] sm:h-16 ${status === 'closed' ? 'bg-error-bg text-error' : status === 'partial' ? 'bg-warning-bg text-warning' : inMonth ? 'bg-bg3' : 'text-muted2'} ${selected === k ? 'ring-2 ring-primary' : k === today ? 'ring-1 ring-primary200' : ''}`}
                            >
                              <span className={`font-bold ${!inMonth ? 'opacity-50' : ''}`}>{d.getDate()}</span>
                              {status && <span className="hidden text-[10px] font-semibold sm:block">{t(status === 'closed' ? 'web.admin.closedShort' : 'web.admin.partialShort')}</span>}
                            </button>
                          );
                        })}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-4 text-[13px] text-muted">
                        <span className="flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-error" /> {t('admin.venueClosed')}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-warning" /> {t('admin.partialBlock')}
                        </span>
                      </div>
                    </Panel>
                    <Panel
                      title={selected ? shortDate(parseDateKey(selected), t, lang) : t('web.admin.scheduledBlocks')}
                      actions={
                        selected && (
                          <button type="button" onClick={() => setSelected(null)} className="text-[13px] font-semibold text-primary">
                            {t('web.admin.showAll')}
                          </button>
                        )
                      }
                    >
                      {shown.length === 0 ? (
                        <p className="text-[14px] text-muted">{t('admin.noBlocks')}</p>
                      ) : (
                        <ul className="divide-y divide-line">
                          {shown.map((b) => (
                            <li key={b.id} className="flex items-start gap-3 py-3">
                              <span className={`mt-1 h-9 w-1 shrink-0 rounded-full ${b.recurrence === 'weekly' ? 'bg-primary' : b.sport_code ? 'bg-warning' : 'bg-error'}`} />
                              <span className="min-w-0 flex-1">
                                <span className="block text-[14px] font-bold">
                                  {t(`admin.reason_${b.reason}`)} · {scope(b)}
                                </span>
                                <span className="block text-[12px] text-muted">{when(b)}</span>
                                {b.note && <span className="block text-[12px] text-muted">“{b.note}”</span>}
                                {b.refunded_count > 0 && <span className="block text-[12px] font-semibold text-error">{t('admin.refundedCount', { count: b.refunded_count, amount: formatRupees(b.refunded_amount) })}</span>}
                              </span>
                              <button type="button" onClick={() => setRemoving(b)} aria-label={t('admin.removeBlockTitle')} className="rounded p-1 text-muted hover:bg-error-bg hover:text-error">
                                <Icon name="trash" size={16} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {!selected && past.length > 0 && <p className="mt-2 text-[12px] text-muted2">{t('web.admin.pastBlocks', { count: past.length })}</p>}
                      {selected && selected >= today && (
                        <Button size="sm" variant="soft" className="mt-3" onClick={() => setAdding(selected)}>
                          <Icon name="plus" size={15} /> {t('admin.addBlock')}
                        </Button>
                      )}
                    </Panel>
                  </div>
                );
              }}
            </LoadState>
          )
        }
      </LoadState>
      {adding && venue && <BlockModal venue={venue} day={adding} onClose={() => setAdding(null)} />}
      {removing && <RemoveBlock b={removing} onClose={() => setRemoving(null)} />}
    </>
  );
}

function RemoveBlock({ b, onClose }: { b: BlockRow; onClose: () => void }) {
  const { t } = useT();
  const act = useAction();
  return (
    <Modal title={t('admin.removeBlockTitle')} onClose={onClose}>
      <p className="text-[15px] text-muted">{t('admin.removeBlockBody')}</p>
      <ErrorNote text={act.error} />
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Button variant="outline" className="sm:flex-1" onClick={onClose}>
          {t('web.common.cancel')}
        </Button>
        <Button variant="danger" className="sm:flex-1" disabled={act.busy} onClick={async () => (await act.run(() => backend.removeBlock(b.id).then(() => true))) && onClose()}>
          {t('admin.removeRule')}
        </Button>
      </div>
    </Modal>
  );
}

/** Block slots (app screen 48): shows the bookings it would cancel; those need the admin PIN and get 100% refunds. */
function BlockModal({ venue, day, onClose }: { venue: VenueRow; day: string; onClose: () => void }) {
  const { t, lang } = useT();
  const today = todayKey();
  const [target, setTarget] = useState<{ sport: SportCode; court: number | null } | null>(null);
  const [from, setFrom] = useState(day);
  const [to, setTo] = useState(day);
  const [wholeDay, setWholeDay] = useState(true);
  const [startHour, setStartHour] = useState(Math.max(hourOf(venue.opens_at), 9));
  const [endHour, setEndHour] = useState(Math.min(hourOf(venue.closes_at), Math.max(hourOf(venue.opens_at), 9) + 2));
  const [reason, setReason] = useState<BlockReason>('maintenance');
  const [note, setNote] = useState('');
  const [result, setResult] = useState<{ bookings: number; amount: number } | null>(null);
  const [preview, setPreview] = useState<{ bookings: number; amount: number } | null>(null);
  const act = useAction();

  const input: BlockInput = {
    venue_id: venue.id,
    sport_code: target?.sport ?? null,
    court_no: target?.court ?? null,
    date_from: from,
    date_to: to,
    start_hour: wholeDay ? null : startHour,
    end_hour: wholeDay ? null : endHour,
    // No weekly repeat any more (same as the app); older weekly blocks still show and still apply.
    recurrence: 'none',
    weekday: null,
    reason,
    note: note.trim() || null,
  };
  const inputKey = JSON.stringify({ ...input, note: null });
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(null);
    backend.blockPreview(JSON.parse(inputKey) as BlockInput).then(
      (p) => alive && setPreview(p),
      () => alive && setPreview({ bookings: 0, amount: 0 }),
    );
    return () => {
      alive = false;
    };
  }, [inputKey]);

  const n = preview?.bookings ?? 0;
  const validTimes = wholeDay || endHour > startHour;
  const ready = preview !== null && validTimes && to >= from;

  const confirm = async () => {
    // No admin PIN any more (database script 0016): the preview above already says how many bookings are cancelled.
    const r = await act.run(() => backend.blockSlots(input));
    if (r) setResult({ bookings: r.bookings ?? 0, amount: r.amount ?? 0 });
  };

  if (result)
    return (
      <Modal title={t('admin.blocked')} onClose={onClose}>
        <p className="text-[15px]">{result.bookings ? t('admin.blockedRefunded', { count: result.bookings, amount: formatRupees(result.amount) }) : t('admin.blockedNone')}</p>
        {result.bookings > 0 && <p className="mt-2 text-[13px] text-muted">{t('web.admin.notifiedNote')}</p>}
        <Button className="mt-5 w-full" onClick={onClose}>
          {t('web.common.close')}
        </Button>
      </Modal>
    );

  return (
    <Modal title={t('admin.blockSlots')} onClose={onClose} wide>
      <p className="-mt-2 mb-4 text-[13px] text-muted">{venueLabel(venue, lang)}</p>
      <div className="flex flex-col gap-4">
        <Labeled label={t('admin.court')}>
          {(id) => (
            <select
              id={id}
              value={target ? `${target.sport}|${target.court ?? ''}` : ''}
              onChange={(e) => {
                const [s, c] = e.target.value.split('|');
                setTarget(s ? { sport: s as SportCode, court: c ? Number(c) : null } : null);
              }}
              className={inputClass(false)}
            >
              <option value="">{t('admin.allCourts')}</option>
              {venue.venue_sports.map((s) => (
                <optgroup key={s.id} label={t(`sports.${s.sport_code}`)}>
                  <option value={`${s.sport_code}|`}>
                    {t(`sports.${s.sport_code}`)} · {t('web.admin.everyUnit')}
                  </option>
                  {[...s.courts]
                    .sort((a, b) => a.number - b.number)
                    .map((c) => (
                      <option key={c.id} value={`${s.sport_code}|${c.number}`}>
                        {t(`sports.${s.sport_code}`)} · {c.name || unitName(s.sport_code, c.number, t)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          )}
        </Labeled>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Labeled label={t('admin.date')}>
            {(id) => (
              <input
                id={id}
                type="date"
                min={today}
                value={from}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setFrom(e.target.value);
                  if (to < e.target.value) setTo(e.target.value);
                }}
                className={inputClass(false)}
              />
            )}
          </Labeled>
          <Labeled label={t('admin.lastDay')}>{(id) => <input id={id} type="date" min={from} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className={inputClass(to < from)} />}</Labeled>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-3 text-[14px] font-semibold">
            <Switch checked={wholeDay} label={t('admin.wholeDay')} onChange={() => setWholeDay(!wholeDay)} /> {t('admin.wholeDay')}
          </label>
        </div>
        {!wholeDay && (
          <div className="flex gap-3">
            <Labeled label={t('admin.from')}>{(id) => <HourSelect id={id} value={startHour} onChange={setStartHour} from={hourOf(venue.opens_at)} to={hourOf(venue.closes_at) - 1} />}</Labeled>
            <Labeled label={t('admin.to')}>{(id) => <HourSelect id={id} value={endHour} onChange={setEndHour} from={hourOf(venue.opens_at) + 1} to={hourOf(venue.closes_at)} />}</Labeled>
          </div>
        )}
        {!validTimes && <p className="-mt-2 text-[13px] text-error">{t('web.admin.toAfterFrom')}</p>}
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.reason')}</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <Chip key={r} selected={reason === r} onClick={() => setReason(r)}>
                {t(`admin.reason_${r}`)}
              </Chip>
            ))}
          </div>
        </div>
        <Labeled label={t('admin.note')}>{(id) => <input id={id} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} className={inputClass(false)} />}</Labeled>
        <div aria-live="polite" className={`flex gap-3 rounded-xl p-3.5 ${n > 0 ? 'bg-error-bg text-error' : 'bg-bg3 text-ink2'}`}>
          <Icon name={n > 0 ? 'alert' : 'check'} size={20} className="shrink-0" />
          <div className="text-[14px]">
            <p className="font-bold">{preview === null ? t('web.admin.checking') : n > 0 ? `${t('admin.bookingsAffected', { count: n })} · ${formatRupees(preview.amount)}` : t('admin.noneAffected')}</p>
            {n > 0 && <p className="mt-0.5 text-[13px]">{t('web.admin.refundNote')}</p>}
          </div>
        </div>
        <ErrorNote text={act.error} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="sm:flex-1" onClick={onClose}>
            {t('web.common.cancel')}
          </Button>
          <Button variant={n > 0 ? 'danger' : 'primary'} className="sm:flex-1" disabled={!ready || act.busy} onClick={() => void confirm()}>
            {n > 0 ? t('admin.blockRefund', { count: n }) : t('admin.blockSlots')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
