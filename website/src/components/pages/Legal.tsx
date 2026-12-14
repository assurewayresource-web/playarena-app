'use client';

import { useT } from '@/i18n';

import { SiteHeader } from '../SiteHeader';

const SECTIONS = {
  terms: ['booking', 'payment', 'cancellation', 'venue', 'conduct', 'changes'],
  privacy: ['collect', 'use', 'share', 'keep', 'rights', 'contact'],
} as const;

/**
 * Terms of use and Privacy policy. A plain-language summary of the rules the app already applies (§6).
 * TODO(owner): replace with the final legal text reviewed by the owner's counsel.
 */
export function LegalPage({ doc }: { doc: 'terms' | 'privacy' }) {
  const { t } = useT();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[760px] px-4 py-10 md:px-8">
        <h1 className="text-[32px] font-extrabold">{t(`web.legal.${doc}Title`)}</h1>
        <p className="mt-2 rounded-xl bg-warning-bg px-4 py-3 text-[14px] text-ink2">{t('web.legal.draft')}</p>
        {SECTIONS[doc].map((s) => (
          <section key={s} className="mt-7">
            <h2 className="text-lg font-bold">{t(`web.legal.${doc}.${s}.title`)}</h2>
            <p className="mt-2 leading-relaxed text-ink2">{t(`web.legal.${doc}.${s}.body`)}</p>
          </section>
        ))}
      </main>
    </>
  );
}
