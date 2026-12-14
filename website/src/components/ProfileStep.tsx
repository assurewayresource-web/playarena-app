'use client';

import type { ReactNode } from 'react';

import { useT } from '@/i18n';

import { Card } from './ui';

const STEPS = 2;

/** Card with "Step n of 2" and the two-segment progress bar (owner decision: Create profile is 2 steps). */
export function ProfileStep({ step, title, subtitle, children, wide }: { step: 1 | 2; title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  const { t } = useT();
  return (
    <div className="flex justify-center px-4 py-10">
      <Card className={`w-full p-6 sm:p-9 ${wide ? 'max-w-[820px]' : 'max-w-[620px]'}`}>
        <p className="text-[13px] font-semibold text-muted">{t('profile.step', { n: step, total: STEPS })}</p>
        <div className="mt-2 flex gap-2" aria-hidden="true">
          {Array.from({ length: STEPS }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-primary' : 'bg-line'}`} />
          ))}
        </div>
        <h1 className="mt-5 text-[28px] font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
        <div className="mt-5">{children}</div>
      </Card>
    </div>
  );
}
