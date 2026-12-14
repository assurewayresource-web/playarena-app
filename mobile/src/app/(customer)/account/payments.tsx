import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { SPORT_ICONS } from '@/components/SportChip';
import { TopBar } from '@/components/TopBar';
import { formatRupees } from '@/features/booking/pricing';
import { downloadReceipt } from '@/features/booking/ticket';
import { describeBooking } from '@/features/booking/view';
import { useBookings, type Booking } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const NONE: Booking[] = [];
const WEEK = 7 * 86_400_000;
type Show = 'all' | 'payments' | 'refunds';
type Entry = { key: string; at: number; amount: number; refund: boolean; booking: Booking };

/** Screen 35 — Payments & invoices. TODO(backend): read `payments` and `refunds` (§7). */
export default function Payments() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const params = useLocalSearchParams<{ show?: string }>();
  const user = useSession((s) => s.user);
  const name = useProfileStore((s) => (user ? s.profiles[user.uid]?.fullName : undefined)) ?? '';
  const bookings = useBookings((s) => (user ? s.byUid[user.uid] : undefined)) ?? NONE;
  const [show, setShow] = useState<Show>(params.show === 'refunds' ? 'refunds' : 'all');
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const entries: Entry[] = bookings
    .flatMap((b) => [
      { key: b.id, at: b.createdAt, amount: b.paid, refund: false, booking: b },
      ...(b.refund ? [{ key: b.refund.id, at: b.refund.cancelledAt, amount: b.refund.amount, refund: true, booking: b }] : []),
    ])
    .sort((a, b) => b.at - a.at);
  const thisMonth = (at: number) => {
    const d = new Date(at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  };
  const sum = (refund: boolean) => entries.filter((e) => e.refund === refund && thisMonth(e.at)).reduce((n, e) => n + e.amount, 0);
  const month = now.toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { month: 'short' });
  const shown = entries.filter((e) => show === 'all' || e.refund === (show === 'refunds'));
  const groups = [
    { title: t('payments.thisWeek'), list: shown.filter((e) => now.getTime() - e.at < WEEK) },
    { title: t('payments.earlier'), list: shown.filter((e) => now.getTime() - e.at >= WEEK) },
  ].filter((g) => g.list.length > 0);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('payments.title')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.totals}>
          <Total label={t('payments.spent', { month })} value={formatRupees(sum(false))} />
          <Total label={t('payments.refunded', { month })} value={formatRupees(sum(true))} color={colors.success} />
        </View>
        <View style={styles.chips}>
          {(['all', 'payments', 'refunds'] as const).map((k) => (
            <Chip key={k} label={t(`payments.show_${k}`)} selected={show === k} onPress={() => setShow(k)} />
          ))}
        </View>

        {groups.length === 0 ? (
          <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.empty}>
            {t(show === 'refunds' ? 'payments.noRefunds' : 'payments.none')}
          </AppText>
        ) : null}
        {groups.map((g) => (
          <View key={g.title}>
            <AppText variant="body" weight="bold" color={colors.muted} style={styles.group}>
              {g.title}
            </AppText>
            {g.list.map((e) => {
              const d = describeBooking(e.booking, t, ta);
              const date = new Date(e.at);
              const details = () => router.push({ pathname: '/booking/[id]/refund', params: { id: e.booking.id } });
              return (
                <View key={e.key} style={styles.row}>
                  <View style={styles.icon}>
                    <MaterialCommunityIcons name={SPORT_ICONS[e.booking.sport]} size={24} color={colors.primary} />
                  </View>
                  <View style={styles.flex}>
                    <AppText variant="bodyLg" weight="bold">
                      {e.refund ? t('payments.refundFor', { id: e.booking.id }) : d.title}
                    </AppText>
                    <AppText variant="body" color={colors.muted}>
                      {date.getDate()} {date.toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { month: 'short' })} · {t(`pay.short_${e.booking.method}`)}
                    </AppText>
                  </View>
                  <View style={styles.right}>
                    <AppText variant="bodyLg" weight="bold" color={e.refund ? colors.success : colors.ink}>
                      {e.refund ? '+' : ''}
                      {formatRupees(e.amount)}
                    </AppText>
                    <Pressable
                      onPress={e.refund ? details : () => void downloadReceipt(e.booking, name, t, ta)}
                      accessibilityRole="button"
                      accessibilityLabel={`${t(e.refund ? 'payments.details' : 'payments.receipt')} ${e.booking.id}`}
                      hitSlop={10}
                    >
                      <AppText variant="body" weight="bold" color={colors.primary}>
                        {t(e.refund ? 'payments.details' : 'payments.receipt')}
                      </AppText>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Total({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.total}>
      <AppText variant="body" color={colors.muted}>
        {label}
      </AppText>
      <AppText variant="sheetTitle" color={color}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: gutter, gap: 14 },
  totals: { flexDirection: 'row', gap: 14 },
  total: { flex: 1, padding: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  empty: { marginTop: 40 },
  group: { marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 50, height: 50, borderRadius: radius.lg, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  right: { alignItems: 'flex-end', gap: 4 },
});
