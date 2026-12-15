'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { GST_PERCENT, formatRupees, quoteHours } from '@/lib/booking/pricing';
import { parseDateKey, useHoldSeconds } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { INDIAN_MOBILE, ageOn, formatCountdown, normalizeMobileInput, slotRange } from '@/lib/format';
import type { Profile } from '@/lib/profile';
import { useNow } from '@/lib/useNow';
import {
  dateKey,
  dayFrom,
  dayPart,
  slotState,
  type DayPart,
  type SlotState,
} from '@/lib/venues/availability';
import { courtPrices, getVenue, venueHours, type Venue, type VenueSport } from '@/lib/venues/catalog';
import { RULES } from '@/lib/venues/rules';
import { useBooking } from '@/stores/booking';
import { bookedHoursOn, isTakenByBooking, useBookings } from '@/stores/bookings';

import { DateChips } from '../DateStrip';
import { Dialog } from '../Dialog';
import { Icon } from '../Icon';
import { venueHref } from '../VenueCard';
import { Button, Card, FieldError, Segmented, Switch } from '../ui';
import { NotFoundBlock } from './NotFoundBlock';

const PARTS: DayPart[] = ['morning', 'afternoon', 'evening'];
const DAY_MS = 86_400_000;

type Selection = { start: number; hours: number };
type Notice = { title: string; body: string };

const clampInt = (raw: string | null, min: number, max: number) => {
  const n = Number(raw ?? undefined);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : null;
};

/** "2026-12-16" → days from today (0–13), or null. */
function offsetOf(key: string | null, today: Date): number | null {
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const n = Math.round((parseDateKey(key).getTime() - dayFrom(today, 0).getTime()) / DAY_MS);
  return n >= 0 && n < RULES.advanceDays ? n : null;
}

/** Web page 10 — Book a slot: choose date, court and hours (app screen 19) and review the price (screen 20) side by side. */
export function BookSlot() {
  const { t } = useT();
  const { venueId } = useParams<{ venueId: string }>();
  const params = useSearchParams();
  const { user, profile, ready } = useAccess('main');
  if (!ready || !user) return null;

  const venue = getVenue(venueId);
  const sport = venue?.sports.find((s) => s.code === params.get('sport')) ?? venue?.sports[0];
  if (!venue || !sport) return <NotFoundBlock body={t('web.venue.notFound')} />;
  return (
    <SlotBooking
      key={`${venue.id}-${sport.code}`}
      venue={venue}
      sport={sport}
      uid={user.uid}
      profile={profile}
      initialDate={params.get('date')}
      initialHour={params.get('hour')}
    />
  );
}

function SlotBooking({
  venue,
  sport,
  uid,
  profile,
  initialDate,
  initialHour,
}: {
  venue: Venue;
  sport: VenueSport;
  uid: string;
  profile: Profile | undefined;
  initialDate: string | null;
  initialHour: string | null;
}) {
  const { t, lang } = useT();
  const router = useRouter();
  // Re-check "past" slots every 30 s so an hour that starts while the page is open stops being bookable.
  const now = useNow(30_000);
  const hold = useBooking((s) => s.hold);
  const placeHold = useBooking((s) => s.placeHold);
  const release = useBooking((s) => s.release);
  const holdSeconds = useHoldSeconds();
  const bookings = useBookings((s) => s.bookings);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [guardianError, setGuardianError] = useState(false);
  // Set when the player moves on to Payment: the hold must survive this page unmounting.
  const proceeding = useRef(false);

  const age = profile?.dob ? ageOn(profile.dob) : null;
  const tooYoung = age !== null && age < sport.minAge;
  // §6 "Guardian ID for boxing": under-18 boxers give a guardian's name and mobile, while the admin keeps the rule on (web page 34).
  const needsGuardian = RULES.boxingGuardian && sport.code === 'boxing' && age !== null && age < 18;

  // Our own confirmed bookings take a court too, on top of the catalog's mock availability.
  const stateOf = (c: number, d: Date, h: number, at: Date): SlotState =>
    isTakenByBooking(bookings, venue.id, sport.code, c, dateKey(d), h) ? 'booked' : slotState(venue, sport.code, c, d, h, at);

  // Where the page opens: back from Payment → the held slots; a slot chip on Home/Search/Venue → ?date=&hour=.
  const [start] = useState(() => {
    const today = new Date();
    const h = useBooking.getState().hold;
    if (h && h.venueId === venue.id && h.sport === sport.code && h.expiresAt > Date.now()) {
      return { day: offsetOf(h.date, today) ?? 0, court: h.court, hour: null };
    }
    const day = offsetOf(initialDate, today) ?? 0;
    const hour = clampInt(initialHour, venue.opens, venue.closes - 1);
    const date = dayFrom(today, day);
    const freeCourt =
      hour === null ? undefined : Array.from({ length: sport.units }, (_, c) => c).find((c) => stateOf(c, date, hour, today) === 'free');
    const roomLeft = bookedHoursOn(useBookings.getState().bookings, uid, dateKey(date)) < RULES.maxHoursPerDay;
    return { day, court: freeCourt ?? 0, hour: freeCourt === undefined || !roomLeft ? null : hour };
  });
  const [day, setDay] = useState(start.day);
  const [court, setCourt] = useState(start.court);

  // The selection is the hold itself: picking slots holds them for 10 minutes (§6). Leaving the page lets them go,
  // except when the player moves on to Payment.
  useEffect(() => {
    proceeding.current = false;
    const h = useBooking.getState().hold;
    if (h && (h.venueId !== venue.id || h.sport !== sport.code)) release();
    if (start.hour !== null && !tooYoung && !useBooking.getState().hold) {
      placeHold(
        { venueId: venue.id, sport: sport.code, court: start.court, date: dateKey(dayFrom(new Date(), start.day)), startHour: start.hour, hours: 1 },
        Math.min(2, sport.maxPlayers),
      );
    }
    return () => {
      if (!proceeding.current) release();
    };
    // Runs once per venue + sport (the component is keyed on them); `start` and `tooYoung` are the opening values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venue.id, sport.code, placeHold, release]);

  const date = dayFrom(now, day);
  const key = dateKey(date);
  const hours = venueHours(venue);
  const isFree = (h: number) => stateOf(court, date, h, now) === 'free';
  // §6: max 3 hours per player per day, across every venue and court.
  const alreadyBooked = bookedHoursOn(bookings, uid, key);
  const dayAllowance = RULES.maxHoursPerDay - alreadyBooked;
  const freeCourts = (h: number) => Array.from({ length: sport.units }, (_, c) => c).filter((c) => stateOf(c, date, h, now) === 'free').length;

  // An expired hold stays in the store (so the message can show) but no longer counts as a selection.
  const expired = !!hold && holdSeconds === 0;
  const mine = !!hold && hold.venueId === venue.id && hold.sport === sport.code && hold.court === court && hold.date === key;
  const held: Selection | null = mine && !expired ? { start: hold.startHour, hours: hold.hours } : null;
  // A held hour that started while the page was open can't be booked any more.
  const stale = !!held && Array.from({ length: held.hours }, (_, i) => held.start + i).some((h) => !isFree(h));
  const selection = held && !stale ? held : null;
  useEffect(() => {
    if (stale) release();
  }, [stale, release]);

  const select = (next: Selection | null) => {
    if (!next) return release();
    placeHold({ venueId: venue.id, sport: sport.code, court, date: key, startHour: next.start, hours: next.hours }, Math.min(2, sport.maxPlayers));
  };

  // Same rules as the app: consecutive hours only, up to 3 a day; tapping an end hour drops it.
  const toggle = (h: number) => {
    if (tooYoung) {
      setNotice({ title: t('book.tooYoungTitle'), body: t('book.tooYoungBody', { sport: t(`sports.${sport.code}`), age: sport.minAge }) });
      return;
    }
    const s = selection;
    const limitNotice = () =>
      setNotice(
        alreadyBooked > 0
          ? { title: t('book.maxHoursTitle', { count: RULES.maxHoursPerDay }), body: t('web.book.dailyLimitBody', { count: alreadyBooked, max: RULES.maxHoursPerDay }) }
          : { title: t('book.maxHoursTitle', { count: RULES.maxHoursPerDay }), body: t('book.maxHoursBody', { count: RULES.maxHoursPerDay }) },
      );
    if (!s) return dayAllowance < 1 ? limitNotice() : select({ start: h, hours: 1 });
    const end = s.start + s.hours - 1;
    if (h >= s.start && h <= end) {
      if (s.hours === 1) return select(null);
      if (h === s.start) return select({ start: s.start + 1, hours: s.hours - 1 });
      if (h === end) return select({ start: s.start, hours: s.hours - 1 });
      return select({ start: h, hours: 1 });
    }
    if (h === s.start - 1 || h === end + 1) {
      if (s.hours >= dayAllowance) return limitNotice();
      return select({ start: Math.min(s.start, h), hours: s.hours + 1 });
    }
    select({ start: h, hours: 1 });
  };

  const ta = lang === 'ta';
  const venueName = ta ? venue.nameTa : venue.nameEn;
  const unitTitle = t(`book.unitTitle_${sport.code}`);
  const courtName = t(`venueDetail.unit_${sport.code}`, { n: court + 1 });
  const anyFree = hours.some(isFree);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-5 md:px-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        <Link href={`/sport/${sport.code}`} className="hover:text-ink">
          {t(`sports.${sport.code}`)}
        </Link>
        <Icon name="right" size={14} />
        <Link href={venueHref(venue.id, sport.code)} className="hover:text-ink">
          {venueName}
        </Link>
        <Icon name="right" size={14} />
        <span className="text-ink">{t('web.book.title')}</span>
      </nav>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <Card className="min-w-0 p-5 md:p-6">
          <h1 className="text-2xl font-extrabold tracking-tight">{t('web.book.title')}</h1>
          <p className="mt-1 text-muted">
            {t(`sports.${sport.code}`)} · {venueName}
          </p>

          <h2 className="mt-6 mb-2.5 font-bold">{t('book.date')}</h2>
          <DateChips
            now={now}
            value={day}
            onChange={(d) => {
              setDay(d);
              release();
            }}
          />

          {sport.units > 1 && (
            <>
              <h2 className="mt-6 mb-2.5 font-bold">{unitTitle}</h2>
              <Segmented
                label={unitTitle}
                value={court}
                onChange={(c) => {
                  setCourt(c);
                  release();
                }}
                options={Array.from({ length: sport.units }, (_, c) => ({ value: c, label: t(`venueDetail.unit_${sport.code}`, { n: c + 1 }) }))}
              />
            </>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <h2 className="mr-auto font-bold">{t('book.time')}</h2>
            <Legend className="border border-line2 bg-white" label={t('web.book.legendFree')} />
            <Legend className="bg-primary" label={t('book.selected')} />
            <Legend className="border border-line2 bg-bg2" label={t('book.booked')} />
          </div>
          <p className="mt-1.5 text-[13px] text-muted">{t('web.book.rules', { hours: RULES.maxHoursPerDay, minutes: RULES.holdMinutes })}</p>
          {alreadyBooked > 0 && (
            <p className="mt-2 rounded-lg bg-primary50 px-3 py-2 text-[13px] font-medium text-primary900">
              {t('web.book.alreadyBooked', { count: alreadyBooked, max: RULES.maxHoursPerDay })}
            </p>
          )}

          {!anyFree && (
            <p role="status" className="mt-5 rounded-xl bg-warning-bg p-4 text-[15px] text-ink2">
              {t('book.noSlots', { unit: unitTitle.toLocaleLowerCase() })}
            </p>
          )}

          {PARTS.map((part) => {
            const partHours = hours.filter((h) => dayPart(h) === part);
            if (partHours.length === 0) return null;
            return (
              <section key={part} className="mt-5">
                <h3 className="mb-2 text-[13px] font-semibold tracking-wide text-muted uppercase">{t(`search.${part}`)}</h3>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                  {partHours.map((h) => {
                    const state = stateOf(court, date, h, now);
                    const selected = !!selection && h >= selection.start && h < selection.start + selection.hours;
                    const lastOne = state === 'free' && sport.units > 1 && freeCourts(h) === 1;
                    const sub =
                      state === 'past'
                        ? t('book.over')
                        : state === 'booked'
                          ? t('book.booked')
                          : selected
                            ? t('book.selected')
                            : lastOne
                              ? t('book.oneLeft')
                              : `₹${courtPrices(sport, dateKey(date), h, 1)[0]}`;
                    return (
                      <SlotButton key={h} label={slotRange(h)} sub={sub} state={state} selected={selected} warn={lastOne && !selected} onClick={() => toggle(h)} />
                    );
                  })}
                </div>
              </section>
            );
          })}
        </Card>

        <div className="min-w-0 lg:sticky lg:top-[88px]">
          <Review
            sport={sport}
            venueName={venueName}
            courtName={courtName}
            dateLabel={shortDate(date, t, lang)}
            day={dateKey(date)}
            selection={selection}
            expired={expired}
            holdSeconds={selection ? holdSeconds : null}
            onDrop={(h) => {
              if (!selection) return;
              select(h === selection.start ? { start: h + 1, hours: selection.hours - 1 } : { start: selection.start, hours: selection.hours - 1 });
            }}
            needsGuardian={needsGuardian}
            guardianError={guardianError}
            onGuardianChange={() => setGuardianError(false)}
            onProceed={() => {
              const g = useBooking.getState().guardian;
              if (needsGuardian && !(g && g.name.trim().length >= 2 && INDIAN_MOBILE.test(g.mobile))) return setGuardianError(true);
              proceeding.current = true;
              router.push('/book/pay');
            }}
          />
        </div>
      </div>

      {notice && (
        <Dialog title={notice.title} action={t('web.book.ok')} onClose={() => setNotice(null)}>
          {notice.body}
        </Dialog>
      )}
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
      <span className={`size-3.5 rounded ${className}`} aria-hidden />
      {label}
    </span>
  );
}

function SlotButton({
  label,
  sub,
  state,
  selected,
  warn,
  onClick,
}: {
  label: string;
  sub: string;
  state: SlotState;
  selected: boolean;
  warn: boolean;
  onClick: () => void;
}) {
  const free = state === 'free';
  const look = selected
    ? 'border-primary bg-primary text-white'
    : free
      ? 'border-line2 bg-white text-ink hover:border-primary hover:bg-primary50'
      : 'border-transparent bg-bg2 text-muted2 line-through decoration-muted2/60';
  return (
    <button
      type="button"
      disabled={!free}
      aria-pressed={free ? selected : undefined}
      onClick={onClick}
      className={`flex flex-col items-center rounded-xl border px-2 py-2.5 transition-colors disabled:cursor-not-allowed ${look}`}
    >
      <span className="text-[14px] font-semibold">{label}</span>
      <span className={`text-[12px] no-underline ${selected ? 'text-white/85' : warn ? 'font-semibold text-warning' : 'text-muted'}`}>{sub}</span>
    </button>
  );
}

function Review({
  sport,
  venueName,
  courtName,
  dateLabel,
  day,
  selection,
  expired,
  holdSeconds,
  onDrop,
  needsGuardian,
  guardianError,
  onGuardianChange,
  onProceed,
}: {
  sport: VenueSport;
  venueName: string;
  courtName: string;
  dateLabel: string;
  day: string;
  selection: Selection | null;
  expired: boolean;
  holdSeconds: number | null;
  onDrop: (hour: number) => void;
  needsGuardian: boolean;
  guardianError: boolean;
  onGuardianChange: () => void;
  onProceed: () => void;
}) {
  const { t, lang } = useT();
  const players = useBooking((s) => s.players);
  const rented = useBooking((s) => s.equipment);
  const setPlayers = useBooking((s) => s.setPlayers);
  const toggleEquipment = useBooking((s) => s.toggleEquipment);
  const ta = lang === 'ta';
  const steps = [t('book.stepSlot'), t('book.stepReview'), t('book.stepPay')];
  const step = selection ? 1 : 0;

  return (
    <Card className="p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="text-lg font-bold">{t('web.book.review')}</h2>
        {holdSeconds !== null && holdSeconds > 0 && (
          <span role="timer" className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-3 py-1 text-[13px] font-semibold text-warning">
            <Icon name="clock" size={14} />
            {t('web.book.hold', { time: formatCountdown(holdSeconds) })}
          </span>
        )}
      </div>
      <ol className="mt-3 flex gap-1.5" aria-label={t('web.book.review')}>
        {steps.map((label, i) => (
          <li key={label} className="flex-1" aria-current={i === step ? 'step' : undefined}>
            <span className={`block h-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-line'}`} />
            <span className={`mt-1.5 block text-[12px] font-semibold ${i === step ? 'text-primary' : i < step ? 'text-ink2' : 'text-muted2'}`}>{label}</span>
          </li>
        ))}
      </ol>

      {!selection ? (
        <div className="mt-6 rounded-xl bg-bg3 p-5 text-center text-[15px] text-muted">
          {expired ? (
            <p role="alert" className="font-medium text-error">
              {t('web.book.holdExpired')}
            </p>
          ) : (
            <p>{t('web.book.emptyReview')}</p>
          )}
        </div>
      ) : (
        <ReviewBody
          sport={sport}
          venueName={venueName}
          courtName={courtName}
          dateLabel={dateLabel}
          day={day}
          selection={selection}
          players={players}
          rented={rented}
          ta={ta}
          onDrop={onDrop}
          onPlayers={setPlayers}
          onToggle={toggleEquipment}
          needsGuardian={needsGuardian}
          guardianError={guardianError}
          onGuardianChange={onGuardianChange}
          onProceed={onProceed}
        />
      )}
    </Card>
  );
}

function ReviewBody({
  sport,
  venueName,
  courtName,
  dateLabel,
  day,
  selection,
  players,
  rented,
  ta,
  onDrop,
  onPlayers,
  onToggle,
  needsGuardian,
  guardianError,
  onGuardianChange,
  onProceed,
}: {
  sport: VenueSport;
  venueName: string;
  courtName: string;
  dateLabel: string;
  day: string;
  selection: Selection;
  players: number;
  rented: Record<string, boolean>;
  ta: boolean;
  onDrop: (hour: number) => void;
  onPlayers: (n: number) => void;
  onToggle: (id: string) => void;
  needsGuardian: boolean;
  guardianError: boolean;
  onGuardianChange: () => void;
  onProceed: () => void;
}) {
  const { t } = useT();
  const hours = Array.from({ length: selection.hours }, (_, i) => selection.start + i);
  const lines = sport.equipment.filter((e) => rented[e.id]).map((e) => ({ unitPrice: e.price, qty: e.perPlayer ? players : 1 }));
  const prices = courtPrices(sport, day, selection.start, selection.hours);
  const q = quoteHours(prices, lines);
  const samePrice = prices.every((p) => p === prices[0]);

  return (
    <>
      <div className="mt-5">
        <p className="font-bold">
          {t(`sports.${sport.code}`)} · {courtName}
        </p>
        <p className="text-[14px] text-muted">{venueName}</p>
      </div>
      <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
        {hours.map((h, i) => {
          const label = `${dateLabel} · ${slotRange(h)}`;
          const removable = selection.hours > 1 && (i === 0 || i === hours.length - 1);
          return (
            <li key={h} className="flex items-center gap-2.5 px-3.5 py-3">
              <Icon name="clock" size={16} className="text-muted" />
              <span className="flex-1 text-[14px] font-medium">{label}</span>
              <span className="text-[14px] font-bold">₹{prices[i]}</span>
              <button
                type="button"
                onClick={() => onDrop(h)}
                disabled={!removable}
                aria-label={t('book.remove', { slot: label })}
                className={`rounded-md p-1 text-muted2 hover:text-error ${removable ? '' : 'invisible'}`}
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex items-center gap-3">
        <div className="flex-1">
          <p className="font-bold">{t('book.players')}</p>
          <p className="text-[13px] text-muted">{t(`book.maxPlayers_${sport.code}`, { count: sport.maxPlayers })}</p>
        </div>
        <StepButton icon="minus" label={t('book.fewerPlayers')} disabled={players <= 1} onClick={() => onPlayers(players - 1)} />
        <span className="w-6 text-center text-lg font-bold" aria-live="polite">
          {players}
        </span>
        <StepButton icon="plus" label={t('book.morePlayers')} disabled={players >= sport.maxPlayers} onClick={() => onPlayers(players + 1)} />
      </div>

      {sport.equipment.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 font-bold">{t('book.equipment')}</p>
          <ul className="flex flex-col gap-2.5">
            {sport.equipment.map((e) => {
              const name = ta ? e.nameTa : e.nameEn;
              const qty = e.perPlayer ? players : 1;
              const label = e.perPlayer ? t('book.perPlayerItem', { name, count: qty }) : name;
              return (
                <li key={e.id} className="flex items-center gap-3">
                  <span className="flex-1 text-[14px]">{label}</span>
                  <span className="text-[14px] font-bold">₹{e.price * qty}</span>
                  <Switch checked={!!rented[e.id]} onChange={() => onToggle(e.id)} label={label} />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <p className="mb-2 font-bold">{t('book.priceDetails')}</p>
        <PriceRow
          label={
            samePrice
              ? t('book.courtLine', { unit: t(`book.unitTitle_${sport.code}`), price: prices[0], count: selection.hours })
              : t('web.book.courtLineMixed', { unit: t(`book.unitTitle_${sport.code}`), count: selection.hours })
          }
          value={formatRupees(q.court)}
        />
        {q.equipment > 0 && <PriceRow label={t('book.equipmentLine')} value={formatRupees(q.equipment)} />}
        <PriceRow label={t('book.gst', { pct: GST_PERCENT })} value={formatRupees(q.gst)} />
        <div className="mt-2 flex items-center border-t border-line pt-3 text-lg font-extrabold">
          <span className="flex-1">{t('book.total')}</span>
          <span>{formatRupees(q.total)}</span>
        </div>
      </div>

      {needsGuardian && <GuardianFields error={guardianError} onChange={onGuardianChange} />}

      {/* TODO(backend): create-order with the hold id; the server prices it (§5.2 step 5). */}
      <Button size="lg" className="mt-5 w-full" onClick={onProceed}>
        {t('book.proceed')}
      </Button>
    </>
  );
}

function StepButton({ icon, label, disabled, onClick }: { icon: 'minus' | 'plus'; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-9 place-items-center rounded-full border border-line2 bg-white text-ink hover:bg-bg3 disabled:text-muted2 disabled:hover:bg-white"
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

function PriceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center py-1 text-[14px]">
      <span className="flex-1 text-muted">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

/** §6: boxing players under 18 give a guardian's name and mobile; they print on the ticket. */
function GuardianFields({ error, onChange }: { error: boolean; onChange: () => void }) {
  const { t } = useT();
  const guardian = useBooking((s) => s.guardian) ?? { name: '', mobile: '' };
  const setGuardian = useBooking((s) => s.setGuardian);
  const update = (patch: Partial<typeof guardian>) => {
    setGuardian({ ...guardian, ...patch });
    onChange();
  };
  const field = 'mt-1 h-11 w-full rounded-xl border border-line2 bg-white px-3 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary50';
  return (
    <fieldset className="mt-5 rounded-xl border border-warning/40 bg-warning-bg p-4">
      <legend className="px-1 text-[14px] font-bold">{t('web.book.guardianTitle')}</legend>
      <p className="text-[13px] text-ink2">{t('web.book.guardianBody')}</p>
      <label className="mt-3 block text-[13px] font-semibold">
        {t('web.book.guardianName')}
        <input className={field} value={guardian.name} onChange={(e) => update({ name: e.target.value })} autoComplete="name" />
      </label>
      <label className="mt-3 block text-[13px] font-semibold">
        {t('web.book.guardianMobile')}
        <input
          className={field}
          inputMode="numeric"
          value={guardian.mobile}
          onChange={(e) => update({ mobile: normalizeMobileInput(e.target.value) })}
          autoComplete="tel-national"
          placeholder="98765 43210"
        />
      </label>
      <FieldError>{error ? t('web.book.guardianError') : undefined}</FieldError>
    </fieldset>
  );
}
