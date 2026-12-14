'use client';

import { useRouter } from 'next/navigation';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { bookingTitle, bookingWhen } from '@/lib/bookingText';
import { formatRupees } from '@/lib/booking/pricing';
import { useCheckout } from '@/lib/booking/useCheckout';
import { useHoldSeconds } from '@/lib/booking/useHold';
import { formatCountdown } from '@/lib/format';
import { useBooking } from '@/stores/booking';

import { HoldPill } from '../Checkout';
import { Icon } from '../Icon';
import { Empty, ResultCard } from '../Overlay';
import { bookHref } from '../VenueCard';
import { Button, ButtonLink } from '../ui';

/** Web page 16 — Payment failed (app screen 25). The hold stays until it expires (§5.2 step 8). */
export function PaymentFailed() {
  const { t, lang } = useT();
  const router = useRouter();
  const { ready } = useAccess('main');
  const checkout = useCheckout();
  const failure = useBooking((s) => s.failure);
  const setFailure = useBooking((s) => s.setFailure);
  const holdSeconds = useHoldSeconds();
  if (!ready) return null;

  if (!failure || !checkout) {
    return (
      <Empty title={t('web.pay.noHoldTitle')} body={t('web.pay.noHoldBody')}>
        <ButtonLink href="/search">{t('web.pay.findSlot')}</ButtonLink>
      </Empty>
    );
  }

  const expired = holdSeconds === 0;
  const back = () => {
    setFailure(null);
    router.replace('/book/pay');
  };

  return (
    <ResultCard tone="error" title={t('web.failed.title')}>
      <p className="text-muted">{t(`web.failed.reason.${failure.reason}`, { amount: formatRupees(failure.amount) })}</p>
      <div className="flex w-full items-start gap-3 rounded-xl bg-success-bg p-4 text-left text-success">
        <Icon name="check" size={22} strokeWidth={2.4} />
        <div>
          <p className="font-bold">{t('web.failed.noDeduction')}</p>
          <p className="text-[13px]">{t('web.failed.autoRefund')}</p>
        </div>
      </div>
      {expired ? (
        <p role="alert" className="rounded-full bg-error-bg px-4 py-1.5 text-[14px] font-semibold text-error">
          {t('web.failed.holdGone')}
        </p>
      ) : (
        holdSeconds !== null && <HoldPill seconds={holdSeconds} label={t('web.failed.stillReserved', { time: formatCountdown(holdSeconds) })} />
      )}
      <div className="w-full rounded-xl bg-bg3 p-4 text-left text-[14px]">
        <div className="flex justify-between gap-3">
          <span className="text-muted">{t('web.pay.booking')}</span>
          <span className="text-right font-semibold">
            {bookingTitle(checkout.hold, t)} · {bookingWhen(checkout.hold, t, lang)}
          </span>
        </div>
        <div className="mt-1.5 flex justify-between gap-3">
          <span className="text-muted">{t('web.failed.reference')}</span>
          <span className="text-right font-mono text-[13px]">{failure.ref}</span>
        </div>
      </div>
      {expired ? (
        <ButtonLink href={bookHref(checkout.venue.id, checkout.sport.code, checkout.hold.date)} className="w-full">
          {t('web.pay.pickAgain')}
        </ButtonLink>
      ) : (
        <div className="flex w-full flex-col gap-3 sm:flex-row">
          <Button className="sm:flex-1" onClick={back}>
            {t('web.failed.retry', { amount: formatRupees(checkout.payable) })}
          </Button>
          <Button variant="outline" className="sm:flex-1" onClick={back}>
            {t('web.failed.otherMethod')}
          </Button>
        </div>
      )}
    </ResultCard>
  );
}
