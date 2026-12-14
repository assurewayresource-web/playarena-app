import Feather from '@expo/vector-icons/Feather';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ResultScreen } from '@/components/ResultScreen';
import { formatRupees } from '@/features/booking/pricing';
import { longDate } from '@/features/booking/view';
import { useBookings } from '@/stores/bookings';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

/** Screen 30 — Cancellation successful. */
export default function Cancelled() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession((s) => s.user?.uid);
  const booking = useBookings((s) => (uid ? s.byUid[uid]?.find((b) => b.id === id) : undefined));
  const refund = booking?.refund;
  if (!booking || !refund) return <Redirect href="/home" />;

  const rows = [
    [t('ticket.bookingId'), booking.id],
    [t('cancelled.refundId'), refund.id],
    [t('cancelled.charge'), formatRupees(refund.charge)],
    [t('cancelled.expected'), longDate(new Date(refund.expectedBy), t, ta)],
  ];

  return (
    <ResultScreen
      tone="neutral"
      closable
      title={t('cancelled.title')}
      subtitle={t(`cancelled.body_${booking.method}`, { amount: formatRupees(refund.amount) })}
      footer={
        <>
          <Button label={t('cancelled.track')} onPress={() => router.push({ pathname: '/booking/[id]/refund', params: { id: booking.id } })} />
          <Button variant="outline" label={t('cancelled.home')} onPress={() => router.dismissTo('/home')} />
        </>
      }
    >
      <View style={styles.card}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <AppText variant="bodyLg" color={colors.muted} style={styles.flex}>
              {label}
            </AppText>
            <AppText variant="bodyLg" weight="bold">
              {value}
            </AppText>
          </View>
        ))}
      </View>
      <View style={styles.note}>
        <Feather name="info" size={18} color={colors.primary} />
        <AppText variant="body" color={colors.muted} style={styles.flex}>
          {t('cancelled.released')}
        </AppText>
      </View>
    </ResultScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: 18, gap: 12, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, marginTop: 14, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg3 },
});
