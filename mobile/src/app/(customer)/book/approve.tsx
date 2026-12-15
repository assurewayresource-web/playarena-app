import Feather from '@expo/vector-icons/Feather';
import { Redirect, router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { isTestBuild } from '@/lib/testBuild';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { saveBooking } from '@/features/booking/remote';
import { formatRupees } from '@/features/booking/pricing';
import { useCheckout } from '@/features/booking/useCheckout';
import { useHoldExpiry, useHoldSeconds } from '@/features/booking/useHold';
import { comingSoon } from '@/lib/comingSoon';
import { formatCountdown } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useBooking } from '@/stores/booking';
import { useBookings } from '@/stores/bookings';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const WINDOW_SECONDS = 5 * 60;
/** How long the simulated approval takes. */
const APPROVE_AFTER_MS = 8000;
const SIZE = 210;
const STROKE = 9;
const R = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * R;

/**
 * Screen 23 — Approve payment. DEVELOPMENT SIMULATION: no money moves; the payment "succeeds" after a few
 * seconds, and a long press on the timer makes it fail (screen 25).
 * TODO(backend): Razorpay Checkout handles the UPI intent; wait here for the webhook to confirm (§5.2 steps 6–7).
 */
export default function ApprovePayment() {
  const { t } = useTranslation();
  const checkout = useCheckout();
  const uid = useSession((s) => s.user?.uid);
  const focused = useIsFocused();
  const holdSeconds = useHoldSeconds();
  useHoldExpiry(holdSeconds, 3);
  const [startedAt] = useState(() => Date.now());
  const now = useNow(1000);
  const left = Math.max(0, WINDOW_SECONDS - Math.round((now.getTime() - startedAt) / 1000));
  const shown = Math.min(left, holdSeconds ?? left);

  useEffect(() => {
    if (!isTestBuild || !focused || !uid) return;
    const id = setTimeout(async () => {
      const hold = useBooking.getState().hold;
      if (!checkout || !hold || hold.expiresAt <= Date.now()) return;
      const draft = {
        venueId: hold.venueId,
        sport: hold.sport,
        court: hold.court,
        date: hold.date,
        startHour: hold.startHour,
        hours: hold.hours,
        players: checkout.players,
        equipment: checkout.items.map(({ id: item, qty }) => ({ id: item, qty })),
        total: checkout.quote.total,
        discount: checkout.discount,
        paid: checkout.payable,
        coupon: checkout.coupon?.code ?? null,
        method: checkout.method,
      };
      const saved = await saveBooking(uid, draft);
      if (saved && 'problem' in saved) {
        Alert.alert(t(`approve.problem_${saved.problem}`));
        router.dismissAll();
        useBooking.getState().release();
        return;
      }
      const booking = useBookings.getState().add(uid, { ...draft, id: saved?.code });
      // Leave the whole checkout behind, so Back from the confirmation goes to the tabs.
      router.dismissAll();
      router.push({ pathname: '/book/success', params: { id: booking.id } });
      useBooking.getState().release();
    }, APPROVE_AFTER_MS);
    return () => clearTimeout(id);
    // The checkout can't change while this screen is in front; restarting the timer on each render would stall it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, uid]);

  if (!isTestBuild) return <Redirect href="/home" />;
  if (!checkout) return null;
  const upi = checkout.method === 'upi';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.header}>
        <IconButton icon="x" accessibilityLabel={t('common.close')} onPress={() => router.back()} />
        <AppText variant="heading" weight="bold" align="center" style={styles.flex} accessibilityRole="header">
          {t('approve.title')}
        </AppText>
        <View style={styles.spacer} />
      </View>

      <View style={styles.content}>
        <Pressable onLongPress={() => router.replace('/book/failed')} style={styles.ring}>
          <Svg width={SIZE} height={SIZE} style={styles.svg}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.primary50} strokeWidth={STROKE} fill="none" />
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              stroke={colors.primary}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${(LENGTH * shown) / WINDOW_SECONDS} ${LENGTH}`}
              fill="none"
            />
          </Svg>
          <AppText variant="sheetTitle" style={styles.time}>
            {formatCountdown(shown)}
          </AppText>
          <AppText variant="body" color={colors.muted}>
            {t('approve.remaining')}
          </AppText>
        </Pressable>

        <AppText variant="sheetTitle" align="center">
          {t(upi ? 'approve.upiTitle' : 'approve.bankTitle', { amount: formatRupees(checkout.payable) })}
        </AppText>
        <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.body}>
          {t(upi ? 'approve.upiBody' : 'approve.bankBody')}
        </AppText>

        <View style={styles.steps}>
          <View style={styles.step}>
            <View style={[styles.dot, styles.done]}>
              <Feather name="check" size={16} color={colors.white} />
            </View>
            <AppText variant="bodyLg" weight="bold">
              {t('approve.sent')}
            </AppText>
          </View>
          <View style={styles.step}>
            <ActivityIndicator size={28} color={colors.primary} />
            <AppText variant="bodyLg" weight="bold">
              {t('approve.waiting')}
            </AppText>
          </View>
          <View style={styles.step}>
            <View style={styles.dot} />
            <AppText variant="bodyLg" color={colors.muted}>
              {t('approve.confirmation')}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        {upi ? <Button variant="outline" label={t('approve.openApp')} onPress={comingSoon} /> : null}
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.cancel}>
          <AppText variant="button" color={colors.error}>
            {t('approve.cancel')}
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingTop: 8 },
  spacer: { width: 44 },
  content: { flex: 1, paddingHorizontal: gutter, paddingTop: 24 },
  ring: { alignSelf: 'center', width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  svg: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  time: { fontSize: 40, lineHeight: 48, fontVariant: ['tabular-nums'] },
  body: { marginTop: 6 },
  steps: { marginTop: 24, padding: 18, gap: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  done: { backgroundColor: colors.success, borderColor: colors.success },
  footer: { paddingHorizontal: gutter, paddingBottom: 8 },
  cancel: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
});
