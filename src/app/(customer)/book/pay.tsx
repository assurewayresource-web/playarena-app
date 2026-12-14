import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isTestBuild } from '@/lib/testBuild';
import { AppText } from '@/components/AppText';
import { BookingHeader } from '@/components/BookingHeader';
import { Button } from '@/components/Button';
import { Radio } from '@/components/Radio';
import type { PayMethod } from '@/features/booking/cancellation';
import { formatRupees } from '@/features/booking/pricing';
import { useCheckout } from '@/features/booking/useCheckout';
import { shortDate, useHoldExpiry, useHoldSeconds } from '@/features/booking/useHold';
import { comingSoon } from '@/lib/comingSoon';
import { useBooking } from '@/stores/booking';
import { colors, gutter, radius } from '@/theme/tokens';

const METHODS: { id: PayMethod; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { id: 'upi', icon: 'lightning-bolt-outline' },
  { id: 'card', icon: 'credit-card-outline' },
  { id: 'netbanking', icon: 'bank-outline' },
];

/** Screen 21 — Payment. */
export default function Payment() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const checkout = useCheckout();
  const setMethod = useBooking((s) => s.setMethod);
  const holdSeconds = useHoldSeconds();
  const [agreed, setAgreed] = useState(false);
  useHoldExpiry(holdSeconds, 2);

  if (!checkout) return holdSeconds === 0 || router.canGoBack() ? null : <Redirect href="/home" />;
  const { hold, venue, sport, date, coupon, discount, payable, quote, method } = checkout;
  const court = t(`venueDetail.unit_${sport.code}`, { n: hold.court + 1 });

  // Only development builds simulate Razorpay; a release build must never confirm an unpaid booking.
  // TODO(backend): create-order, then open Razorpay Checkout with its order_id (§5.2 steps 5–6).
  const pay = () => (isTestBuild ? router.push('/book/approve') : comingSoon());

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <BookingHeader
        title={`${t(`sports.${sport.code}`)} · ${court}`}
        subtitle={`${shortDate(date, t, ta)} · ${ta ? venue.nameTa : venue.nameEn}`}
        step={2}
        holdSeconds={holdSeconds}
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>
            {t('pay.method')}
          </AppText>
          {METHODS.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => setMethod(m.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: method === m.id }}
              style={styles.method}
            >
              <View style={styles.methodIcon}>
                <MaterialCommunityIcons name={m.icon} size={24} color={colors.ink} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyLg" weight="bold">
                  {t(`pay.${m.id}`)}
                </AppText>
                <AppText variant="body" color={colors.muted}>
                  {t(`pay.${m.id}Hint`)}
                </AppText>
              </View>
              <Radio selected={method === m.id} />
            </Pressable>
          ))}
        </View>

        <Pressable onPress={() => router.push('/book/coupon')} accessibilityRole="button" style={[styles.card, styles.row]}>
          <MaterialCommunityIcons name="percent-circle-outline" size={26} color={colors.success} />
          <View style={styles.flex}>
            <AppText variant="bodyLg" weight="bold">
              {coupon ? t('pay.applied', { code: coupon.code }) : t('pay.haveCoupon')}
            </AppText>
            {coupon ? (
              <AppText variant="body" weight="semibold" color={colors.success}>
                {t('pay.saved', { amount: formatRupees(discount) })}
              </AppText>
            ) : null}
          </View>
          <AppText variant="body" weight="bold" color={colors.primary}>
            {coupon ? t('pay.change') : t('pay.apply')}
          </AppText>
        </Pressable>

        <View style={styles.card}>
          <Row label={t('pay.subtotal')} value={formatRupees(quote.total)} />
          {discount > 0 ? <Row label={t('pay.discount')} value={formatRupees(-discount)} color={colors.success} /> : null}
          <View style={styles.divider} />
          <View style={styles.priceRow}>
            <AppText variant="heading" weight="bold" style={styles.flex}>
              {t('pay.payable')}
            </AppText>
            <AppText variant="heading" weight="bold">
              {formatRupees(payable)}
            </AppText>
          </View>
        </View>

        <Pressable
          onPress={() => setAgreed((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          style={styles.agree}
        >
          <View style={[styles.box, agreed && styles.boxOn]}>
            {agreed ? <Feather name="check" size={18} color={colors.white} /> : null}
          </View>
          <AppText variant="body" color={colors.muted} style={styles.flex}>
            {t('pay.agree')}
          </AppText>
        </Pressable>
      </ScrollView>

      <View style={styles.bottomBar}>
        <Button
          label={t('pay.pay', { amount: formatRupees(payable) })}
          icon={<Feather name="lock" size={18} color={agreed ? colors.white : colors.muted2} />}
          disabled={!agreed}
          onPress={pay}
        />
        <AppText variant="caption" color={colors.muted} align="center">
          {t('pay.secured')}
        </AppText>
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.priceRow}>
      <AppText variant="bodyLg" color={color ?? colors.muted} style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="bodyLg" weight="medium" color={color}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  flex: { flex: 1 },
  content: { padding: gutter, gap: 14 },
  card: { padding: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { marginBottom: 8 },
  method: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  methodIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 8 },
  agree: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.line2,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  bottomBar: {
    gap: 10,
    paddingHorizontal: gutter,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
});
