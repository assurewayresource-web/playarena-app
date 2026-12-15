'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { bookingTitle, bookingWhen } from '@/lib/bookingText';
import type { PayMethod } from '@/lib/booking/cancellation';
import { COUPONS, couponDiscount, couponProblem, findCoupon } from '@/lib/booking/coupons';
import { formatRupees } from '@/lib/booking/pricing';
import { useCheckout, type Checkout } from '@/lib/booking/useCheckout';
import { useHoldSeconds } from '@/lib/booking/useHold';
import { formatCountdown } from '@/lib/format';
import { placeBooking } from '@/lib/live';
import { useNow } from '@/lib/useNow';
import { useBooking } from '@/stores/booking';
import { newPaymentId } from '@/stores/bookings';

import { useCouponText } from '../CouponText';
import { HoldPill, PriceLines, SportBadge, Stepper, type SummaryLine } from '../Checkout';
import { Icon, type IconName } from '../Icon';
import { bookHref } from '../VenueCard';
import { CancellationTable, Empty, Field, inputClass, Modal, Waiting } from '../Overlay';
import { Button, ButtonLink, Card, FieldError, Pill } from '../ui';

const UPI_ID = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const BANKS = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Indian Bank', 'Canara Bank', 'Indian Overseas Bank', 'Kotak Mahindra Bank'];
/** Mock gateway: this card number and UPI IDs starting with "fail" are declined. TODO(backend): Razorpay Checkout (§5.2 step 6). */
const DECLINED_CARD = '4000000000000002';
const UPI_REQUEST_SECONDS = 5 * 60;
const MOCK_APPROVE_MS = 4000;

type CardForm = { number: string; expiry: string; cvv: string; name: string };
type Errors = Partial<Record<'upi' | 'number' | 'expiry' | 'cvv' | 'name' | 'bank' | 'agree', string>>;

const luhn = (digits: string) =>
  digits
    .split('')
    .reverse()
    .reduce((sum, ch, i) => {
      let n = Number(ch);
      if (i % 2) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
      return sum + n;
    }, 0) %
    10 ===
  0;

function validate(method: PayMethod, upi: string, card: CardForm, bank: string, agree: boolean, now: Date): Errors {
  const e: Errors = {};
  if (method === 'upi' && !UPI_ID.test(upi.trim())) e.upi = 'web.pay.errors.upi';
  if (method === 'card') {
    const digits = card.number.replace(/\D/g, '');
    if (digits.length < 15 || digits.length > 16 || !luhn(digits)) e.number = 'web.pay.errors.cardNumber';
    const m = /^(\d{2})\/(\d{2})$/.exec(card.expiry);
    const month = m ? Number(m[1]) : 0;
    const year = m ? 2000 + Number(m[2]) : 0;
    if (!m || month < 1 || month > 12 || year * 12 + month < now.getFullYear() * 12 + now.getMonth() + 1) e.expiry = 'web.pay.errors.expiry';
    if (!/^\d{3,4}$/.test(card.cvv)) e.cvv = 'web.pay.errors.cvv';
    if (card.name.trim().length < 2) e.name = 'web.pay.errors.cardName';
  }
  if (method === 'netbanking' && !bank) e.bank = 'web.pay.errors.bank';
  if (!agree) e.agree = 'web.pay.errors.agree';
  return e;
}

/** Web pages 12 – 14 — Payment, Apply coupon (pop-up) and Approve UPI payment (pop-up). App screens 21 – 23. */
export function Payment() {
  const { t, lang } = useT();
  const router = useRouter();
  const { ready } = useAccess('main');
  const checkout = useCheckout();
  const holdSeconds = useHoldSeconds();
  const hold = useBooking((s) => s.hold);
  const guardian = useBooking((s) => s.guardian);
  const setFailure = useBooking((s) => s.setFailure);
  const release = useBooking((s) => s.release);
  const now = useNow(60_000);

  const [method, setMethod] = useState<PayMethod>('upi');
  const [upi, setUpi] = useState('');
  const [card, setCard] = useState<CardForm>({ number: '', expiry: '', cvv: '', name: '' });
  const [bank, setBank] = useState('');
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [couponOpen, setCouponOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [stage, setStage] = useState<'idle' | 'upi' | 'processing' | 'saving' | 'done'>('idle');

  async function finish(result: 'ok' | 'declined' | 'upiDeclined' | 'upiTimeout') {
    if (!checkout) return;
    // §5.2 step 10: paid after the hold ran out → in the real system the payment is refunded in full; here it just fails.
    if (result !== 'ok' || (useBooking.getState().hold?.expiresAt ?? 0) <= Date.now()) {
      setFailure({ reason: result === 'ok' ? 'declined' : result, ref: `${newPaymentId()} · ${result === 'upiTimeout' ? 'TIMEOUT' : 'BAD_REQUEST'}`, amount: checkout.payable });
      setStage('idle');
      router.push('/book/pay/failed');
      return;
    }
    const methodLabel = method === 'upi' ? upi.trim() : method === 'card' ? `•••• ${card.number.replace(/\D/g, '').slice(-4)}` : bank;
    const { hold: h, items, quote: q } = checkout;
    setStage('saving');
    const placed = await placeBooking({
      uid: checkout.uid,
      venueId: h.venueId,
      sport: h.sport,
      court: h.court,
      date: h.date,
      startHour: h.startHour,
      hours: h.hours,
      players: checkout.players,
      equipment: items.map((i) => ({ id: i.item.id, qty: i.qty, price: i.item.price })),
      pricePerHour: Math.round(q.court / 100 / h.hours),
      courtTotal: q.court,
      equipmentTotal: q.equipment,
      gst: q.gst,
      total: q.total,
      coupon: checkout.coupon ? { code: checkout.coupon.code, discount: checkout.discount } : null,
      paid: checkout.payable,
      method,
      methodLabel,
      ...(guardian ? { guardian } : {}),
    });
    if ('problem' in placed) {
      // TODO(payments): with Razorpay the captured payment is refunded in full here (§5.2 step 10).
      setFailure({ reason: placed.problem, ref: `${newPaymentId()} · ${placed.problem.toUpperCase()}`, amount: checkout.payable });
      setStage('idle');
      router.push('/book/pay/failed');
      return;
    }
    setStage('done');
    release();
    router.replace(`/booking/${placed.booking.id}/confirmed`);
  }

  // Card and net banking: the mock gateway answers after a moment.
  const onGatewayAnswer = useEffectEvent(() => void finish(card.number.replace(/\D/g, '') === DECLINED_CARD ? 'declined' : 'ok'));
  useEffect(() => {
    if (stage !== 'processing') return;
    const id = setTimeout(onGatewayAnswer, 1500);
    return () => clearTimeout(id);
  }, [stage]);

  if (!ready) return null;
  if (stage === 'done' || stage === 'saving') return <Waiting text={t('web.pay.confirming')} />;
  if (!checkout || !hold) {
    return (
      <Empty title={t('web.pay.noHoldTitle')} body={t('web.pay.noHoldBody')}>
        <ButtonLink href="/search">{t('web.pay.findSlot')}</ButtonLink>
      </Empty>
    );
  }
  const again = bookHref(checkout.venue.id, checkout.sport.code, hold.date);
  if (holdSeconds === 0) {
    return (
      <Empty title={t('book.holdExpiredTitle')} body={t('book.holdExpiredBody', { minutes: 10 })} icon="clock">
        <ButtonLink href={again}>{t('web.pay.pickAgain')}</ButtonLink>
      </Empty>
    );
  }

  const pay = () => {
    const found = validate(method, upi, card, bank, agree, now);
    setErrors(found);
    if (Object.keys(found).length) return;
    setStage(method === 'upi' ? 'upi' : 'processing');
  };

  const err = (k: keyof Errors) => (errors[k] ? t(errors[k]!) : undefined);
  const clearErr = (k: keyof Errors) => errors[k] && setErrors((e) => ({ ...e, [k]: undefined }));
  const title = bookingTitle(hold, t);
  const venueName = lang === 'ta' ? checkout.venue.nameTa : checkout.venue.nameEn;

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-5 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href={again} className="inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
            <Icon name="left" size={15} /> {t('web.pay.backToSlots')}
          </Link>
          <p className="mt-1 text-[13px] text-muted">
            {venueName} · {t(`sports.${hold.sport}`)}
          </p>
          <h1 className="text-2xl font-extrabold break-words sm:text-[28px]">{t('web.pay.title')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Stepper step={2} />
          {holdSeconds !== null && <HoldPill seconds={holdSeconds} />}
        </div>
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="p-5 md:p-6">
            <h2 className="text-lg font-bold">{t('web.pay.method')}</h2>
            <div role="radiogroup" aria-label={t('web.pay.method')} className="mt-3 flex flex-col gap-3">
              <MethodOption value="upi" current={method} onSelect={setMethod} icon="upi" title={t('web.pay.upi')} sub={t('web.pay.upiSub')}>
                <Field label={t('web.pay.upiId')} error={err('upi')}>
                  {(id, describedBy) => (
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={!!errors.upi}
                      value={upi}
                      onChange={(e) => {
                        setUpi(e.target.value);
                        clearErr('upi');
                      }}
                      placeholder="name@okaxis"
                      autoComplete="off"
                      className={inputClass(!!errors.upi)}
                    />
                  )}
                </Field>
              </MethodOption>
              <MethodOption value="card" current={method} onSelect={setMethod} icon="card" title={t('web.pay.card')} sub={t('web.pay.cardSub')}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label={t('web.pay.cardNumber')} error={err('number')}>
                      {(id, d) => (
                        <input
                          id={id}
                          aria-describedby={d}
                          aria-invalid={!!errors.number}
                          inputMode="numeric"
                          autoComplete="cc-number"
                          value={card.number}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                            setCard((c) => ({ ...c, number: digits.replace(/(\d{4})(?=\d)/g, '$1 ') }));
                            clearErr('number');
                          }}
                          placeholder="1234 5678 9012 3456"
                          className={inputClass(!!errors.number)}
                        />
                      )}
                    </Field>
                  </div>
                  <Field label={t('web.pay.expiry')} error={err('expiry')}>
                    {(id, d) => (
                      <input
                        id={id}
                        aria-describedby={d}
                        aria-invalid={!!errors.expiry}
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        value={card.expiry}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                          setCard((c) => ({ ...c, expiry: digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits }));
                          clearErr('expiry');
                        }}
                        placeholder="MM/YY"
                        className={inputClass(!!errors.expiry)}
                      />
                    )}
                  </Field>
                  <Field label={t('web.pay.cvv')} error={err('cvv')}>
                    {(id, d) => (
                      <input
                        id={id}
                        aria-describedby={d}
                        aria-invalid={!!errors.cvv}
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        type="password"
                        value={card.cvv}
                        onChange={(e) => {
                          setCard((c) => ({ ...c, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }));
                          clearErr('cvv');
                        }}
                        placeholder="•••"
                        className={inputClass(!!errors.cvv)}
                      />
                    )}
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label={t('web.pay.cardName')} error={err('name')}>
                      {(id, d) => (
                        <input
                          id={id}
                          aria-describedby={d}
                          aria-invalid={!!errors.name}
                          autoComplete="cc-name"
                          value={card.name}
                          onChange={(e) => {
                            setCard((c) => ({ ...c, name: e.target.value }));
                            clearErr('name');
                          }}
                          className={inputClass(!!errors.name)}
                        />
                      )}
                    </Field>
                  </div>
                </div>
              </MethodOption>
              <MethodOption value="netbanking" current={method} onSelect={setMethod} icon="bank" title={t('web.pay.netbanking')} sub={t('web.pay.netbankingSub')}>
                <Field label={t('web.pay.bank')} error={err('bank')}>
                  {(id, d) => (
                    <select
                      id={id}
                      aria-describedby={d}
                      aria-invalid={!!errors.bank}
                      value={bank}
                      onChange={(e) => {
                        setBank(e.target.value);
                        clearErr('bank');
                      }}
                      className={inputClass(!!errors.bank)}
                    >
                      <option value="">{t('web.pay.chooseBank')}</option>
                      {BANKS.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  )}
                </Field>
              </MethodOption>
            </div>
            <p className="mt-4 rounded-lg bg-bg3 px-3 py-2 text-[13px] text-muted">{t('web.pay.demoNote')}</p>
          </Card>

          <Card className="flex items-center gap-3 px-5 py-4">
            <Icon name="tag" size={22} className={checkout.coupon ? 'text-success' : 'text-primary'} />
            <div className="min-w-0 flex-1">
              {checkout.coupon ? (
                <>
                  <p className="font-bold">{t('web.pay.couponApplied', { code: checkout.coupon.code })}</p>
                  <p className="text-[13px] font-semibold text-success">{t('web.pay.saved', { amount: formatRupees(checkout.discount) })}</p>
                </>
              ) : (
                <>
                  <p className="font-bold">{t('web.pay.applyCoupon')}</p>
                  <p className="text-[13px] text-muted">{t('web.pay.couponHint')}</p>
                </>
              )}
            </div>
            <button type="button" onClick={() => setCouponOpen(true)} className="font-bold text-primary hover:underline">
              {checkout.coupon ? t('web.pay.change') : t('web.pay.viewOffers')}
            </button>
          </Card>

          <div>
            <label className="flex items-start gap-3 text-[15px] text-muted">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => {
                  setAgree(e.target.checked);
                  clearErr('agree');
                }}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span>
                {t('web.pay.agreeStart')}{' '}
                <button type="button" onClick={() => setPolicyOpen(true)} className="font-bold text-ink underline-offset-2 hover:underline">
                  {t('web.pay.policy')}
                </button>
                .
              </span>
            </label>
            <FieldError>{err('agree')}</FieldError>
          </div>
        </div>

        <OrderCard checkout={checkout} title={title} when={bookingWhen(hold, t, lang)} venueName={venueName}>
          <Button size="lg" className="mt-2 w-full" onClick={pay} disabled={stage !== 'idle'}>
            <Icon name="lock" size={18} />
            {stage === 'processing' ? t('web.pay.processing') : t('web.pay.pay', { amount: formatRupees(checkout.payable) })}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-[12px] text-muted">
            <Icon name="lock" size={13} /> {t('web.pay.secured')}
          </p>
        </OrderCard>
      </div>

      {couponOpen && <CouponDialog checkout={checkout} onClose={() => setCouponOpen(false)} />}
      {policyOpen && (
        <Modal title={t('web.pay.policyTitle')} onClose={() => setPolicyOpen(false)}>
          <CancellationTable />
          <p className="mt-3 text-[13px] text-muted">{t('web.pay.policyNote')}</p>
          <Button className="mt-5 w-full" onClick={() => setPolicyOpen(false)}>
            {t('web.book.ok')}
          </Button>
        </Modal>
      )}
      {stage === 'upi' && (
        <UpiDialog
          upi={upi.trim()}
          amount={checkout.payable}
          payee={venueName}
          booking={`${title} · ${bookingWhen(hold, t, lang)}`}
          onResult={(r) => void finish(r)}
          onCancel={() => setStage('idle')}
        />
      )}
    </div>
  );
}

function MethodOption({
  value,
  current,
  onSelect,
  icon,
  title,
  sub,
  children,
}: {
  value: PayMethod;
  current: PayMethod;
  onSelect: (m: PayMethod) => void;
  icon: IconName;
  title: string;
  sub: string;
  children: ReactNode;
}) {
  const on = value === current;
  return (
    <div className={`rounded-2xl border ${on ? 'border-primary bg-primary50/60 ring-1 ring-primary' : 'border-line'}`}>
      <button type="button" role="radio" aria-checked={on} onClick={() => onSelect(value)} className="flex w-full items-center gap-4 p-4 text-left">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white">
          <Icon name={icon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{title}</span>
          <span className="block text-[13px] text-muted">{sub}</span>
        </span>
        <span className={`size-5 shrink-0 rounded-full border-[1.5px] ${on ? 'border-[6px] border-primary' : 'border-line2'}`} />
      </button>
      {on && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

export function OrderCard({ checkout, title, when, venueName, children }: { checkout: Checkout; title: string; when: string; venueName: string; children?: ReactNode }) {
  const { t, lang } = useT();
  const { quote: q, items, hold } = checkout;
  const itemsText = items.map((i) => `${i.qty > 1 ? `${i.qty} × ` : ''}${lang === 'ta' ? i.item.nameTa : i.item.nameEn}`).join(' + ');
  const lines: SummaryLine[] = [
    { label: t('book.courtLine', { unit: t(`book.unitTitle_${hold.sport}`), price: checkout.sport.price, count: hold.hours }), value: q.court },
    ...(q.equipment ? [{ label: `${t('book.equipmentLine')} · ${itemsText}`, value: q.equipment }] : []),
    { label: t('book.gst', { pct: 18 }), value: q.gst },
    { label: t('web.pay.subtotal'), value: q.total, tone: 'strong' as const },
    ...(checkout.coupon ? [{ label: t('web.pay.couponLine', { code: checkout.coupon.code }), value: -checkout.discount, tone: 'success' as const }] : []),
  ];
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5 md:p-6 lg:sticky lg:top-[88px]">
      <div className="flex items-center gap-3">
        <SportBadge />
        <div className="min-w-0">
          <p className="font-bold">{title}</p>
          <p className="text-[13px] text-muted">{when}</p>
        </div>
      </div>
      <p className="text-[13px] text-muted">
        {venueName} · {t('web.pay.players', { count: checkout.players })}
      </p>
      <div className="h-px bg-line" />
      <PriceLines lines={lines} totalLabel={t('web.pay.payable')} total={checkout.payable} />
      {children}
    </Card>
  );
}

function CouponDialog({ checkout, onClose }: { checkout: Checkout; onClose: () => void }) {
  const { t } = useT();
  const text = useCouponText();
  const setCoupon = useBooking((s) => s.setCoupon);
  const [code, setCode] = useState(checkout.coupon?.code ?? '');
  const [error, setError] = useState<string | null>(null);

  const apply = (raw: string) => {
    const c = findCoupon(raw);
    const problem = couponProblem(c, checkout.couponCtx);
    if (problem) return setError(text.problem(problem, c));
    setCoupon(c!.code);
    onClose();
  };

  return (
    <Modal title={t('web.pay.applyCoupon')} onClose={onClose}>
      <form
        className="mt-1 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          apply(code);
        }}
      >
        <input
          aria-label={t('web.pay.couponCode')}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError(null);
          }}
          placeholder={t('web.pay.couponCode')}
          className={`${inputClass(!!error)} font-semibold tracking-wide`}
        />
        <Button type="submit">{t('web.pay.apply')}</Button>
      </form>
      <FieldError>{error ?? undefined}</FieldError>
      <h3 className="mt-5 font-bold">{t('web.pay.offers')}</h3>
      <ul className="mt-2 flex flex-col gap-2.5">
        {COUPONS.filter((c) => couponProblem(c, checkout.couponCtx) !== 'expired').map((c) => {
          const problem = couponProblem(c, checkout.couponCtx);
          const applied = checkout.coupon?.code === c.code;
          return (
            <li key={c.code} className={`flex items-center gap-3 rounded-xl border p-3.5 ${applied ? 'border-primary200 bg-primary50' : 'border-line'}`}>
              <span className="rounded-lg border border-dashed border-primary px-2 py-1 text-[13px] font-bold text-primary">{c.code}</span>
              <div className="min-w-0 flex-1">
                <p className={`font-bold ${problem ? 'text-muted' : ''}`}>{text.title(c)}</p>
                <p className="text-[12px] text-muted">
                  {problem ? text.problem(problem, c) : text.terms(c)}
                  {!problem && ` · ${t('web.pay.youSave', { amount: formatRupees(couponDiscount(c, checkout.quote.court)) })}`}
                </p>
              </div>
              {applied ? (
                <Pill tone="success">{t('web.pay.applied')}</Pill>
              ) : problem ? (
                <Pill>{t('web.pay.notEligible')}</Pill>
              ) : (
                <Button size="sm" variant="soft" onClick={() => apply(c.code)}>
                  {t('web.pay.apply')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center justify-between text-[12px] text-muted">
        <span>{t('web.pay.oneCoupon')}</span>
        {checkout.coupon && (
          <button
            type="button"
            className="font-bold text-error hover:underline"
            onClick={() => {
              setCoupon(null);
              onClose();
            }}
          >
            {t('web.pay.removeCoupon')}
          </button>
        )}
      </div>
    </Modal>
  );
}

/** Web page 14: waiting while the player approves the collect request in their UPI app. */
function UpiDialog({
  upi,
  amount,
  payee,
  booking,
  onResult,
  onCancel,
}: {
  upi: string;
  amount: number;
  payee: string;
  booking: string;
  onResult: (r: 'ok' | 'upiDeclined' | 'upiTimeout') => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  const [startedAt] = useState(() => Date.now());
  const now = useNow(1000);
  const left = Math.max(0, UPI_REQUEST_SECONDS - Math.floor((now.getTime() - startedAt) / 1000));

  // Mock: the request is approved (or declined for "fail…" IDs) after a few seconds.
  const answer = useEffectEvent((r: 'ok' | 'upiDeclined' | 'upiTimeout') => onResult(r));
  useEffect(() => {
    const id = setTimeout(() => answer(upi.toLowerCase().startsWith('fail') ? 'upiDeclined' : 'ok'), MOCK_APPROVE_MS);
    return () => clearTimeout(id);
  }, [upi]);
  useEffect(() => {
    if (left === 0) answer('upiTimeout');
  }, [left]);

  return (
    <Modal title={t('web.pay.upiTitle')} onClose={onCancel}>
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="size-20 animate-spin rounded-full border-[6px] border-primary50 border-t-primary" aria-hidden />
        <p className="text-muted">{t('web.pay.upiBody', { amount: formatRupees(amount), upi })}</p>
        <HoldPill seconds={left} label={t('web.pay.upiExpires', { time: formatCountdown(left) })} />
        <div className="w-full rounded-xl border border-line p-3.5 text-left text-[13px]">
          <div className="flex justify-between gap-3">
            <span className="text-muted">{t('web.pay.payingTo')}</span>
            <b className="text-right">PlayArena · {payee}</b>
          </div>
          <div className="mt-1.5 flex justify-between gap-3">
            <span className="text-muted">{t('web.pay.booking')}</span>
            <b className="text-right">{booking}</b>
          </div>
        </div>
        <p className="text-[13px] text-muted">{t('web.pay.dontClose')}</p>
        <button type="button" onClick={onCancel} className="font-bold text-primary hover:underline">
          {t('web.pay.cancelUpi')}
        </button>
      </div>
    </Modal>
  );
}
