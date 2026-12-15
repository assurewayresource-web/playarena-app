'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { RulesRow } from '@/lib/backend/types';
import { LAUNCH_LOCATION_ID } from '@/lib/location/catalog';

import { Icon } from '../../Icon';
import { inputClass } from '../../Overlay';
import { Button, Pill } from '../../ui';
import { AdminTitle, ErrorNote, LoadState, Panel, useAction, useAdminData } from '../kit';
import { areaLabel } from '../shared';

type Editable = Omit<RulesRow, 'location_id'>;
const DEFAULTS: Editable = { advance_days: 14, max_hours_per_day: 3, hold_minutes: 10, early_charge_pct: 10, late_charge_pct: 50, allow_transfer: false, boxing_guardian: true };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Web page 34 — Booking rules (app screen 46): per area, used by every venue in it. Also the admin PIN. */
export function RulesPage() {
  const { t, lang } = useT();
  const [area, setArea] = useState(LAUNCH_LOCATION_ID);
  const areas = useAdminData(() => backend.adminLocations(), []);
  const rules = useAdminData(() => backend.adminRules(area), [area]);

  return (
    <>
      <AdminTitle
        title={t('admin.rules')}
        sub={areas.data ? t('admin.allVenuesIn', { area: areaLabel(areas.data.find((a) => a.id === area) ?? { name_en: area, name_ta: area }, lang) }) : undefined}
        actions={
          areas.data && (
            <select aria-label={t('admin.location')} value={area} onChange={(e) => setArea(e.target.value)} className="h-10 rounded-full border border-line2 bg-white px-4 text-[13px] font-semibold">
              {areas.data.map((a) => (
                <option key={a.id} value={a.id}>
                  {areaLabel(a, lang)}
                </option>
              ))}
            </select>
          )
        }
      />
      <LoadState loaded={rules}>{() => <RulesForm key={area} area={area} saved={rules.data ?? null} />}</LoadState>
    </>
  );
}

function RulesForm({ area, saved }: { area: string; saved: RulesRow | null }) {
  const { t } = useT();
  const start: Editable = saved ? { ...saved } : DEFAULTS;
  const [draft, setDraft] = useState<Editable>(start);
  const [savedOk, setSavedOk] = useState(false);
  const act = useAction();
  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => {
    setSavedOk(false);
    setDraft({ ...draft, [k]: v });
  };
  const changed = JSON.stringify({ ...start, location_id: undefined }) !== JSON.stringify({ ...draft, location_id: undefined });

  const stepper = (label: string, hint: string, key: 'advance_days' | 'max_hours_per_day' | 'hold_minutes', text: string, lo: number, hi: number) => (
    <li className="flex items-center gap-2 py-3 sm:gap-3">
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{label}</span>
        <span className="block text-[12px] text-muted">{hint}</span>
      </span>
      <button
        type="button"
        aria-label={`${label} −`}
        disabled={draft[key] <= lo}
        onClick={() => set(key, clamp(draft[key] - 1, lo, hi))}
        className="flex size-8 items-center justify-center rounded-full bg-bg2 disabled:opacity-40"
      >
        <Icon name="minus" size={16} />
      </button>
      <span className="w-20 shrink-0 text-center font-extrabold sm:w-24" aria-live="polite">
        {text}
      </span>
      <button
        type="button"
        aria-label={`${label} +`}
        disabled={draft[key] >= hi}
        onClick={() => set(key, clamp(draft[key] + 1, lo, hi))}
        className="flex size-8 items-center justify-center rounded-full bg-primary50 text-primary disabled:opacity-40"
      >
        <Icon name="plus" size={16} />
      </button>
    </li>
  );
  const charge = (key: 'early_charge_pct' | 'late_charge_pct', label: string) => (
    <li className="flex items-center gap-3 py-3">
      <span className="flex-1">{label}</span>
      <span className="relative">
        <input
          inputMode="numeric"
          aria-label={label}
          value={draft[key]}
          maxLength={3}
          onChange={(e) => set(key, clamp(Number(e.target.value.replace(/\D/g, '') || 0), 0, 100))}
          className={`${inputClass(false)} h-10 w-24 pr-7 font-bold`}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-muted">%</span>
      </span>
    </li>
  );

  return (
    <>
      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Panel title={t('admin.limits')}>
          <ul className="divide-y divide-line">
            {stepper(t('admin.advanceDays'), t('web.admin.advanceHint'), 'advance_days', t('admin.daysAhead', { count: draft.advance_days }), 1, 60)}
            {stepper(t('admin.maxHours'), t('web.admin.maxHoursHint'), 'max_hours_per_day', t('admin.hoursCount', { count: draft.max_hours_per_day }), 1, 12)}
            {stepper(t('admin.holdMinutes'), t('web.admin.holdHint'), 'hold_minutes', t('admin.minutesCount', { count: draft.hold_minutes }), 5, 30)}
          </ul>
        </Panel>
        <Panel title={t('admin.cancellation')}>
          <ul className="divide-y divide-line">
            {charge('early_charge_pct', t('admin.charge24'))}
            {charge('late_charge_pct', t('admin.charge6'))}
            <li className="flex items-center gap-3 py-3">
              <span className="flex-1">{t('admin.lessThan6')}</span>
              <Pill>{t('venueDetail.notAllowed')}</Pill>
            </li>
            <li className="flex items-center gap-3 py-3">
              <span className="flex-1">
                <span className="block font-bold">{t('admin.facility')}</span>
                <span className="block text-[12px] text-muted">{t('web.admin.facilityHint')}</span>
              </span>
              <Pill tone="success">{t('admin.fullRefund')}</Pill>
            </li>
          </ul>
        </Panel>
      </div>
      <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
      <div className="mb-6 flex items-center justify-end gap-3">
        {savedOk && <span className="text-[14px] font-semibold text-success">{t('web.admin.saved')}</span>}
        <Button
          disabled={!changed || act.busy}
          onClick={async () => {
            const r = await act.run(() => backend.saveRules({ ...draft, location_id: area }).then(() => true));
            if (r) setSavedOk(true);
          }}
        >
          {t('admin.saveChanges')}
        </Button>
      </div>
    </>
  );
}
