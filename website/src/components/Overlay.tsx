'use client';

import { useEffect, useId, type ReactNode } from 'react';

import { useT } from '@/i18n';
import type { CancelTier } from '@/lib/booking/cancellation';

import { Icon, type IconName } from './Icon';
import { Card, FieldError } from './ui';

/** A dialog with a title, a close button and any content; a bottom sheet on phones. Escape or a click outside closes it. */
export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useT();
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 sm:rounded-2xl ${wide ? 'sm:max-w-[620px]' : 'sm:max-w-[540px]'}`}
      >
        <div className="mb-3 flex items-start gap-3">
          <h2 id={titleId} className="flex-1 text-xl font-extrabold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={t('web.common.close')} className="-mr-1 rounded-lg p-1 text-muted hover:bg-bg2 hover:text-ink">
            <Icon name="x" size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Centred message with an icon, a title, a line and actions (empty and error states). */
export function Empty({ title, body, icon = 'calendar', children }: { title: string; body: string; icon?: IconName; children?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-primary50 text-primary">
        <Icon name={icon} size={30} />
      </span>
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="text-muted">{body}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

export function Waiting({ text }: { text: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-32 text-muted">
      <span className="size-12 animate-spin rounded-full border-4 border-primary50 border-t-primary" aria-hidden />
      {text}
    </div>
  );
}

/** Big tick or cross with a title, for Booking confirmed / Payment failed / Booking cancelled. */
export function ResultCard({ tone, title, children }: { tone: 'success' | 'error'; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[680px] px-4 py-8 md:py-10">
      <Card className="flex flex-col items-center gap-4 p-6 text-center md:p-9">
        <span className={`flex size-[76px] items-center justify-center rounded-full ${tone === 'success' ? 'bg-success-bg text-success' : 'bg-error-bg text-error'}`}>
          <Icon name={tone === 'success' ? 'check' : 'x'} size={38} strokeWidth={3} />
        </span>
        <h1 className="text-2xl font-extrabold break-words sm:text-[28px] md:text-[32px]">{title}</h1>
        {children}
      </Card>
    </div>
  );
}

export const inputClass = (invalid: boolean) =>
  `h-12 w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary50 ${invalid ? 'border-error' : 'border-line2'}`;

/** Label + control + error, wired with ids. */
export function Field({ label, error, children }: { label: string; error?: string; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink2">
        {label}
      </label>
      {children(id, error ? `${id}-err` : undefined)}
      <FieldError id={`${id}-err`}>{error}</FieldError>
    </div>
  );
}

/** §6 cancellation tiers; `highlight` marks the tier that applies now. */
export function CancellationTable({ highlight }: { highlight?: CancelTier }) {
  const { t } = useT();
  const rows: [CancelTier, string, string, string][] = [
    ['early', 'venueDetail.policy24', '10%', '90%'],
    ['late', 'venueDetail.policy6', '50%', '50%'],
    ['closed', 'venueDetail.policyLess', '—', t('venueDetail.notAllowed')],
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-line text-sm">
      <table className="w-full">
        <thead className="bg-bg3 text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-2 text-left font-semibold">{t('venueDetail.policyWhen')}</th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">{t('venueDetail.policyCharge')}</th>
            <th scope="col" className="px-4 py-2 text-right font-semibold">{t('venueDetail.policyRefund')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(([tier, when, charge, refund]) => (
            <tr key={tier} className={highlight === tier ? 'bg-primary50 font-bold text-primary' : ''} aria-current={highlight === tier ? 'true' : undefined}>
              <td className={`px-4 py-2.5 ${highlight === tier ? '' : 'text-muted'}`}>{t(when)}</td>
              <td className="px-2 py-2.5 text-right font-semibold">{charge}</td>
              <td className="px-4 py-2.5 text-right font-semibold">{refund}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
