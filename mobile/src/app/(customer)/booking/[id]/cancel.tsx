import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { SPORT_ICONS } from '@/components/SportChip';
import { CHARGE_PERCENT, cancelTier, refundFor, slotStart } from '@/features/booking/cancellation';
import { formatRupees } from '@/features/booking/pricing';
import { cancelOnServer, isServerBooking } from '@/features/booking/remote';
import { describeBooking } from '@/features/booking/view';
import { useNow } from '@/lib/useNow';
import { CANCEL_REASONS, useBookings, type CancelReason } from '@/stores/bookings';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

/** Screen 29 — Cancel booking. */
export default function CancelBooking() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession((s) => s.user?.uid);
  const booking = useBookings((s) => (uid ? s.byUid[uid]?.find((b) => b.id === id) : undefined));
  const cancel = useBookings((s) => s.cancel);
  const [reason, setReason] = useState<CancelReason>('plans');
  const [open, setOpen] = useState(false);
  const now = useNow(60_000);
  if (!uid || !booking || booking.status !== 'confirmed') return null;

  const d = describeBooking(booking, t, ta);
  const start = slotStart(booking.date, booking.startHour);
  const tier = cancelTier(start, now);
  const money = tier === 'closed' ? null : refundFor(booking.paid, tier);
  const hoursLeft = Math.max(0, Math.floor((start.getTime() - now.getTime()) / 3_600_000));
  const days = Math.floor(hoursLeft / 24);
  const startsIn = [days > 0 ? t('cancel.days', { count: days }) : '', t('cancel.hours', { count: hoursLeft % 24 })]
    .filter(Boolean)
    .join(' ');

  const confirm = async () => {
    // Re-checked at the tap: the sheet may have been open across a tier boundary.
    const at = cancelTier(start, new Date());
    if (at === 'closed') return Alert.alert(t('details.cancel'), t('details.cancelClosed'));
    if (isServerBooking(booking.id) && !(await cancelOnServer(booking.id))) return Alert.alert(t('details.cancel'), t('cancel.failed'));
    cancel(uid, booking.id, at, reason);
    router.replace({ pathname: '/booking/[id]/cancelled', params: { id: booking.id } });
  };

  const rows = [
    { tier: 'early', when: t('venueDetail.policy24'), charge: `${CHARGE_PERCENT.early}%`, refund: `${100 - CHARGE_PERCENT.early}%` },
    { tier: 'late', when: t('venueDetail.policy6'), charge: `${CHARGE_PERCENT.late}%`, refund: `${100 - CHARGE_PERCENT.late}%` },
    { tier: 'closed', when: t('venueDetail.policyLess'), charge: '—', refund: t('venueDetail.notAllowed') },
  ];

  return (
    <Sheet title={t('details.cancel')}>
      <View style={styles.summary}>
        <View style={styles.icon}>
          <MaterialCommunityIcons name={SPORT_ICONS[booking.sport]} size={26} color={colors.white} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyLg" weight="bold">
            {d.title}
          </AppText>
          <AppText variant="body" color={colors.muted}>
            {d.date} · {d.range} · {booking.id}
          </AppText>
        </View>
      </View>
      <View style={styles.starts}>
        <Feather name="clock" size={18} color={colors.primary} />
        <AppText variant="body" weight="semibold" color={colors.primary}>
          {t('cancel.startsIn', { time: startsIn })}
        </AppText>
      </View>

      <View style={styles.tr}>
        <AppText variant="caption" color={colors.muted} style={styles.when}>
          {t('venueDetail.policyWhen')}
        </AppText>
        <AppText variant="caption" color={colors.muted} style={styles.cell}>
          {t('venueDetail.policyCharge')}
        </AppText>
        <AppText variant="caption" color={colors.muted} style={styles.cell}>
          {t('venueDetail.policyRefund')}
        </AppText>
      </View>
      {rows.map((r) => {
        const on = r.tier === tier;
        const color = on ? colors.primary : colors.ink;
        const weight = on ? 'bold' : 'regular';
        return (
          <View key={r.tier} style={[styles.tr, on && styles.trOn]} accessibilityState={{ selected: on }}>
            <AppText variant="body" weight={weight} color={color} style={styles.when}>
              {r.when}
            </AppText>
            <AppText variant="body" weight={weight} color={color} style={styles.cell}>
              {r.charge}
            </AppText>
            <AppText variant="body" weight={weight} color={color} style={styles.cell}>
              {r.refund}
            </AppText>
          </View>
        );
      })}

      {money && tier !== 'closed' ? (
        <>
          <Line label={t('cancel.paid')} value={formatRupees(booking.paid)} />
          <Line label={t('cancel.charge', { pct: CHARGE_PERCENT[tier] })} value={formatRupees(-money.charge)} />
          <View style={styles.divider} />
          <View style={styles.line}>
            <AppText variant="heading" weight="bold" style={styles.flex}>
              {t('cancel.refund')}
            </AppText>
            <AppText variant="heading" weight="bold" color={colors.success}>
              {formatRupees(money.refund)}
            </AppText>
          </View>
          <AppText variant="body" color={colors.muted}>
            {t(`cancel.to_${booking.method}`)}
          </AppText>

          <AppText variant="body" weight="semibold" color={colors.ink2} style={styles.label}>
            {t('cancel.reason')}
          </AppText>
          <Pressable
            onPress={() => setOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            style={styles.select}
          >
            <AppText variant="bodyLg" style={styles.flex}>
              {t(`cancel.reason_${reason}`)}
            </AppText>
            <Feather name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
          </Pressable>
          {open
            ? CANCEL_REASONS.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => {
                    setReason(r);
                    setOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: r === reason }}
                  style={styles.option}
                >
                  <AppText variant="bodyLg" style={styles.flex}>
                    {t(`cancel.reason_${r}`)}
                  </AppText>
                  {r === reason ? <Feather name="check" size={20} color={colors.primary} /> : null}
                </Pressable>
              ))
            : null}
        </>
      ) : (
        <AppText variant="body" color={colors.error} style={styles.label}>
          {t('details.cancelClosed')}
        </AppText>
      )}

      <View style={styles.buttons}>
        <Button variant="outline" label={t('cancel.keep')} onPress={() => router.back()} style={styles.button} />
        <Button label={t('cancel.confirm')} onPress={confirm} disabled={!money} style={[styles.button, money && styles.danger]} />
      </View>
    </Sheet>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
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
  flex: { flex: 1 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg3 },
  icon: { width: 52, height: 52, borderRadius: radius.lg, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  starts: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.line },
  trOn: { backgroundColor: colors.primary50 },
  when: { flex: 1.6 },
  cell: { flex: 1, textAlign: 'right' },
  line: { flexDirection: 'row', alignItems: 'center', paddingTop: 10 },
  divider: { height: 1, backgroundColor: colors.line, marginTop: 14 },
  label: { marginTop: 16, marginBottom: 8 },
  select: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 18, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line2 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 18 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 20 },
  button: { flex: 1 },
  danger: { backgroundColor: colors.error, borderColor: colors.error },
});
