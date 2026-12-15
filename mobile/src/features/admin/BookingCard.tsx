import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { shortDate } from '@/features/booking/useHold';
import { getVenue, type ImageSource } from '@/features/venues/catalog';
import { slotRange } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

import { UNIT } from './api';
import type { AdminBooking } from './stats';
import { Badge } from './ui';

const SAMPLE_COVER: ImageSource = require('../../../assets/images/sports/badminton-hall.jpg');

/** One booking as a photo card (the venue's photo for that sport); tapping opens the full details. */
export function BookingCard({ b }: { b: AdminBooking }) {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const venue = getVenue(b.venue_id);
  const image: ImageSource = venue?.photos[b.sport_code] ?? venue?.cover ?? SAMPLE_COVER;
  const title = `${t(`sports.${b.sport_code}`)} · ${t(`admin.unit_${UNIT[b.sport_code]}`)} ${b.court_no}`;
  const when = `${shortDate(new Date(`${b.slot_date}T00:00:00`), t, ta)} · ${slotRange(b.start_hour, b.hours)}`;
  const where = venue ? (ta ? venue.nameTa : venue.nameEn) : b.venue_id;
  const who = b.customer_name ?? t('admin.deletedUser');
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/admin/booking', params: { code: b.code } })}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${when}. ${where}. ${who}`}
      style={[styles.card, b.status === 'cancelled' && styles.cancelled]}
    >
      <View style={styles.photo}>
        <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="bookingShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.2" stopColor={colors.ink} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.ink} stopOpacity={0.85} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#bookingShade)" />
          </Svg>
        </View>
        <View style={styles.badge}>
          <Badge tone={b.status === 'confirmed' ? 'success' : 'plain'} label={t(`admin.booking_${b.status}`)} />
        </View>
        <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={1} style={styles.title}>
          {title}
        </AppText>
      </View>
      <View style={styles.body}>
        <AppText variant="bodyLg" weight="bold">
          {when}
        </AppText>
        <AppText variant="body" color={colors.muted} numberOfLines={1}>
          {where}
        </AppText>
        <View style={styles.row}>
          <AppText variant="body" weight="semibold" numberOfLines={1} style={styles.flex}>
            {who} · {t('admin.playerCount', { count: b.players })}
          </AppText>
          <AppText variant="body" color={colors.muted}>
            {b.code}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' },
  cancelled: { opacity: 0.7 },
  photo: { height: 110, justifyContent: 'flex-end' },
  badge: { position: 'absolute', top: 10, right: 10 },
  title: { paddingHorizontal: 14, paddingBottom: 10 },
  body: { gap: 2, paddingHorizontal: 14, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  flex: { flex: 1 },
});
