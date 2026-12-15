import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BookingHeader } from '@/components/BookingHeader';
import { Button } from '@/components/Button';
import { SPORT_ICONS } from '@/components/SportChip';
import { GST_PERCENT, formatRupees, quote } from '@/features/booking/pricing';
import { parseDateKey, shortDate, useHoldExpiry, useHoldSeconds } from '@/features/booking/useHold';
import { RULES } from '@/features/rules/rules';
import { bookingHourPrices, getVenue, getVenueSport } from '@/features/venues/catalog';
import { slotRange } from '@/lib/format';
import { useBooking } from '@/stores/booking';
import { useBookings } from '@/stores/bookings';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

/** Screen 20 — Review booking. */
export default function ReviewBooking() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const hold = useBooking((s) => s.hold);
  const players = useBooking((s) => s.players);
  const rented = useBooking((s) => s.equipment);
  const setPlayers = useBooking((s) => s.setPlayers);
  const toggleEquipment = useBooking((s) => s.toggleEquipment);
  const dropHour = useBooking((s) => s.dropHour);
  const uid = useSession((s) => s.user?.uid);
  const holdSeconds = useHoldSeconds();

  useHoldExpiry(holdSeconds, 1);

  const venue = getVenue(hold?.venueId);
  const sport = getVenueSport(venue, hold?.sport);
  if (!hold || !venue || !sport) {
    // Expired: the alert above handles navigation. Opened without a hold (e.g. after a reload): go home.
    return holdSeconds === 0 || router.canGoBack() ? null : <Redirect href="/home" />;
  }

  const date = parseDateKey(hold.date);
  const dateLabel = shortDate(date, t, ta);
  const venueName = ta ? venue.nameTa : venue.nameEn;
  const courtName = t(`venueDetail.unit_${sport.code}`, { n: hold.court + 1 });
  const title = `${t(`sports.${sport.code}`)} · ${courtName}`;
  const hours = Array.from({ length: hold.hours }, (_, i) => hold.startHour + i);
  const lines = sport.equipment
    .filter((e) => rented[e.id])
    .map((e) => ({ unitPrice: e.price, qty: e.perPlayer ? players : 1 }));
  const prices = bookingHourPrices(sport, hold.date, hold.startHour, hold.hours);
  const q = quote(prices, hold.hours, lines);

  // §6: at most 3 hours per player per day, counting bookings already made.
  const proceed = () => {
    const booked = (uid ? (useBookings.getState().byUid[uid] ?? []) : [])
      .filter((b) => b.status === 'confirmed' && b.date === hold.date)
      .reduce((sum, b) => sum + b.hours, 0);
    if (booked + hold.hours > RULES.maxHoursPerDay) {
      Alert.alert(t('book.maxHoursTitle', { count: RULES.maxHoursPerDay }), t('book.dayLimitBody', { count: booked }));
      return;
    }
    router.push('/book/pay');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <BookingHeader title={title} subtitle={`${dateLabel} · ${venueName}`} step={1} holdSeconds={holdSeconds} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.summary}>
            <View style={styles.sportIcon}>
              <MaterialCommunityIcons name={SPORT_ICONS[sport.code]} size={26} color={colors.white} />
            </View>
            <View style={styles.flex}>
              <AppText variant="heading" weight="bold" numberOfLines={1}>
                {title}
              </AppText>
              <AppText variant="body" color={colors.muted} numberOfLines={1}>
                {venueName}
              </AppText>
            </View>
          </View>
          {hours.map((h, i) => {
            const label = `${dateLabel} · ${slotRange(h)}`;
            const removable = hold.hours > 1 && (i === 0 || i === hours.length - 1);
            return (
              <View key={h} style={styles.slotRow}>
                <Feather name="clock" size={17} color={colors.muted} />
                <AppText variant="bodyLg" weight="medium" style={styles.flex} numberOfLines={1}>
                  {label}
                </AppText>
                <AppText variant="bodyLg" weight="bold">
                  ₹{sport.price}
                </AppText>
                <Pressable
                  onPress={() => dropHour(h)}
                  disabled={!removable}
                  accessibilityRole="button"
                  accessibilityLabel={t('book.remove', { slot: label })}
                  accessibilityState={{ disabled: !removable }}
                  hitSlop={10}
                  style={!removable && styles.hidden}
                >
                  <Feather name="trash-2" size={18} color={colors.muted2} />
                </Pressable>
              </View>
            );
          })}
        </View>

        <View style={[styles.card, styles.row]}>
          <View style={styles.flex}>
            <AppText variant="bodyLg" weight="bold">
              {t('book.players')}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {t(`book.maxPlayers_${sport.code}`, { count: sport.maxPlayers })}
            </AppText>
          </View>
          <StepButton
            icon="minus"
            label={t('book.fewerPlayers')}
            disabled={players <= 1}
            onPress={() => setPlayers(players - 1)}
          />
          <AppText variant="heading" weight="bold" style={styles.count} accessibilityLiveRegion="polite">
            {players}
          </AppText>
          <StepButton
            icon="plus"
            label={t('book.morePlayers')}
            disabled={players >= sport.maxPlayers}
            onPress={() => setPlayers(players + 1)}
          />
        </View>

        {sport.equipment.length > 0 ? (
          <View style={styles.card}>
            <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>
              {t('book.equipment')}
            </AppText>
            {sport.equipment.map((e) => {
              const name = ta ? e.nameTa : e.nameEn;
              const qty = e.perPlayer ? players : 1;
              const label = e.perPlayer ? t('book.perPlayerItem', { name, count: qty }) : name;
              return (
                <View key={e.id} style={styles.equipRow}>
                  <AppText variant="bodyLg" style={styles.flex}>
                    {label}
                  </AppText>
                  <AppText variant="bodyLg" weight="bold">
                    ₹{e.price * qty}
                  </AppText>
                  <Switch
                    value={!!rented[e.id]}
                    onValueChange={() => toggleEquipment(e.id)}
                    accessibilityLabel={label}
                    trackColor={{ false: colors.line2, true: colors.primary }}
                    thumbColor={colors.white}
                  />
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.card}>
          <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>
            {t('book.priceDetails')}
          </AppText>
          <PriceRow
            label={t('book.courtLine', { unit: t(`book.unitTitle_${sport.code}`), price: Math.round(q.court / 100 / hold.hours), count: hold.hours })}
            value={formatRupees(q.court)}
          />
          {q.equipment > 0 ? <PriceRow label={t('book.equipmentLine')} value={formatRupees(q.equipment)} /> : null}
          <PriceRow label={t('book.gst', { pct: GST_PERCENT })} value={formatRupees(q.gst)} />
          <View style={styles.divider} />
          <View style={styles.priceRow}>
            <AppText variant="heading" weight="bold" style={styles.flex}>
              {t('book.total')}
            </AppText>
            <AppText variant="heading" weight="bold">
              {formatRupees(q.total)}
            </AppText>
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <Button label={t('book.proceed')} onPress={proceed} />
      </View>
    </SafeAreaView>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'minus' | 'plus';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.step, pressed && styles.stepPressed]}
    >
      <Feather name={icon} size={20} color={disabled ? colors.muted2 : colors.ink} />
    </Pressable>
  );
}

function PriceRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.priceRow}>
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
  safe: { flex: 1, backgroundColor: colors.bg3 },
  flex: { flex: 1 },
  content: { padding: gutter, gap: 14 },
  card: {
    padding: 18,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 14 },
  sportIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  hidden: { opacity: 0 },
  step: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: { backgroundColor: colors.bg2 },
  count: { minWidth: 24, textAlign: 'center' },
  cardTitle: { marginBottom: 8 },
  equipRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  priceRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 8 },
  bottomBar: {
    paddingHorizontal: gutter,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
});
