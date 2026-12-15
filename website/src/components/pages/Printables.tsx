'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { bookingTitle, longDate, maskMobile, venueName } from '@/lib/bookingText';
import { formatRupees } from '@/lib/booking/pricing';
import { parseDateKey } from '@/lib/booking/useHold';
import { slotRange } from '@/lib/format';
import { useMyBooking } from '@/lib/useMyBooking';
import { getVenue } from '@/lib/venues/catalog';
import { useSession } from '@/stores/session';
import type { Booking } from '@/stores/bookings';

import { Icon } from '../Icon';
import { Empty } from '../Overlay';
import { Button, ButtonLink } from '../ui';

/** "₹43.00" — invoices show paise because CGST/SGST can split an odd rupee. */
const money = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Sheet({ booking, children, kind }: { booking: Booking; children: ReactNode; kind: 'ticket' | 'invoice' }) {
  const { t } = useT();
  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 print:max-w-none print:p-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/booking/${booking.id}`} className="inline-flex items-center gap-1 text-[14px] font-semibold text-muted hover:text-ink">
          <Icon name="left" size={16} /> {booking.id}
        </Link>
        <Button onClick={() => window.print()}>
          <Icon name="printer" size={18} /> {t('web.print.save')}
        </Button>
      </div>
      <p className="mb-4 text-[13px] text-muted print:hidden">{t(`web.print.hint.${kind}`)}</p>
      <article className="rounded-2xl border border-line bg-white p-6 md:p-9 print:rounded-none print:border-0">{children}</article>
    </div>
  );
}

function Missing() {
  const { t } = useT();
  return (
    <Empty title={t('web.bookings.notFoundTitle')} body={t('web.bookings.notFoundBody')} icon="ticket">
      <ButtonLink href="/bookings">{t('web.nav.bookings')}</ButtonLink>
    </Empty>
  );
}

function Brand({ right }: { right: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
      <span className="flex items-center gap-2.5 text-xl font-extrabold">
        <Image src="/images/tn-emblem.png" alt="" width={36} height={36} /> PlayArena
      </span>
      {right}
    </header>
  );
}

/** Ticket (§8.3): no QR; booking ID large, what/where/when, players, equipment, paid, customer, arrival note, policy. */
export function TicketPage() {
  const { t, lang } = useT();
  const { ready } = useAccess('main');
  const b = useMyBooking();
  const phone = useSession((s) => s.user?.phoneNumber);
  if (!ready) return null;
  if (!b || b.status !== 'confirmed') return <Missing />;
  const v = getVenue(b.venueId);
  const equipment = b.equipment
    .map((e) => {
      const item = v?.sports.find((s) => s.code === b.sport)?.equipment.find((x) => x.id === e.id);
      return `${e.qty} × ${item ? (lang === 'ta' ? item.nameTa : item.nameEn) : e.id}`;
    })
    .join(', ');
  const rows: [string, string][] = [
    [t('web.details.venue'), `${venueName(b.venueId, lang)}${v ? ` · ${lang === 'ta' ? v.addressTa : v.addressEn}` : ''}`],
    [t('web.details.date'), longDate(parseDateKey(b.date), t, lang)],
    [t('web.details.time'), slotRange(b.startHour, b.hours)],
    [t('book.players'), String(b.players)],
    ...(equipment ? [[t('book.equipment'), equipment] as [string, string]] : []),
    [t('web.details.paid'), `${formatRupees(b.paid)} · ${t(`web.pay.methodShort.${b.method}`)}`],
    [t('web.print.customer'), b.player ? `${b.player.name} · ${maskMobile(b.player.mobile)}` : `${maskMobile(phone)}`],
    ...(b.guardian ? [[t('web.print.guardian'), `${b.guardian.name} · ${maskMobile(b.guardian.mobile)}`] as [string, string]] : []),
  ];
  return (
    <Sheet booking={b} kind="ticket">
      <Brand right={<span className="rounded-full bg-success-bg px-3 py-1 text-[13px] font-bold text-success">{t('web.bookings.status.upcoming')}</span>} />
      <p className="mt-6 text-[13px] font-semibold tracking-wide text-muted uppercase">{t('web.details.bookingId')}</p>
      <p className="text-[44px] leading-tight font-extrabold tracking-tight">{b.id}</p>
      <p className="mt-1 text-xl font-bold">{bookingTitle(b, t)}</p>
      <dl className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {rows.map(([k, val]) => (
          <div key={k}>
            <dt className="text-[13px] text-muted">{k}</dt>
            <dd className="font-semibold">{val}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-7 rounded-xl bg-primary50 p-4 font-bold text-primary900">{t('web.print.arrive')}</p>
      <p className="mt-4 text-[13px] text-muted">{t('web.print.policy')}</p>
    </Sheet>
  );
}

/** GST invoice (§8.3): invoice number = booking code; 18% GST split CGST 9% + SGST 9% (intra-state Tamil Nadu). */
export function InvoicePage() {
  const { t, lang } = useT();
  const { ready } = useAccess('main');
  const b = useMyBooking();
  const phone = useSession((s) => s.user?.phoneNumber);
  if (!ready) return null;
  if (!b) return <Missing />;
  const v = getVenue(b.venueId);
  const half = b.gst / 2;
  const items: [string, string, number][] = [
    [`${bookingTitle(b, t)} · ${slotRange(b.startHour, b.hours)}`, `${b.hours} × ₹${b.pricePerHour}`, b.courtTotal],
    ...b.equipment.map((e) => {
      const item = v?.sports.find((s) => s.code === b.sport)?.equipment.find((x) => x.id === e.id);
      return [item ? (lang === 'ta' ? item.nameTa : item.nameEn) : e.id, `${e.qty} × ₹${e.price}`, e.qty * e.price * 100] as [string, string, number];
    }),
  ];
  return (
    <Sheet booking={b} kind="invoice">
      <Brand
        right={
          <div className="text-right text-[13px]">
            <p className="text-lg font-extrabold">{t('web.print.invoiceTitle')}</p>
            <p className="text-muted">{t('web.print.invoiceNo', { id: b.id })}</p>
            <p className="text-muted">{longDate(new Date(b.createdAt), t, lang)}</p>
          </div>
        }
      />
      <div className="mt-5 grid gap-5 text-[13px] sm:grid-cols-2">
        <div>
          <p className="font-bold">{t('web.print.seller')}</p>
          <p className="text-muted">PlayArena · {venueName(b.venueId, lang)}</p>
          <p className="text-muted">{v ? (lang === 'ta' ? v.addressTa : v.addressEn) : ''}</p>
          {/* TODO(owner): seller legal name and GSTIN (§17 open item 3). */}
          <p className="text-muted">{t('web.print.gstin')}</p>
        </div>
        <div className="sm:text-right">
          <p className="font-bold">{t('web.print.billedTo')}</p>
          <p className="text-muted">{maskMobile(phone)}</p>
          <p className="text-muted">{t('web.print.placeOfSupply')}</p>
        </div>
      </div>
      <table className="mt-6 w-full text-[14px]">
        <thead className="border-b border-line text-left text-[12px] text-muted uppercase">
          <tr>
            <th className="py-2 font-semibold">{t('web.print.item')}</th>
            <th className="py-2 font-semibold">{t('web.print.qty')}</th>
            <th className="py-2 text-right font-semibold">{t('web.print.amount')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map(([name, qty, amount]) => (
            <tr key={name}>
              <td className="py-2.5">{name}</td>
              <td className="py-2.5 text-muted">{qty}</td>
              <td className="py-2.5 text-right">{money(amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-4 ml-auto flex max-w-xs flex-col gap-1.5 text-[14px]">
        {[
          [t('web.print.taxable'), money(b.courtTotal + b.equipmentTotal)],
          [t('web.print.cgst'), money(half)],
          [t('web.print.sgst'), money(half)],
          [t('web.pay.subtotal'), money(b.total)],
          ...(b.coupon ? [[t('web.pay.couponLine', { code: b.coupon.code }), `−${money(b.coupon.discount)}`]] : []),
        ].map(([k, val]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-muted">{k}</dt>
            <dd>{val}</dd>
          </div>
        ))}
        <div className="mt-1 flex justify-between gap-4 border-t border-line pt-2 text-base font-extrabold">
          <dt>{t('web.print.paid')}</dt>
          <dd>{money(b.paid)}</dd>
        </div>
      </dl>
      <p className="mt-6 text-[12px] text-muted">
        {t('web.print.paymentRef', { method: t(`web.pay.methodShort.${b.method}`), id: b.paymentId })}
        {b.status === 'cancelled' && b.refund && ` · ${t('web.print.refunded', { amount: formatRupees(b.refund.amount), id: b.refund.id })}`}
      </p>
    </Sheet>
  );
}
