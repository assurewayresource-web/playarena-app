'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { BookingRow, VenueRow } from '@/lib/backend/types';
import { maskMobile } from '@/lib/bookingText';
import { formatRupees } from '@/lib/booking/pricing';
import { shortDate } from '@/lib/dates';
import { slotRange } from '@/lib/format';
import { parseDateKey } from '@/lib/booking/useHold';

import { Icon } from '../Icon';
import { Modal } from '../Overlay';
import { Button, Card, Pill } from '../ui';
import { ErrorNote, todayKey, useAction } from './kit';
import { unitName, venueLabel } from './shared';

export function StatusPill({ b }: { b: BookingRow }) {
  const { t } = useT();
  return b.status === 'confirmed' ? <Pill tone="success">{t('admin.booking_confirmed')}</Pill> : <Pill tone="error">{t('admin.booking_cancelled')}</Pill>;
}

/** One booking in full (web page 30's result card): masked mobile, call, cancel with a refund. */
export function BookingCard({ b, venues }: { b: BookingRow; venues: VenueRow[] }) {
  const { t, lang } = useT();
  const [cancel, setCancel] = useState(false);
  const venue = venues.find((v) => v.id === b.venue_id);
  const kit = venue?.venue_sports.find((s) => s.sport_code === b.sport_code)?.equipment_items ?? [];
  const equipment = b.equipment
    .filter((e) => e.qty > 0)
    .map((e) => {
      const item = kit.find((k) => k.code === e.id || String(k.id) === e.id);
      return `${item ? (lang === 'ta' ? item.name_ta : item.name_en) : e.id} × ${e.qty}`;
    })
    .join(', ');
  const past = b.slot_date < todayKey();
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <StatusPill b={b} />
        {b.status === 'cancelled' && b.cancelled_by && <Pill tone="neutral">{t(`web.admin.by_${b.cancelled_by}`)}</Pill>}
        <span className="ml-auto text-[13px] font-semibold text-muted">{b.code}</span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-ink text-white">
          <Icon name="court" size={20} />
        </span>
        <div>
          <p className="text-lg font-extrabold">
            {t(`sports.${b.sport_code}`)} · {unitName(b.sport_code, b.court_no, t)}
          </p>
          <p className="text-[13px] text-muted">
            {shortDate(parseDateKey(b.slot_date), t, lang)} · {slotRange(b.start_hour, b.hours)}
          </p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-[14px]">
        <Row label={t('admin.field_customer')} value={b.customer_name || t('admin.deletedUser')} />
        <Row label={t('admin.field_mobile')} value={b.customer_mobile ? maskMobile(b.customer_mobile) : '—'} />
        <Row label={t('admin.field_players')} value={String(b.players)} />
        <Row label={t('admin.field_paid')} value={`${formatRupees(b.paid)} · ${b.method.toUpperCase()}`} />
        <Row label={t('admin.field_venue')} value={venueLabel(venue, lang, b.venue_id)} />
        <Row label={t('admin.field_equipment')} value={equipment || '—'} />
        {b.coupon && <Row label={t('web.admin.coupon')} value={`${b.coupon} (−${formatRupees(b.discount)})`} />}
        {b.status === 'cancelled' && <Row label={t('web.admin.refunded')} value={formatRupees(b.refund_amount ?? 0)} />}
      </dl>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        {b.customer_mobile && (
          <a href={`tel:${b.customer_mobile}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line2 px-4 font-bold hover:bg-bg3 sm:flex-1">
            <Icon name="phone" size={17} /> {t('admin.call')}
          </a>
        )}
        {b.status === 'confirmed' && !past && (
          <Button variant="danger" className="h-11 sm:flex-1" onClick={() => setCancel(true)}>
            {t('admin.cancelBooking')}
          </Button>
        )}
      </div>
      {cancel && <CancelBooking b={b} onClose={() => setCancel(false)} />}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="break-words font-bold">{value}</dd>
    </div>
  );
}

/** App screen "cancel-booking": the venue cancels one booking and chooses the refund (no admin PIN since script 0016). */
function CancelBooking({ b, onClose }: { b: BookingRow; onClose: () => void }) {
  const { t } = useT();
  const [pct, setPct] = useState(100);
  const [done, setDone] = useState<number | null>(null);
  const act = useAction();
  const refund = Math.round((b.paid * pct) / 100);

  const submit = async () => {
    const r = await act.run(() => backend.adminCancelBooking(b.code, pct));
    if (r) setDone(r.refund ?? refund);
  };

  return (
    <Modal title={t('admin.cancelBooking')} onClose={onClose}>
      {done !== null ? (
        <>
          <p className="text-[15px] font-semibold">{t('admin.cancelledOk')}</p>
          <p className="mt-1 text-[14px] text-muted">{t('admin.refundOf', { amount: formatRupees(done) })}</p>
          <Button className="mt-5 w-full" onClick={onClose}>
            {t('web.common.close')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-[14px] text-muted">{t('admin.cancelBookingBody')}</p>
          <p className="mt-4 mb-2 text-[13px] font-semibold text-ink2">{t('admin.refundHow')}</p>
          <div className="flex flex-wrap gap-2">
            {[100, 50, 0].map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={pct === p}
                onClick={() => setPct(p)}
                className={`rounded-xl border px-4 py-2 text-[14px] font-semibold ${pct === p ? 'border-primary bg-primary50 text-primary' : 'border-line2 hover:bg-bg3'}`}
              >
                {p === 100 ? t('admin.refundFull') : p === 0 ? t('admin.refundNone') : `${p}%`}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[15px] font-bold">{t('admin.refundOf', { amount: formatRupees(refund) })}</p>
          <ErrorNote text={act.error} />
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="sm:flex-1" onClick={onClose}>
              {t('web.common.cancel')}
            </Button>
            <Button variant="danger" className="sm:flex-1" disabled={act.busy} onClick={submit}>
              {t('admin.cancelConfirm')}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
