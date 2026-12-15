import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { useAdminWrites, useAreas, useRules, type BookingRules } from '@/features/admin/api';
import { AdminPage, adminStyles, Badge, Label, Loading, Stepper, showFailure } from '@/features/admin/ui';
import { colors } from '@/theme/tokens';

const CHARGES = [0, 10, 20, 25, 50, 75, 100];
type Editable = Omit<BookingRules, 'location_id'>;
const DEFAULTS: Editable = { advance_days: 14, max_hours_per_day: 3, hold_minutes: 10, early_charge_pct: 10, late_charge_pct: 50, allow_transfer: false, boxing_guardian: true };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Screen 46 — Booking rules, for one area at a time. */
export default function Rules() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const areas = useAreas();
  const [area, setArea] = useState<string | undefined>();
  const current = area ?? areas.data?.[0]?.id;
  const rules = useRules(current);
  const { saveRules } = useAdminWrites();
  const [edits, setEdits] = useState<Partial<Editable>>({});
  const [busy, setBusy] = useState(false);
  // What is saved, with the changes made on this screen on top.
  const draft: Editable = { ...DEFAULTS, ...rules.data, ...edits };
  const set = <K extends keyof Editable>(key: K, value: Editable[K]) => setEdits((e) => ({ ...e, [key]: value }));
  const name = areas.data?.find((a) => a.id === current);

  const toggle = (key: 'allow_transfer' | 'boxing_guardian', label: string) => (
    <View style={adminStyles.row}>
      <AppText variant="bodyLg" style={adminStyles.flex}>
        {label}
      </AppText>
      <Switch value={draft[key]} onValueChange={(on) => set(key, on)} accessibilityLabel={label} trackColor={{ false: colors.line2, true: colors.primary }} thumbColor={colors.white} />
    </View>
  );
  const charge = (key: 'early_charge_pct' | 'late_charge_pct', label: string) => (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <View style={adminStyles.wrap}>
        {CHARGES.map((c) => (
          <Chip key={c} label={`${c}%`} selected={draft[key] === c} onPress={() => set(key, c)} />
        ))}
      </View>
    </View>
  );

  return (
    <AdminPage
      title={t('admin.rules')}
      subtitle={name ? t('admin.allVenuesIn', { area: ta ? name.name_ta : name.name_en }) : undefined}
      footer={
        <Button
          label={t('admin.saveRules')}
          loading={busy}
          disabled={!current || !rules.isSuccess}
          onPress={() => {
            setBusy(true);
            saveRules(current!, draft).then(undefined, showFailure(t('admin.saveFailed'))).finally(() => setBusy(false));
          }}
        />
      }
    >
      {(areas.data?.length ?? 0) > 1 ? (
        <View style={adminStyles.wrap}>
          {areas.data!.map((a) => (
            <Chip key={a.id} label={ta ? a.name_ta : a.name_en} selected={a.id === current} onPress={() => {
                setArea(a.id);
                setEdits({});
              }} />
          ))}
        </View>
      ) : null}
      {!rules.isSuccess ? (
        <Loading error={rules.error ?? areas.error} retry={() => void rules.refetch()} />
      ) : (
        <>
          <AppText variant="body" weight="bold" color={colors.muted}>
            {t('admin.limits')}
          </AppText>
          <View style={adminStyles.card}>
            <Stepper label={t('admin.advanceDays')} value={t('admin.daysAhead', { count: draft.advance_days })} onMinus={() => set('advance_days', clamp(draft.advance_days - 1, 1, 60))} onPlus={() => set('advance_days', clamp(draft.advance_days + 1, 1, 60))} />
            <Stepper label={t('admin.maxHours')} value={t('admin.hoursCount', { count: draft.max_hours_per_day })} onMinus={() => set('max_hours_per_day', clamp(draft.max_hours_per_day - 1, 1, 12))} onPlus={() => set('max_hours_per_day', clamp(draft.max_hours_per_day + 1, 1, 12))} />
            <Stepper label={t('admin.holdMinutes')} value={t('admin.minutesCount', { count: draft.hold_minutes })} onMinus={() => set('hold_minutes', clamp(draft.hold_minutes - 1, 5, 30))} onPlus={() => set('hold_minutes', clamp(draft.hold_minutes + 1, 5, 30))} />
          </View>
          <AppText variant="body" weight="bold" color={colors.muted}>
            {t('admin.cancellation')}
          </AppText>
          <View style={adminStyles.card}>
            {charge('early_charge_pct', t('admin.charge24'))}
            {charge('late_charge_pct', t('admin.charge6'))}
            <View style={adminStyles.row}>
              <AppText variant="bodyLg" style={adminStyles.flex}>
                {t('admin.lessThan6')}
              </AppText>
              <Badge tone="plain" label={t('venueDetail.notAllowed')} />
            </View>
            <View style={adminStyles.row}>
              <AppText variant="bodyLg" style={adminStyles.flex}>
                {t('admin.facility')}
              </AppText>
              <Badge tone="success" label={t('admin.fullRefund')} />
            </View>
          </View>
          <AppText variant="body" weight="bold" color={colors.muted}>
            {t('admin.other')}
          </AppText>
          <View style={adminStyles.card}>
            {toggle('allow_transfer', t('admin.allowTransfer'))}
            {toggle('boxing_guardian', t('admin.guardian'))}
          </View>
        </>
      )}
    </AdminPage>
  );
}
