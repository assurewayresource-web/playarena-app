import { Image } from 'expo-image';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import type { LiveEvent } from '@/features/events/load';
import { VENUES, type ImageSource } from '@/features/venues/catalog';
import { colors, radius } from '@/theme/tokens';

const SAMPLE_COVER: ImageSource = require('../../../assets/images/sports/badminton-hall.jpg');

const day = (iso: string, ta: boolean) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short' });
};

/** A tournament or event an admin posted, shown in search under the chosen day. */
export function EventCard({ event }: { event: LiveEvent }) {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const venue = VENUES.find((v) => v.id === event.venueId);
  const title = ta ? event.titleTa : event.titleEn;
  const body = (ta ? event.descriptionTa : event.descriptionEn) ?? t('home.eventBody');
  const image: ImageSource = event.imageUrl ? { uri: event.imageUrl } : ((event.sport && venue?.photos[event.sport]) || venue?.cover || SAMPLE_COVER);
  const dates = event.endsOn && event.endsOn !== event.startsOn ? `${day(event.startsOn, ta)} – ${day(event.endsOn, ta)}` : day(event.startsOn, ta);
  const when = [dates, event.startHour !== null ? `${event.startHour % 12 || 12}:00 ${event.startHour < 12 ? 'AM' : 'PM'}` : ''].filter(Boolean).join(' · ');
  const where = venue ? (ta ? venue.nameTa : venue.nameEn) : (event.venueName ?? '');
  return (
    <Pressable onPress={() => Alert.alert(title, body)} accessibilityRole="button" accessibilityLabel={`${title}. ${when}. ${where}`} style={styles.card}>
      <View style={styles.photo}>
        <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="searchEventShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.2" stopColor={colors.ink} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.ink} stopOpacity={0.85} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#searchEventShade)" />
          </Svg>
        </View>
        <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={2} style={styles.title}>
          {title}
        </AppText>
      </View>
      <View style={styles.body}>
        <AppText variant="body" weight="semibold">
          {when}
        </AppText>
        {where ? (
          <AppText variant="body" color={colors.muted} numberOfLines={1}>
            {where}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' },
  photo: { height: 128, justifyContent: 'flex-end' },
  title: { padding: 14 },
  body: { gap: 2, paddingHorizontal: 14, paddingVertical: 12 },
});
