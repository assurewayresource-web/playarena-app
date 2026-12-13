import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ResultScreen } from '@/components/ResultScreen';
import { SPORT_ICONS } from '@/components/SportChip';
import { formatRupees } from '@/features/booking/pricing';
import { addToCalendar, downloadTicket, openDirections } from '@/features/booking/ticket';
import { describeBooking } from '@/features/booking/view';
import { useBookings } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

/** Screen 24 — Booking confirmed. */
export default function BookingConfirmed() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useSession((s) => s.user);
  const name = useProfileStore((s) => (user ? s.profiles[user.uid]?.fullName : undefined)) ?? '';
  const booking = useBookings((s) => (user ? s.byUid[user.uid]?.find((b) => b.id === id) : undefined));
  if (!booking) return <Redirect href="/home" />;
  const d = describeBooking(booking, t, ta);

  return (
    <ResultScreen tone="success" title={t('success.title')} subtitle={t('success.body')}>
      <View style={styles.card}>
        <View style={styles.cardBody}>
          <View style={styles.head}>
            <View style={styles.icon}>
              <MaterialCommunityIcons name={SPORT_ICONS[booking.sport]} size={26} color={colors.white} />
            </View>
            <View style={styles.flex}>
              <AppText variant="heading" weight="bold">
                {d.title}
              </AppText>
              <AppText variant="body" color={colors.muted}>
                {d.venueName}
              </AppText>
            </View>
          </View>
          <View style={styles.grid}>
            <Field label={t('ticket.date')} value={d.fullDate} />
            <Field label={t('ticket.time')} value={d.range} />
            <Field label={t('ticket.bookingId')} value={booking.id} />
            <Field label={t('ticket.paid')} value={formatRupees(booking.paid)} />
          </View>
        </View>
        <View style={styles.note}>
          <Feather name="info" size={18} color={colors.muted} />
          <AppText variant="body" color={colors.muted} style={styles.flex}>
            {t('success.note')}
          </AppText>
        </View>
      </View>

      <Button
        label={t('ticket.download')}
        icon={<Feather name="download" size={18} color={colors.white} />}
        onPress={() => void downloadTicket(booking, { name, phone: user?.phoneNumber ?? null }, t, ta)}
      />
      <View style={styles.actions}>
        <Action icon="calendar" label={t('success.calendar')} onPress={() => addToCalendar(booking, t, ta)} />
        <Action icon="navigation" label={t('success.directions')} onPress={() => d.venue && openDirections(d.venue)} />
        <Action
          icon="share"
          label={t('success.share')}
          onPress={() => void Share.share({ message: `${booking.id} · ${d.title} · ${d.fullDate} · ${d.range} · ${d.venueName}` })}
        />
      </View>
      <Button
        variant="outline"
        label={t('success.view')}
        onPress={() => router.replace({ pathname: '/booking/[id]', params: { id: booking.id } })}
      />
    </ResultScreen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <AppText variant="body" color={colors.muted}>
        {label}
      </AppText>
      <AppText variant="bodyLg" weight="bold">
        {value}
      </AppText>
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: 'calendar' | 'navigation' | 'share'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.action}>
      <Feather name={icon} size={22} color={colors.ink} />
      <AppText variant="caption" weight="semibold" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', marginBottom: 18 },
  cardBody: { padding: 18, gap: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  icon: { width: 52, height: 52, borderRadius: radius.lg, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  field: { width: '50%' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg3,
  },
  actions: { flexDirection: 'row', gap: 10, marginVertical: 14 },
  action: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line },
});
