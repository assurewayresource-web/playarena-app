import Feather from '@expo/vector-icons/Feather';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { cancelTier, slotStart } from '@/features/booking/cancellation';
import { formatRupees } from '@/features/booking/pricing';
import { downloadReceipt, downloadTicket, openDirections } from '@/features/booking/ticket';
import { bookingStatus, describeBooking } from '@/features/booking/view';
import { useBookings } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const STATUS = {
  upcoming: { key: 'bookings.confirmed', fg: colors.success, bg: colors.successBg },
  completed: { key: 'bookings.completed', fg: colors.ink2, bg: colors.bg2 },
  cancelled: { key: 'bookings.cancelled', fg: colors.error, bg: colors.errorBg },
} as const;

/** "5:50 PM": ten minutes before the slot. */
const arriveBy = (hour: number) => `${((hour + 10) % 12) + 1}:50 ${hour - 1 < 12 ? 'AM' : 'PM'}`;

/** Screen 28 — Booking details. */
export default function BookingDetails() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useSession((s) => s.user);
  const name = useProfileStore((s) => (user ? s.profiles[user.uid]?.fullName : undefined)) ?? '';
  const booking = useBookings((s) => (user ? s.byUid[user.uid]?.find((b) => b.id === id) : undefined));
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  if (!booking) return <Redirect href="/home" />;

  const d = describeBooking(booking, t, ta);
  const status = bookingStatus(booking, now);
  const closed = cancelTier(slotStart(booking.date, booking.startHour), now) === 'closed';
  const tone = STATUS[status];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.header}>
        <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={() => router.back()} />
        <AppText variant="heading" weight="bold" align="center" style={styles.flex} accessibilityRole="header">
          {t('details.title')}
        </AppText>
        <View style={styles.spacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={[styles.status, { backgroundColor: tone.bg }]}>
            <AppText variant="caption" weight="semibold" color={tone.fg}>
              {t(tone.key)}
            </AppText>
          </View>
          <AppText variant="sheetTitle" align="center">
            {d.title}
          </AppText>
          <AppText variant="body" color={colors.muted} align="center">
            {d.fullDate} · {d.range}
          </AppText>
          <View style={styles.perforation} />
          <View style={styles.grid}>
            <Field label={t('ticket.date')} value={d.fullDate} />
            <Field label={t('ticket.time')} value={d.range} />
            <Field label={t('ticket.venue')} value={d.venueName} />
            <Field label={t('details.court')} value={d.court} />
          </View>
          <View style={styles.boxes}>
            <Box label={t('ticket.bookingId')} value={booking.id} />
            <Box label={t('ticket.players')} value={String(booking.players)} />
            <Box label={t('details.paid')} value={formatRupees(booking.paid)} />
          </View>
        </View>

        <View style={styles.links}>
          <Link icon="map-pin" title={d.venueName} hint={t('venueDetail.directions')} onPress={() => d.venue && openDirections(d.venue)} />
          {status === 'upcoming' ? (
            <Link icon="clock" title={t('details.arriveBy', { time: arriveBy(booking.startHour) })} hint={t('details.showTicket')} />
          ) : null}
          <Link icon="credit-card" title={t('details.paidVia', { method: t(`pay.short_${booking.method}`) })} hint={t('details.invoice')} onPress={() => void downloadReceipt(booking, name, t, ta)} />
          {booking.refund ? (
            <Link
              icon="rotate-ccw"
              title={t('details.refundOf', { amount: formatRupees(booking.refund.amount) })}
              hint={booking.refund.id}
              onPress={() => router.push({ pathname: '/booking/[id]/refund', params: { id: booking.id } })}
            />
          ) : null}
        </View>

        {status === 'completed' ? (
          booking.rating ? (
            <AppText variant="body" color={colors.muted} align="center">
              {t('rate.yours', { stars: booking.rating.stars })}
            </AppText>
          ) : (
            <Button variant="outline" label={t('rate.action')} onPress={() => router.push({ pathname: '/booking/[id]/rate', params: { id: booking.id } })} />
          )
        ) : null}
        {status !== 'cancelled' ? (
          <Button
            label={t('details.download')}
            icon={<Feather name="download" size={18} color={colors.white} />}
            onPress={() => void downloadTicket(booking, { name, phone: user?.phoneNumber ?? null }, t, ta)}
          />
        ) : null}
        {/* Transfer stays hidden until the admin "Allow booking transfer" rule exists (§6). */}
        {status === 'upcoming' ? (
          <>
            <Pressable
              onPress={() => router.push({ pathname: '/booking/[id]/cancel', params: { id: booking.id } })}
              disabled={closed}
              accessibilityRole="button"
              accessibilityState={{ disabled: closed }}
              style={styles.cancel}
            >
              <AppText variant="button" color={closed ? colors.muted2 : colors.error}>
                {t('details.cancel')}
              </AppText>
            </Pressable>
            {closed ? (
              <AppText variant="caption" color={colors.muted} align="center">
                {t('details.cancelClosed')}
              </AppText>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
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

function Box({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.box}>
      <AppText variant="caption" color={colors.muted} align="center">
        {label}
      </AppText>
      <AppText variant="body" weight="bold" align="center">
        {value}
      </AppText>
    </View>
  );
}

function Link({
  icon,
  title,
  hint,
  onPress,
}: {
  icon: ComponentProps<typeof Feather>['name'];
  title: string;
  hint: string;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'} style={styles.link}>
      <Feather name={icon} size={22} color={colors.ink} />
      <View style={styles.flex}>
        <AppText variant="bodyLg" weight="bold">
          {title}
        </AppText>
        <AppText variant="body" color={colors.muted}>
          {hint}
        </AppText>
      </View>
      {onPress ? <Feather name="chevron-right" size={20} color={colors.muted2} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: gutter,
    paddingVertical: 8,
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  spacer: { width: 44 },
  content: { padding: gutter, gap: 14 },
  card: { padding: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  status: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, marginBottom: 10 },
  perforation: { height: 1, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line2, marginVertical: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  field: { width: '50%', paddingRight: 8 },
  boxes: { flexDirection: 'row', gap: 10, marginTop: 16 },
  box: { flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: colors.bg3 },
  links: { paddingHorizontal: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  link: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  cancel: {
    minHeight: 56,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
