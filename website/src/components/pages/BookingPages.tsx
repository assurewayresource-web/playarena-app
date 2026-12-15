'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { arriveBy, bookingTitle, bookingWhen, calendarFile, download, dueLabel, longDate, venueName } from '@/lib/bookingText';
import { REFUND_DAYS, cancelTerms, type PayMethod } from '@/lib/booking/cancellation';
import { formatRupees } from '@/lib/booking/pricing';
import { parseDateKey } from '@/lib/booking/useHold';
import { INDIAN_MOBILE, normalizeMobileInput, slotRange } from '@/lib/format';
import { useMyBooking } from '@/lib/useMyBooking';
import { useNow } from '@/lib/useNow';
import { directionsUrl, getVenue } from '@/lib/venues/catalog';
import { RULES } from '@/lib/venues/rules';
import { cancelMyBooking } from '@/lib/live';
import { bookingPhase, bookingStart, refundStage, useBookings, type Booking } from '@/stores/bookings';

import { SportBadge } from '../Checkout';
import { Icon } from '../Icon';
import { CancellationTable, Empty, Field, inputClass, Modal, ResultCard } from '../Overlay';
import { bookHref } from '../VenueCard';
import { Button, ButtonLink, Card, FieldError, Pill } from '../ui';
import { RateDialog, Stars } from './Rating';
import { Photo } from '../Photo';

export const CANCEL_REASONS = ['changeOfPlans', 'health', 'weather', 'otherVenue', 'mistake', 'other'] as const;

function NotFound() {
  const { t } = useT();
  return (
    <Empty title={t('web.bookings.notFoundTitle')} body={t('web.bookings.notFoundBody')} icon="ticket">
      <ButtonLink href="/bookings">{t('web.nav.bookings')}</ButtonLink>
    </Empty>
  );
}

const methodName = (m: PayMethod, t: (k: string) => string) => t(`web.pay.methodShort.${m}`);

/** Status pill: Confirmed / Completed / Cancelled. */
export function StatusPill({ booking, now }: { booking: Booking; now: Date }) {
  const { t } = useT();
  const phase = bookingPhase(booking, now);
  const tone = phase === 'upcoming' ? 'success' : phase === 'cancelled' ? 'error' : 'neutral';
  return <Pill tone={tone}>{t(`web.bookings.status.${phase}`)}</Pill>;
}

export function venuePhoto(b: Booking): string {
  const v = getVenue(b.venueId);
  return v?.photos[b.sport] ?? v?.cover ?? '/images/welcome-hero.jpg';
}

/** Web page 15 — Booking confirmed (app screen 24). */
export function BookingConfirmed() {
  const { t, lang } = useT();
  const { ready } = useAccess('main');
  const b = useMyBooking();
  if (!ready) return null;
  if (!b) return <NotFound />;
  const venue = venueName(b.venueId, lang);
  const title = bookingTitle(b, t);
  return (
    <ResultCard tone="success" title={t('web.confirmed.title')}>
      <p className="text-muted">{t('web.confirmed.body')}</p>
      <div className="w-full rounded-2xl bg-bg3 p-5 text-left">
        <div className="flex items-center gap-3">
          <SportBadge />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold">{title}</p>
            <p className="text-muted">{bookingWhen(b, t, lang)}</p>
          </div>
          <Pill tone="success">{t('web.confirmed.paid', { amount: formatRupees(b.paid) })}</Pill>
        </div>
        <div className="my-4 h-px bg-line" />
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            [t('web.details.bookingId'), b.id],
            [t('web.details.venue'), venue],
            [t('book.players'), String(b.players)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <ButtonLink href={`/booking/${b.id}/ticket`} className="sm:flex-1">
          <Icon name="download" size={18} /> {t('web.details.ticket')}
        </ButtonLink>
        <Button variant="outline" className="sm:flex-1" onClick={() => download(`${b.id}.ics`, calendarFile(b, `${title} · PlayArena`, venue))}>
          <Icon name="calendar" size={18} /> {t('web.confirmed.calendar')}
        </Button>
      </div>
      <Link href={`/booking/${b.id}`} className="font-bold text-primary hover:underline">
        {t('web.confirmed.view')}
      </Link>
    </ResultCard>
  );
}

function timeLeft(start: Date, now: Date, t: (k: string, v?: Record<string, string | number>) => string): string {
  const mins = Math.max(0, Math.floor((start.getTime() - now.getTime()) / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return t('web.cancel.startsInDays', { d, h });
  if (h > 0) return t('web.cancel.startsInHours', { h, m });
  return t('web.cancel.startsInMinutes', { m });
}

/** Web pages 19 + 20 — Booking details with the Cancel booking and Transfer pop-ups (app screens 28 + 29). */
export function BookingDetails() {
  const { t, lang } = useT();
  const { ready } = useAccess('main');
  const b = useMyBooking();
  const now = useNow(30_000);
  const [dialog, setDialog] = useState<'cancel' | 'transfer' | 'rate' | null>(null);
  if (!ready) return null;
  if (!b) return <NotFound />;

  const v = getVenue(b.venueId);
  const name = venueName(b.venueId, lang);
  const phase = bookingPhase(b, now);
  const start = bookingStart(b);
  const terms = cancelTerms(b.paid, start, now);
  const rules = RULES;
  const directions = v ? directionsUrl(v) : null;
  const facts: [string, string][] = [
    [t('web.details.date'), longDate(parseDateKey(b.date), t, lang)],
    [t('web.details.time'), slotRange(b.startHour, b.hours)],
    [t(`book.unitTitle_${b.sport}`), t(`venueDetail.unit_${b.sport}`, { n: b.court + 1 })],
    [t('web.details.bookingId'), b.id],
    [t('book.players'), String(b.players)],
    [t('web.details.paid'), `${formatRupees(b.paid)} · ${methodName(b.method, t)}`],
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-5 md:px-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
        <Link href="/bookings" className="hover:text-ink">
          {t('web.nav.bookings')}
        </Link>
        <Icon name="right" size={14} />
        <span className="text-ink">{b.id}</span>
      </nav>

      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="min-w-0 overflow-hidden">
          <div className="relative h-44">
            <Photo src={venuePhoto(b)} alt="" fill sizes="(min-width: 1024px) 800px, 100vw" className="object-cover" />
          </div>
          <div className="flex flex-col gap-5 p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <StatusPill booking={b} now={now} />
                <h1 className="mt-2 text-[26px] font-extrabold">{bookingTitle(b, t)}</h1>
                <p className="text-muted">
                  {bookingWhen(b, t, lang)} · {name}
                </p>
              </div>
              {phase === 'upcoming' && <Pill tone="primary">{dueLabel(b.date, now, t)}</Pill>}
            </div>
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {facts.map(([k, val]) => (
                <div key={k} className="rounded-xl bg-bg3 px-3.5 py-3">
                  <dt className="text-[13px] text-muted">{k}</dt>
                  <dd className="font-bold">{val}</dd>
                </div>
              ))}
            </dl>
            {b.equipment.length > 0 && (
              <p className="text-[14px] text-muted">
                {t('book.equipment')}:{' '}
                {b.equipment
                  .map((e) => {
                    const item = v?.sports.find((s) => s.code === b.sport)?.equipment.find((x) => x.id === e.id);
                    return `${e.qty} × ${item ? (lang === 'ta' ? item.nameTa : item.nameEn) : e.id}`;
                  })
                  .join(', ')}
              </p>
            )}
            {(b.player || b.guardian) && (
              <p className="text-[14px] text-muted">
                {b.player && t('web.details.playerOnTicket', { name: b.player.name })}
                {b.player && b.guardian && ' · '}
                {b.guardian && t('web.details.guardianOnTicket', { name: b.guardian.name })}
              </p>
            )}
            {phase === 'upcoming' && (
              <div className="flex items-center gap-3 rounded-xl bg-primary50 p-3.5 text-primary900">
                <Icon name="clock" size={22} className="text-primary" />
                <div>
                  <p className="font-bold">{t('web.details.arriveBy', { time: arriveBy(b.startHour) })}</p>
                  <p className="text-[13px]">{t('web.details.showTicket')}</p>
                </div>
              </div>
            )}
            {phase === 'cancelled' && b.refund && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-bg3 p-3.5">
                <Icon name="rupee" size={22} className="text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{t('web.details.refundLine', { amount: formatRupees(b.refund.amount) })}</p>
                  <p className="text-[13px] text-muted">{t(`web.refund.stage.${refundStage(b.refund, now)}`)}</p>
                </div>
                <ButtonLink href={`/booking/${b.id}/refund`} size="sm" variant="soft">
                  {t('web.cancelled.track')}
                </ButtonLink>
              </div>
            )}
            {phase === 'completed' && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-bg3 p-3.5">
                {b.rating ? (
                  <>
                    <Stars value={b.rating.stars} size={20} />
                    <span className="text-[14px] text-muted">{t('web.rate.thanks')}</span>
                  </>
                ) : (
                  <>
                    <span className="flex-1 font-semibold">{t('web.rate.ask')}</span>
                    <Button size="sm" variant="soft" onClick={() => setDialog('rate')}>
                      {t('web.rate.rate')}
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </Card>

        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-[88px]">
          {b.status === 'confirmed' && (
            <ButtonLink href={`/booking/${b.id}/ticket`}>
              <Icon name="download" size={18} /> {t('web.details.ticket')}
            </ButtonLink>
          )}
          <ButtonLink href={`/booking/${b.id}/invoice`} variant="outline">
            <Icon name="file" size={18} /> {t('web.details.invoice')}
          </ButtonLink>
          {phase === 'cancelled' && (
            <ButtonLink href={bookHref(b.venueId, b.sport)} variant="soft">
              {t('web.cancelled.another')}
            </ButtonLink>
          )}
          <Card className="overflow-hidden">
            <div className="flex h-28 items-center justify-center bg-gradient-to-br from-primary50 to-bg3 text-primary">
              <Icon name="pin" size={30} strokeWidth={2} />
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold">{name}</p>
                <p className="truncate text-[12px] text-muted">{v ? (lang === 'ta' ? v.addressTa : v.addressEn) : ''}</p>
              </div>
              {directions && (
                <a href={directions} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-primary hover:underline">
                  <Icon name="nav" size={14} /> {t('venueDetail.directions')}
                </a>
              )}
            </div>
          </Card>
          {phase === 'upcoming' && (
            <>
              <div className="flex gap-3">
                {rules.allowTransfer && (
                  <Button variant="outline" className="flex-1" onClick={() => setDialog('transfer')}>
                    <Icon name="swap" size={18} /> {t('web.transfer.button')}
                  </Button>
                )}
                <Button variant="outline" className="flex-1 !text-error" disabled={!terms.allowed} onClick={() => setDialog('cancel')}>
                  {t('web.cancel.button')}
                </Button>
              </div>
              {!terms.allowed && <p className="text-[13px] text-error">{t('web.cancel.tooLate')}</p>}
              {rules.allowTransfer && <p className="text-[12px] text-muted">{t('web.transfer.note')}</p>}
            </>
          )}
        </aside>
      </div>

      {dialog === 'cancel' && <CancelDialog booking={b} onClose={() => setDialog(null)} />}
      {dialog === 'transfer' && <TransferDialog booking={b} onClose={() => setDialog(null)} />}
      {dialog === 'rate' && <RateDialog booking={b} onClose={() => setDialog(null)} />}
    </div>
  );
}

/** Web page 20 — Cancel booking (app screen 29). */
function CancelDialog({ booking: b, onClose }: { booking: Booking; onClose: () => void }) {
  const { t, lang } = useT();
  const router = useRouter();
  const now = useNow(30_000);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reason, setReason] = useState<(typeof CANCEL_REASONS)[number]>('changeOfPlans');
  const start = bookingStart(b);
  const terms = cancelTerms(b.paid, start, now);
  const days = REFUND_DAYS[b.method];

  const confirm = async () => {
    // Re-check at the moment of confirming: the tier may have changed while the dialog was open.
    const fresh = cancelTerms(b.paid, start, new Date());
    if (!fresh.allowed || busy) return;
    setBusy(true);
    setFailed(false);
    // The database's `cancel_booking` computes the charge from the admin's rules. TODO(payments): Razorpay Refund API (§5.3).
    const done = await cancelMyBooking(b, reason, fresh);
    setBusy(false);
    if (!done) return setFailed(true);
    router.replace(`/booking/${b.id}/cancelled`);
  };

  return (
    <Modal title={t('web.cancel.title')} onClose={onClose} wide>
      <div className="flex items-center gap-3 rounded-xl bg-bg3 p-3.5">
        <SportBadge size={44} />
        <div className="min-w-0">
          <p className="font-bold">{bookingTitle(b, t)}</p>
          <p className="text-[13px] text-muted">
            {bookingWhen(b, t, lang)} · {b.id}
          </p>
        </div>
      </div>
      <p className="mt-3 flex items-center gap-2 font-semibold text-primary">
        <Icon name="clock" size={18} /> {timeLeft(start, now, t)}
      </p>
      <div className="mt-3">
        <CancellationTable highlight={terms.tier} />
      </div>
      {terms.allowed ? (
        <>
          <div className="mt-4 flex flex-col gap-2 text-[14px]">
            <div className="flex justify-between text-muted">
              <span>{t('web.cancel.amountPaid')}</span>
              <span>{formatRupees(b.paid)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>{t('web.cancel.charge', { pct: terms.chargePercent })}</span>
              <span>−{formatRupees(terms.charge)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-lg font-extrabold">
              <span>{t('web.cancel.refund')}</span>
              <span className="text-success">{formatRupees(terms.refund)}</span>
            </div>
            <p className="text-[13px] text-muted">{t(`web.cancel.refundTo.${b.method}`, { min: days.min, max: days.max })}</p>
          </div>
          <Field label={t('web.cancel.reason')}>
            {(id) => (
              <select id={id} value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className={`${inputClass(false)} mt-0`}>
                {CANCEL_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {t(`web.cancel.reasons.${r}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </>
      ) : (
        <p role="alert" className="mt-4 rounded-xl bg-error-bg p-3.5 text-[14px] font-semibold text-error">
          {t('web.cancel.tooLate')}
        </p>
      )}
      {failed && (
        <p role="alert" className="mt-4 rounded-xl bg-error-bg p-3.5 text-[14px] font-semibold text-error">
          {t('web.cancel.failed')}
        </p>
      )}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Button variant="outline" className="sm:flex-1" onClick={onClose}>
          {t('web.cancel.keep')}
        </Button>
        <Button variant="danger" className="sm:flex-1" onClick={() => void confirm()} disabled={!terms.allowed || busy}>
          {t('web.cancel.confirm')}
        </Button>
      </div>
    </Modal>
  );
}

/** §6 Booking transfer (MVP): change the player name and mobile printed on the ticket. */
function TransferDialog({ booking: b, onClose }: { booking: Booking; onClose: () => void }) {
  const { t } = useT();
  const transfer = useBookings((s) => s.transfer);
  const [name, setName] = useState(b.player?.name ?? '');
  const [mobile, setMobile] = useState(b.player?.mobile ?? '');
  const [error, setError] = useState(false);
  const save = () => {
    if (name.trim().length < 2 || !INDIAN_MOBILE.test(mobile)) return setError(true);
    transfer(b.id, { name: name.trim(), mobile });
    onClose();
  };
  return (
    <Modal title={t('web.transfer.title')} onClose={onClose}>
      <p className="text-[14px] text-muted">{t('web.transfer.body')}</p>
      <div className="mt-4 flex flex-col gap-3">
        <Field label={t('web.transfer.name')}>
          {(id) => <input id={id} value={name} onChange={(e) => (setName(e.target.value), setError(false))} className={inputClass(error && name.trim().length < 2)} />}
        </Field>
        <Field label={t('web.transfer.mobile')}>
          {(id) => (
            <input
              id={id}
              inputMode="numeric"
              placeholder="98765 43210"
              value={mobile}
              onChange={(e) => (setMobile(normalizeMobileInput(e.target.value)), setError(false))}
              className={inputClass(error && !INDIAN_MOBILE.test(mobile))}
            />
          )}
        </Field>
        <FieldError>{error ? t('web.transfer.error') : undefined}</FieldError>
      </div>
      <div className="mt-5 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onClose}>
          {t('web.common.cancel')}
        </Button>
        <Button className="flex-1" onClick={save}>
          {t('web.transfer.save')}
        </Button>
      </div>
    </Modal>
  );
}

/** Web page 21 — Cancellation successful (app screen 30). */
export function BookingCancelled() {
  const { t, lang } = useT();
  const { ready } = useAccess('main');
  const b = useMyBooking();
  if (!ready) return null;
  if (!b || !b.refund) return <NotFound />;
  const r = b.refund;
  const rows: [string, string][] = [
    [t('web.details.bookingId'), b.id],
    [t('web.cancelled.refundId'), r.id],
    [t('web.cancel.amountPaid'), formatRupees(b.paid)],
    [t('web.cancelled.charge'), formatRupees(r.charge)],
    [t('web.cancel.refund'), t('web.cancelled.refundTo', { amount: formatRupees(r.amount), method: methodName(b.method, t) })],
    [t('web.cancelled.expected'), longDate(parseDateKey(r.expectedBy), t, lang)],
  ];
  return (
    <ResultCard tone="success" title={b.cancelledBy === 'venue' ? t('web.cancelled.byVenueTitle') : t('web.cancelled.title')}>
      <p className="text-muted">{b.cancelledBy === 'venue' ? t('web.cancelled.byVenueBody', { amount: formatRupees(r.amount) }) : t('web.cancelled.body', { amount: formatRupees(r.amount) })}</p>
      <dl className="flex w-full flex-col gap-2.5 rounded-2xl bg-bg3 p-5 text-left text-[14px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="flex items-center gap-2 text-[13px] text-muted">
        <Icon name="check" size={16} strokeWidth={2.4} className="text-success" /> {t('web.cancelled.released')}
      </p>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <ButtonLink href={`/booking/${b.id}/refund`} className="sm:flex-1">
          {t('web.cancelled.track')}
        </ButtonLink>
        <ButtonLink href={bookHref(b.venueId, b.sport)} variant="outline" className="sm:flex-1">
          {t('web.cancelled.another')}
        </ButtonLink>
      </div>
    </ResultCard>
  );
}

/** Web page 22 — Refund status (app screen 31). */
export function RefundStatus() {
  const { t, lang } = useT();
  const { ready } = useAccess('main');
  const b = useMyBooking();
  const now = useNow(60_000);
  if (!ready) return null;
  if (!b || !b.refund) return <NotFound />;
  const r = b.refund;
  const stage = refundStage(r, now);
  const at = (ms: number) => {
    const d = new Date(ms);
    return `${longDate(d, t, lang)} · ${d.toLocaleTimeString(lang === 'ta' ? 'ta-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' })}`;
  };
  const days = REFUND_DAYS[b.method];
  const steps: { title: string; sub: string; state: 'done' | 'now' | 'todo' }[] = [
    { title: t('web.refund.steps.cancelled'), sub: at(b.cancelledAt ?? r.initiatedAt), state: 'done' },
    { title: t('web.refund.steps.initiated'), sub: `${at(r.initiatedAt)} · ${r.id}`, state: 'done' },
    { title: t('web.refund.steps.processing'), sub: t(`web.refund.timing.${b.method === 'upi' ? 'upi' : 'bank'}`, { min: days.min, max: days.max }), state: stage === 'refunded' ? 'done' : 'now' },
    {
      title: t('web.refund.steps.refunded'),
      sub: stage === 'refunded' ? longDate(parseDateKey(r.expectedBy), t, lang) : t('web.refund.expectedBy', { date: longDate(parseDateKey(r.expectedBy), t, lang) }),
      state: stage === 'refunded' ? 'done' : 'todo',
    },
  ];
  const details: [string, string][] = [
    [t('web.pay.booking'), bookingTitle(b, t)],
    [t('web.refund.wasOn'), bookingWhen(b, t, lang)],
    [t('web.details.bookingId'), b.id],
    [t('web.cancelled.refundId'), r.id],
    [t('web.refund.to'), `${methodName(b.method, t)} · ${b.methodLabel}`],
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-5 md:px-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        <Link href="/bookings?tab=cancelled" className="hover:text-ink">
          {t('web.nav.bookings')}
        </Link>
        <Icon name="right" size={14} />
        <Link href={`/booking/${b.id}`} className="hover:text-ink">
          {b.id}
        </Link>
        <Icon name="right" size={14} />
        <span className="text-ink">{t('web.refund.crumb')}</span>
      </nav>
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Card className="min-w-0 p-6 md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-muted">{t('web.refund.amount')}</h1>
              <p className="text-[40px] font-extrabold leading-tight">{formatRupees(r.amount)}</p>
            </div>
            <Pill tone={stage === 'refunded' ? 'success' : 'primary'}>{t(`web.refund.pill.${stage}`)}</Pill>
          </div>
          <ol className="mt-6">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex size-[30px] items-center justify-center rounded-full text-white ${s.state === 'done' ? 'bg-success' : s.state === 'now' ? 'bg-primary' : 'bg-line2'}`}
                    aria-hidden
                  >
                    {s.state === 'done' ? <Icon name="check" size={16} strokeWidth={3} /> : s.state === 'now' ? <span className="size-2.5 rounded-full bg-white" /> : null}
                  </span>
                  {i < steps.length - 1 && <span className={`h-11 w-0.5 ${s.state === 'done' ? 'bg-success' : 'bg-line'}`} />}
                </div>
                <div className="pb-4" aria-current={s.state === 'now' ? 'step' : undefined}>
                  <p className={`font-bold ${s.state === 'todo' ? 'text-muted' : ''}`}>{s.title}</p>
                  <p className="text-[13px] text-muted">{s.sub}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="flex min-w-0 flex-col gap-2.5 p-5">
          <h2 className="text-lg font-bold">{t('web.refund.details')}</h2>
          <dl className="flex flex-col gap-2.5 text-[14px]">
            {details.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-bold break-all">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="my-1 h-px bg-line" />
          <p className="text-[13px] text-muted">
            {t('web.refund.late')}{' '}
            <Link href="/account/help" className="font-bold text-primary hover:underline">
              {t('web.refund.contact')}
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
