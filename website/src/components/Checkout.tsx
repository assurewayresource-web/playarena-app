'use client';

import { useT } from '@/i18n';
import { formatRupees } from '@/lib/booking/pricing';
import { formatCountdown } from '@/lib/format';

import { Icon } from './Icon';

/** Slot · Review · Pay, with done steps ticked (app BookingHeader). */
export function Stepper({ step }: { step: 0 | 1 | 2 }) {
  const { t } = useT();
  const steps = [t('web.pay.stepSlot'), t('web.pay.stepReview'), t('web.pay.stepPay')];
  return (
    <ol className="flex items-center gap-1.5 text-[13px] font-bold sm:gap-2">
      {steps.map((label, i) => (
        <li key={label} className="flex items-center gap-1.5 sm:gap-2" aria-current={i === step ? 'step' : undefined}>
          <span className={`flex items-center gap-1.5 ${i <= step ? 'text-primary' : 'text-muted2'}`}>
            <span className={`flex size-6 items-center justify-center rounded-full text-[12px] text-white ${i <= step ? 'bg-primary' : 'bg-line2'}`}>
              {i < step ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}
            </span>
            {/* On very narrow phones only the current step keeps its word (the numbers still show the order). */}
            <span className={i === step ? undefined : 'max-[400px]:sr-only'}>{label}</span>
          </span>
          {i < steps.length - 1 && <span className="h-0.5 w-3 bg-line2 sm:w-6" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

export function HoldPill({ seconds, label }: { seconds: number; label?: string }) {
  const { t } = useT();
  return (
    <span role="timer" className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-warning">
      <Icon name="clock" size={15} />
      {label ?? t('web.book.hold', { time: formatCountdown(seconds) })}
    </span>
  );
}

export type SummaryLine = { label: string; value: number; tone?: 'muted' | 'strong' | 'success' };

/** Price lines (paise) with a bold final row. Negative values show as −₹47. */
export function PriceLines({ lines, totalLabel, total }: { lines: SummaryLine[]; totalLabel: string; total: number }) {
  return (
    <div className="flex flex-col gap-2 text-[14px]">
      {lines.map((l) => (
        <div key={l.label} className={`flex justify-between gap-3 ${l.tone === 'success' ? 'font-semibold text-success' : l.tone === 'strong' ? 'font-semibold text-ink' : 'text-muted'}`}>
          <span>{l.label}</span>
          <span className="shrink-0">{formatRupees(l.value)}</span>
        </div>
      ))}
      <div className="mt-1 flex justify-between border-t border-line pt-3 text-lg font-extrabold">
        <span>{totalLabel}</span>
        <span>{formatRupees(total)}</span>
      </div>
    </div>
  );
}

export function SportBadge({ size = 48 }: { size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-xl bg-ink text-white" style={{ width: size, height: size }}>
      <Icon name="court" size={size / 2} />
    </span>
  );
}
