import Feather from '@expo/vector-icons/Feather';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { TopBar } from '@/components/TopBar';
import { formatRupees } from '@/features/booking/pricing';
import { shortDate } from '@/features/booking/useHold';
import { useBookings } from '@/stores/bookings';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

/** "12:40 PM" */
const clock = (d: Date) => `${((d.getHours() + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;

type Step = { title: string; detail: string; state: 'done' | 'active' | 'pending' };

/** Screen 31 — Refund status. TODO(backend): follow the Razorpay refund webhooks (§5.3 step 4). */
export default function RefundStatus() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession((s) => s.user?.uid);
  const booking = useBookings((s) => (uid ? s.byUid[uid]?.find((b) => b.id === id) : undefined));
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  const refund = booking?.refund;
  if (!booking || !refund) return <Redirect href="/home" />;

  const cancelled = new Date(refund.cancelledAt);
  const expected = shortDate(new Date(refund.expectedBy), t, ta);
  const credited = now.getTime() >= refund.expectedBy;
  const stamp = `${shortDate(cancelled, t, ta)} · ${clock(cancelled)}`;
  const steps: Step[] = [
    { title: t('refund.cancelled'), detail: stamp, state: 'done' },
    { title: t('refund.initiated'), detail: `${stamp} · ${refund.id}`, state: 'done' },
    { title: t('refund.processing'), detail: t(`cancel.to_${booking.method}`), state: credited ? 'done' : 'active' },
    { title: t('refund.credited'), detail: t(`refund.account_${booking.method}`), state: credited ? 'done' : 'pending' },
  ];
  const help = () => router.push('/account/help');

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('refund.title')} action={{ icon: 'help-circle', label: t('help.title'), onPress: help }} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <AppText variant="body" color={colors.muted}>
            {t('cancel.refund')}
          </AppText>
          <AppText weight="bold" style={styles.amount}>
            {formatRupees(refund.amount)}
          </AppText>
          <View style={[styles.pill, credited && styles.pillDone]}>
            <AppText variant="caption" weight="semibold" color={credited ? colors.success : colors.warning}>
              {credited ? t('refund.done') : t('refund.progress', { date: expected })}
            </AppText>
          </View>
        </View>

        <View style={styles.card}>
          {steps.map((s, i) => (
            <View key={s.title} style={styles.step}>
              <View style={styles.rail}>
                <View style={[styles.dot, s.state === 'done' && styles.dotDone, s.state === 'active' && styles.dotActive]}>
                  {s.state === 'done' ? <Feather name="check" size={16} color={colors.white} /> : null}
                </View>
                {i < steps.length - 1 ? <View style={[styles.line, s.state === 'done' && styles.lineDone]} /> : null}
              </View>
              <View style={styles.stepText}>
                <AppText variant="bodyLg" weight="bold" color={s.state === 'pending' ? colors.muted : colors.ink}>
                  {s.title}
                </AppText>
                <AppText variant="body" color={colors.muted}>
                  {s.detail}
                </AppText>
              </View>
            </View>
          ))}
        </View>

        <View style={[styles.card, styles.money]}>
          <Line label={t('cancel.paid')} value={formatRupees(booking.paid)} />
          <Line label={t('cancelled.charge')} value={formatRupees(-refund.charge)} />
          <View style={styles.divider} />
          <View style={styles.row}>
            <AppText variant="heading" weight="bold" style={styles.flex}>
              {t('refund.total')}
            </AppText>
            <AppText variant="heading" weight="bold">
              {formatRupees(refund.amount)}
            </AppText>
          </View>
        </View>

        {!credited ? (
          <View style={styles.support}>
            <AppText variant="body" color={colors.muted} style={styles.flex}>
              {t('refund.notReceived', { date: expected })}
            </AppText>
            <Pressable onPress={help} accessibilityRole="button" hitSlop={10}>
              <AppText variant="body" weight="bold" color={colors.primary}>
                {t('refund.contact')}
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="bodyLg" color={colors.muted} style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="bodyLg" weight="medium">
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: gutter, gap: 14 },
  head: { alignItems: 'center', gap: 6, marginBottom: 6 },
  amount: { fontSize: 44, lineHeight: 54 },
  pill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: '#FEDF89', backgroundColor: colors.warningBg },
  pillDone: { borderColor: '#ABEFC6', backgroundColor: colors.successBg },
  card: { padding: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  step: { flexDirection: 'row', gap: 14 },
  rail: { alignItems: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.success, borderColor: colors.success },
  dotActive: { borderWidth: 3, borderColor: colors.warning, backgroundColor: colors.warningBg },
  line: { flex: 1, width: 2, minHeight: 18, backgroundColor: colors.line },
  lineDone: { backgroundColor: colors.success },
  stepText: { flex: 1, paddingBottom: 18 },
  money: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 4 },
  support: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg3 },
});
