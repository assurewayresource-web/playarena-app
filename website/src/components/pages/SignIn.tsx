'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';

import { richText, useT } from '@/i18n';
import { DEMO_ADMIN_EMAIL, FIREBASE_READY, LIVE } from '@/lib/backend/config';
import { useAccess } from '@/lib/access';
import { formatCountdown, formatE164, formatMobile, INDIAN_MOBILE, normalizeMobileInput, toE164 } from '@/lib/format';
import { AuthError, type AuthErrorCode, useSession } from '@/stores/session';

import { OTP_LENGTH, OtpBoxes } from '../OtpBoxes';
import { Field, inputClass, Modal } from '../Overlay';
import { Button, Card, FieldError } from '../ui';

const RESEND_SECONDS = 30;

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function PhoneStep() {
  const { t } = useT();
  const sendCode = useSession((s) => s.sendCode);
  const signInWithGoogle = useSession((s) => s.signInWithGoogle);
  // Back from Create profile: the number is already filled in.
  const [digits, setDigits] = useState(() => useSession.getState().lastPhone?.replace(/^\+91/, '') ?? '');
  const [busy, setBusy] = useState<'send' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demoGoogle, setDemoGoogle] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!INDIAN_MOBILE.test(digits)) return setError(t('signIn.invalidMobile'));
    setBusy('send');
    setError(null);
    try {
      await sendCode(toE164(digits));
    } catch (err) {
      setError(t(`errors.${err instanceof AuthError ? err.code : 'generic'}`));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{t('signIn.title')}</h1>
          <p className="mt-1 text-muted">{t('signIn.subtitle')}</p>
        </div>
        <div>
          <label htmlFor="mobile" className="mb-1.5 block text-[13px] font-semibold text-ink2">
            {t('signIn.mobileLabel')}
          </label>
          <div
            className={`flex h-[50px] items-center gap-2.5 rounded-xl border bg-white px-3.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary50 ${error ? 'border-error' : 'border-line2'}`}
          >
            <span className="font-semibold">+91</span>
            <span className="h-6 w-px bg-line2" />
            <input
              id="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              autoFocus
              placeholder={t('signIn.mobilePlaceholder')}
              value={formatMobile(digits)}
              onChange={(e) => {
                setDigits(normalizeMobileInput(e.target.value));
                setError(null);
              }}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? 'mobile-error' : undefined}
              className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-muted2"
            />
          </div>
          <FieldError id="mobile-error">{error}</FieldError>
        </div>
        <Button type="submit" disabled={busy !== null}>
          {busy === 'send' ? '…' : t('signIn.sendCode')}
        </Button>
        <div className="flex items-center gap-3 text-[13px] text-muted">
          <span className="h-px flex-1 bg-line" />
          {t('signIn.or')}
          <span className="h-px flex-1 bg-line" />
        </div>
        <Button
          variant="outline"
          disabled={busy !== null}
          onClick={async () => {
            if (!FIREBASE_READY && !LIVE) return setDemoGoogle(true);
            setBusy('google');
            setError(null);
            try {
              await signInWithGoogle();
            } catch (err) {
              setError(err instanceof AuthError && err.code === 'googleNotSetUp' ? t('web.auth.googleNotSetUp') : t('errors.generic'));
            } finally {
              setBusy(null);
            }
          }}
        >
          <GoogleG /> {t('signIn.google')}
        </Button>
        <p className="text-xs leading-relaxed text-muted">
          {richText(t('signIn.legal'), {
            terms: (c) => (
              <Link href="/legal/terms" target="_blank" className="font-semibold text-primary hover:underline">
                {c}
              </Link>
            ),
            privacy: (c) => (
              <Link href="/legal/privacy" target="_blank" className="font-semibold text-primary hover:underline">
                {c}
              </Link>
            ),
          })}
        </p>
      </form>
      {demoGoogle && (
        <DemoGoogle
          onClose={() => setDemoGoogle(false)}
          onSubmit={async (email) => {
            setDemoGoogle(false);
            setBusy('google');
            await signInWithGoogle(email);
            setBusy(null);
          }}
        />
      )}
    </>
  );
}

function CodeStep({ phone }: { phone: string }) {
  const { t } = useT();
  const confirmCode = useSession((s) => s.confirmCode);
  const sendCode = useSession((s) => s.sendCode);
  const cancelCode = useSession((s) => s.cancelCode);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [notice, setNotice] = useState(false);
  const [deadline, setDeadline] = useState(() => Date.now() + RESEND_SECONDS * 1000);
  const [now, setNow] = useState(() => Date.now());
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));

  useEffect(() => {
    if (remaining === 0) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [remaining]);

  const verify = async (value: string) => {
    if (value.length !== OTP_LENGTH || busy) return;
    setBusy(true);
    setError(null);
    try {
      await confirmCode(value); // success → useAccess('signin') moves on
    } catch (err) {
      setError(err instanceof AuthError ? err.code : 'generic');
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      await sendCode(phone);
      setDeadline(Date.now() + RESEND_SECONDS * 1000);
      setNow(Date.now());
      setNotice(true);
      setError(null);
    } catch (err) {
      setError(err instanceof AuthError ? err.code : 'generic');
    }
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void verify(code);
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <h1 className="text-2xl font-extrabold">{t('verify.title')}</h1>
        <p className="mt-1 text-muted">
          {richText(t('verify.sentTo', { phone: formatE164(phone) }), {
            b: (c) => <b className="text-ink">{c}</b>,
          })}{' '}
          ·{' '}
          <button type="button" onClick={cancelCode} className="font-semibold text-primary hover:underline">
            {t('verify.change')}
          </button>
        </p>
      </div>
      <OtpBoxes
        value={code}
        onChange={(v) => {
          setCode(v);
          setError(null);
          setNotice(false);
          if (v.length === OTP_LENGTH) void verify(v);
        }}
        label={t('verify.codeField')}
        digitLabel={(n) => t('verify.digit', { n })}
        invalid={Boolean(error)}
      />
      <FieldError>{error && t(`errors.${error}`)}</FieldError>
      {notice && !error && <p className="text-[13px] font-medium text-success">{t('verify.resent')}</p>}
      <div className="text-[13px] text-muted">
        {remaining > 0 ? (
          richText(t('verify.resendIn', { time: formatCountdown(remaining) }), {
            b: (c) => <b className="text-primary">{c}</b>,
          })
        ) : (
          <button type="button" onClick={resend} className="font-semibold text-primary hover:underline">
            {t('verify.resend')}
          </button>
        )}
      </div>
      <Button type="submit" disabled={code.length !== OTP_LENGTH || busy}>
        {busy ? '…' : t('verify.verify')}
      </Button>
      <p className="text-xs text-muted">{t('web.auth.demo')}</p>
    </form>
  );
}

export function SignIn() {
  const { t } = useT();
  const { ready } = useAccess('signin');
  const pendingPhone = useSession((s) => s.pendingPhone);
  if (!ready) return null;

  return (
    <div className="grid min-h-[calc(100dvh-68px)] lg:grid-cols-[minmax(0,620px)_1fr]">
      <div className="relative hidden lg:block">
        <Image src="/images/welcome-hero.jpg" alt="" fill priority sizes="620px" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-ink/75" />
        <div className="absolute bottom-12 left-12 max-w-[480px] text-white">
          <p className="text-[32px] font-extrabold leading-tight">{t('web.auth.heroTitle')}</p>
          <p className="mt-2.5 text-base opacity-85">
            {t('brand.location')} · {t('brand.city')}
          </p>
        </div>
      </div>
      <div className="flex min-w-0 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-[420px] p-5 min-[380px]:p-7 sm:p-8">{pendingPhone ? <CodeStep key={pendingPhone} phone={pendingPhone} /> : <PhoneStep />}</Card>
      </div>
    </div>
  );
}

/** Demo mode only (no Firebase keys): stands in for the Google account picker. */
function DemoGoogle({ onClose, onSubmit }: { onClose: () => void; onSubmit: (email: string) => void }) {
  const { t } = useT();
  const [email, setEmail] = useState('player@example.com');
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Modal title={t('web.auth.demoGoogleTitle')} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(email);
        }}
        className="flex flex-col gap-3"
      >
        <p className="text-[14px] text-ink2">{t('web.auth.demoGoogleBody', { admin: DEMO_ADMIN_EMAIL })}</p>
        <Field label={t('web.auth.email')}>
          {(id) => <input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass(!valid)} autoFocus />}
        </Field>
        <div className="flex flex-wrap gap-2">
          {['player@example.com', DEMO_ADMIN_EMAIL].map((x) => (
            <button key={x} type="button" onClick={() => setEmail(x)} className="rounded-full border border-line2 px-3 py-1 text-[13px] font-semibold hover:bg-bg2">
              {x}
            </button>
          ))}
        </div>
        <Button type="submit" disabled={!valid}>
          {t('web.auth.continue')}
        </Button>
      </form>
    </Modal>
  );
}
