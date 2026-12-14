import Feather from '@expo/vector-icons/Feather';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ResultScreen } from '@/components/ResultScreen';
import { useCheckout } from '@/features/booking/useCheckout';
import { useHoldExpiry, useHoldSeconds } from '@/features/booking/useHold';
import { formatCountdown, slotRange } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

/** Screen 25 — Payment failed. The hold is kept until it expires (§5.2 step 8). */
export default function PaymentFailed() {
  const { t } = useTranslation();
  const checkout = useCheckout();
  const holdSeconds = useHoldSeconds();
  useHoldExpiry(holdSeconds, 3);
  // TODO(backend): Razorpay's error code and payment id.
  const [reference] = useState(() => `SIM · TXN ${Math.floor(1_000_000 + Math.random() * 9_000_000)}`);

  if (!checkout) return holdSeconds === 0 || router.canGoBack() ? null : <Redirect href="/home" />;
  const { hold, sport } = checkout;

  return (
    <ResultScreen
      tone="error"
      closable
      title={t('failed.title')}
      subtitle={t('failed.body')}
      footer={
        <>
          <Button label={t('failed.retry')} onPress={() => router.replace('/book/approve')} />
          <Button variant="outline" label={t('failed.another')} onPress={() => router.back()} />
        </>
      }
    >
      <View style={styles.card}>
        <View style={styles.row}>
          <Feather name="shield" size={20} color={colors.success} />
          <View style={styles.flex}>
            <AppText variant="bodyLg" weight="bold">
              {t('failed.noMoneyTitle')}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {t('failed.noMoneyBody')}
            </AppText>
          </View>
        </View>
        <View style={[styles.row, styles.divided]}>
          <Feather name="clock" size={20} color={colors.warning} />
          <View style={styles.flex}>
            <AppText variant="bodyLg" weight="bold">
              {t('failed.heldTitle')}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {t('failed.heldBody', {
                court: t(`venueDetail.unit_${sport.code}`, { n: hold.court + 1 }),
                range: slotRange(hold.startHour, hold.hours),
                time: formatCountdown(holdSeconds ?? 0),
              })}
            </AppText>
          </View>
        </View>
        <View style={[styles.row, styles.divided]}>
          <AppText variant="body" color={colors.muted} style={styles.flex}>
            {t('failed.reference')}
          </AppText>
          <AppText variant="body" weight="bold">
            {reference}
          </AppText>
        </View>
      </View>
    </ResultScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { paddingHorizontal: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 16 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
});
