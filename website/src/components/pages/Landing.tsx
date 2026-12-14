'use client';

import Image from 'next/image';
import Link from 'next/link';

import { useT } from '@/i18n';
import { formatRupees, quote } from '@/lib/booking/pricing';
import { slotRange } from '@/lib/format';
import { SPORT_CODES } from '@/lib/profile';

import { Icon, type IconName } from '../Icon';
import { Logo, SiteHeader } from '../SiteHeader';
import { ButtonLink } from '../ui';

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'grid', title: 'web.landing.step1Title', body: 'web.landing.step1Body' },
  { icon: 'clock', title: 'web.landing.step2Title', body: 'web.landing.step2Body' },
  { icon: 'ticket', title: 'web.landing.step3Title', body: 'web.landing.step3Body' },
];

export function Landing() {
  const { t, lang } = useT();
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-[1280px] items-center gap-12 px-4 pb-16 pt-10 md:px-8 lg:grid-cols-[1fr_minmax(0,600px)] lg:pt-16">
          <div className="flex flex-col gap-5">
            <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-primary50 px-3 py-1.5 text-[13px] font-semibold text-primary">
              <Icon name="pin" size={14} />
              {t('web.landing.badge', { area: t('brand.location'), city: t('brand.city') })}
            </span>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[52px]">
              {t('web.landing.titleA')} <span className="text-primary">{t('web.landing.titleB')}</span>
            </h1>
            <p className="max-w-[540px] text-lg leading-relaxed text-muted">{t('web.landing.subtitle')}</p>
            <div className="mt-1 flex flex-wrap gap-3">
              <ButtonLink href="/signin" size="lg">
                {t('web.landing.findCourt')} <Icon name="right" size={18} />
              </ButtonLink>
              <ButtonLink href="/signin" size="lg" variant="outline">
                {t('web.landing.haveAccount')}
              </ButtonLink>
            </div>
            <ul className="mt-2 flex flex-wrap gap-2" aria-label="Sports">
              {SPORT_CODES.map((code) => (
                <li key={code} className="rounded-full border border-line2 px-3.5 py-1.5 text-[13px] font-semibold">
                  {t(`sports.${code}`)}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <Image
              src="/images/welcome-hero.jpg"
              alt=""
              width={1200}
              height={860}
              priority
              sizes="(min-width: 1024px) 600px, 100vw"
              className="aspect-[600/430] w-full rounded-[22px] object-cover"
            />
            <div className="absolute -bottom-6 left-4 flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-lg lg:-left-10">
              <span className="flex size-11 items-center justify-center rounded-xl bg-primary50 text-primary">
                <Icon name="calendar" />
              </span>
              <div>
                <div className="font-bold">
                  {t('web.landing.sampleTitle', { sport: t('sports.table_tennis'), unit: t('venueDetail.unit_table_tennis', { n: 1 }) })}
                </div>
                <div className="text-[13px] text-muted">
                  {t('web.landing.sampleBody', { time: slotRange(18), price: formatRupees(quote(100, 1).total) })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-bg3">
          <div className="mx-auto max-w-[1280px] px-4 py-12 md:px-8">
            <h2 className="text-2xl font-extrabold">{t('web.landing.howTitle')}</h2>
            <ol className="mt-5 grid gap-5 md:grid-cols-3">
              {STEPS.map((s) => (
                <li key={s.title} className="flex gap-4 rounded-2xl border border-line bg-white p-5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary50 text-primary">
                    <Icon name={s.icon} />
                  </span>
                  <div>
                    <h3 className="font-bold">{t(s.title)}</h3>
                    <p className="mt-1 leading-relaxed text-muted">{t(s.body)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <ul className="mt-6 flex flex-wrap gap-x-7 gap-y-3 font-semibold text-muted">
              {['web.landing.why1', 'web.landing.why2', 'web.landing.why3'].map((k) => (
                <li key={k} className="flex items-center gap-2">
                  <Icon name="check" size={18} strokeWidth={2.4} className="text-success" />
                  {t(k)}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted md:px-8">
          <Logo />
          <span lang={lang}>
            {t('brand.location')} · {t('brand.city')} · {t('brand.govEn')}
          </span>
          <nav aria-label={t('web.legal.footer')} className="flex gap-5 font-semibold">
            <Link href="/legal/terms" className="hover:text-ink">
              {t('web.legal.termsTitle')}
            </Link>
            <Link href="/legal/privacy" className="hover:text-ink">
              {t('web.legal.privacyTitle')}
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
