import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Sheet } from '@/components/Sheet';
import { COUPONS, findCoupon, isEligible, type Coupon } from '@/features/booking/coupons';
import { useCheckout } from '@/features/booking/useCheckout';
import { useBooking } from '@/stores/booking';
import { colors, radius } from '@/theme/tokens';

/** Screen 22 — Apply coupon. */
export default function ApplyCoupon() {
  const { t, i18n } = useTranslation();
  const checkout = useCheckout();
  const setCoupon = useBooking((s) => s.setCoupon);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!checkout) return null;

  const { ctx, coupon: applied } = checkout;
  const available = COUPONS.filter((c) => isEligible(c, ctx));
  const unavailable = COUPONS.filter((c) => !isEligible(c, ctx));

  const apply = (c: Coupon) => {
    setCoupon(c.code);
    router.back();
  };
  const submit = () => {
    const c = findCoupon(code);
    if (!c) return setError(t('coupon.invalid'));
    if (!isEligible(c, ctx)) return setError(t('coupon.notEligible', { code: c.code }));
    apply(c);
  };

  return (
    <Sheet title={t('coupon.title')}>
      <View style={styles.entry}>
        <TextInput
          value={code}
          onChangeText={(v) => {
            setCode(v);
            setError(null);
          }}
          onSubmitEditing={submit}
          placeholder={t('coupon.placeholder')}
          placeholderTextColor={colors.muted2}
          accessibilityLabel={t('coupon.placeholder')}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
        />
        <Pressable onPress={submit} disabled={!code.trim()} accessibilityRole="button" style={styles.applyButton}>
          <AppText variant="button" color={colors.white}>
            {t('pay.apply')}
          </AppText>
        </Pressable>
      </View>
      {error ? (
        <AppText variant="body" color={colors.error} accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </AppText>
      ) : null}

      {available.length > 0 ? (
        <AppText variant="body" weight="bold" color={colors.muted} style={styles.section}>
          {t('coupon.available')}
        </AppText>
      ) : null}
      {available.map((c) => {
        const on = applied?.code === c.code;
        return (
          <View key={c.code} style={[styles.card, on && styles.cardOn]}>
            <View style={styles.cardHead}>
              <View style={styles.code}>
                <AppText variant="bodyLg" weight="bold" color={on ? colors.primary : colors.ink}>
                  {c.code}
                </AppText>
              </View>
              <View style={styles.flex} />
              {on ? (
                <Pressable
                  onPress={() => {
                    setCoupon(null);
                    router.back();
                  }}
                  accessibilityRole="button"
                  hitSlop={10}
                >
                  <AppText variant="bodyLg" weight="bold" color={colors.error}>
                    {t('coupon.remove')}
                  </AppText>
                </Pressable>
              ) : (
                <Pressable onPress={() => apply(c)} accessibilityRole="button" accessibilityLabel={`${t('pay.apply')} ${c.code}`} hitSlop={10}>
                  <AppText variant="bodyLg" weight="bold" color={colors.primary}>
                    {t('pay.apply')}
                  </AppText>
                </Pressable>
              )}
            </View>
            <AppText variant="bodyLg" weight="bold">
              {couponText(c, t, i18n).title}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {couponText(c, t, i18n).hint}
            </AppText>
          </View>
        );
      })}

      {unavailable.length > 0 ? (
        <AppText variant="body" weight="bold" color={colors.muted} style={styles.section}>
          {t('coupon.notApplicable')}
        </AppText>
      ) : null}
      {unavailable.map((c) => (
        <View key={c.code} style={[styles.card, styles.off]}>
          <View style={styles.cardHead}>
            <View style={styles.code}>
              <AppText variant="bodyLg" weight="bold">
                {c.code}
              </AppText>
            </View>
          </View>
          <AppText variant="bodyLg" weight="bold">
            {couponText(c, t, i18n).title}
          </AppText>
          <AppText variant="body" color={colors.muted}>
            {couponText(c, t, i18n).hint}
          </AppText>
        </View>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  entry: { flexDirection: 'row', gap: 12 },
  input: {
    flex: 1,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line2,
    color: colors.ink,
    fontSize: 16,
  },
  applyButton: { height: 56, paddingHorizontal: 24, borderRadius: radius.lg, backgroundColor: colors.ink, justifyContent: 'center' },
  error: { marginTop: 8 },
  section: { marginTop: 20, marginBottom: 10 },
  card: { padding: 16, gap: 2, marginBottom: 12, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  cardOn: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  off: { opacity: 0.45 },
  cardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  code: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line2 },
});

/** Written copy for the built-in sample coupons; coupons an admin creates get a line made from their numbers. */
function couponText(c: Coupon, t: TFunction, i18n: { exists: (key: string) => boolean; language: string }) {
  if (i18n.exists(`coupon.${c.code}_title`))
    return { title: t(`coupon.${c.code}_title` as 'coupon.PLAY10_title'), hint: t(`coupon.${c.code}_hint` as 'coupon.PLAY10_hint') };
  const title = c.flat ? t('coupon.generic_flat', { amount: Math.round(c.flat / 100) }) : t('coupon.generic_percent', { pct: c.percent });
  const extra = [
    c.maxDiscount ? t('coupon.generic_max', { amount: Math.round(c.maxDiscount / 100) }) : '',
    c.validUntil ? t('coupon.generic_until', { date: new Date(`${c.validUntil}T00:00:00`).toLocaleDateString(i18n.language === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short' }) }) : '',
  ].filter(Boolean);
  return { title, hint: extra.join(' · ') || t('coupon.generic_all') };
}
