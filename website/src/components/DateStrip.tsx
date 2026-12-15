'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { dateKey, dayFrom } from '@/lib/venues/availability';
import { RULES } from '@/lib/venues/rules';

import { Chip } from './ui';

/** Today / Tomorrow / Wed 16 … chips for the 14-day window; the first 7 show until "More dates". */
export function DateChips({ now, value, onChange }: { now: Date; value: number; onChange: (offset: number) => void }) {
  const { t } = useT();
  const [all, setAll] = useState(value >= 7);
  const count = all ? RULES.advanceDays : 7;
  return (
    <div role="radiogroup" aria-label={t('book.date')} className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
      {Array.from({ length: count }, (_, i) => {
        const d = dayFrom(now, i);
        const label = i === 0 ? t('sport.today') : i === 1 ? t('sport.tomorrow') : `${t(`sport.wd${d.getDay()}`)} ${d.getDate()}`;
        return (
          <Chip key={dateKey(d)} role="radio" aria-checked={value === i} aria-pressed={undefined} selected={value === i} onClick={() => onChange(i)}>
            {label}
          </Chip>
        );
      })}
      {!all && (
        <Chip onClick={() => setAll(true)}>{t('sport.moreDates')}</Chip>
      )}
    </div>
  );
}
