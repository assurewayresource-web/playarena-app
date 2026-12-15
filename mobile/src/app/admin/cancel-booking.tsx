import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { UNIT, useAdminWrites, useFindBooking, useHasPin } from '@/features/admin/api';
import { AdminPage, adminStyles, Label, Loading } from '@/features/admin/ui';
import { formatRupees } from '@/features/booking/pricing';
import { shortDate } from '@/features/booking/useHold';
import { slotRange } from '@/lib/format';
import { colors } from '@/theme/tokens';

const REFUNDS = [100, 90, 50, 0];

/** Cancel one booking as the venue: choose the refund, confirm with the admin PIN. */
export default function CancelBooking() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { code } = useLocalSearchParams<{ code: string }>();
  const found = useFindBooking(code ?? '');
  const hasPin = useHasPin();
  const { cancelBooking, setPin } = useAdminWrites();
  const [pct, setPct] = useState(100);
  const [pin, setPinText] = useState('');
  const [busy, setBusy] = useState(false);
  const b = found.data?.find((x) => x.code === code);
  const needsNewPin = hasPin.data === false;

  const confirm = async () => {
    if (!b) return;
    setBusy(true);
    try {
      if (needsNewPin && (await setPin(pin, null)) !== 'ok') return Alert.alert(t('admin.pinProblem_format'));
      const r = await cancelBooking(b.code, pct, pin);
      if (r.error) return Alert.alert(t(`admin.pinProblem_${r.error}`));
      Alert.alert(t('admin.cancelledOk'));
      router.back();
    } catch (e) {
      Alert.alert(t('admin.saveFailed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminPage
      title={t('admin.cancelBooking')}
      subtitle={code}
      footer={<Button label={t('admin.cancelConfirm')} onPress={() => void confirm()} disabled={!b || b.status !== 'confirmed' || !/^\d{4,6}$/.test(pin)} loading={busy} />}
    >
      {!b ? (
        <Loading error={found.error} retry={() => void found.refetch()} />
      ) : (
        <>
          <View style={adminStyles.card}>
            <AppText variant="bodyLg" weight="bold">
              {t(`sports.${b.sport_code}`)} · {t(`admin.unit_${UNIT[b.sport_code]}`)} {b.court_no}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {shortDate(new Date(`${b.slot_date}T00:00:00`), t, ta)} · {slotRange(b.start_hour, b.hours)} · {b.customer_name ?? t('admin.deletedUser')}
            </AppText>
            <AppText variant="body">{t('admin.field_paid')}: {formatRupees(b.paid)}</AppText>
          </View>
          <AppText variant="body" color={colors.muted}>
            {t('admin.cancelBookingBody')}
          </AppText>
          <Label>{t('admin.refundHow')}</Label>
          <View style={adminStyles.wrap}>
            {REFUNDS.map((r) => (
              <Chip key={r} role="button" label={r === 100 ? t('admin.refundFull') : r === 0 ? t('admin.refundNone') : `${r}%`} selected={pct === r} onPress={() => setPct(r)} />
            ))}
          </View>
          <AppText variant="bodyLg" weight="bold">
            {t('admin.refundOf', { amount: formatRupees(Math.round((b.paid * pct) / 100)) })}
          </AppText>
          <TextField label={needsNewPin ? t('admin.createPin') : t('admin.confirmPin')} value={pin} onChangeText={(v) => setPinText(v.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} hint={needsNewPin ? t('admin.createPinHint') : undefined} />
        </>
      )}
    </AdminPage>
  );
}
