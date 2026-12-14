import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import type { Venue, VenueSport } from '@/features/venues/catalog';
import { formatHour } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';
import { AppText } from './AppText';

type Props = {
  venue: Venue;
  sport: VenueSport;
  openNow: boolean;
  onPress: () => void;
};

/** Photo card on the sport page (screen 14). */
export function VenueCard({ venue, sport, openNow, onPress }: Props) {
  const { t, i18n } = useTranslation();
  const name = i18n.language === 'ta' ? venue.nameTa : venue.nameEn;
  const meta = [
    t(venue.indoor ? 'venue.indoor' : 'venue.outdoor'),
    t(`venue.${sport.code}`, { count: sport.units }),
  ].join(' · ');

  return (
    <View style={styles.card}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}. ${meta}`} style={styles.photo}>
        <Image source={venue.photos[sport.code] ?? venue.cover} style={StyleSheet.absoluteFill} contentFit="cover" />
        {/* Darken the bottom so the white name stays readable on any photo. */}
        {/* The wrapper takes the absolute fill: an Svg sized in % would stop at the parent's padding. */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.3" stopColor={colors.ink} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.ink} stopOpacity={0.8} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#shade)" />
          </Svg>
        </View>
        <View style={styles.badges}>
          <View style={styles.open}>
            <View style={[styles.dot, { backgroundColor: openNow ? colors.success : colors.error }]} />
            <AppText variant="body" weight="semibold" color={openNow ? colors.success : colors.error}>
              {openNow ? t('venue.openTill', { time: formatHour(venue.closes) }) : t('venue.closed')}
            </AppText>
          </View>
          {venue.rating ? (
            <View style={styles.rating}>
              <MaterialCommunityIcons name="star" size={16} color={colors.accent} />
              <AppText variant="body" weight="semibold" color={colors.white}>
                {venue.rating}
              </AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.titles}>
          <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={1} style={styles.name}>
            {name}
          </AppText>
          <AppText variant="body" color={colors.white}>
            {meta}
          </AppText>
        </View>
      </Pressable>
      <View style={styles.bottom}>
        <AppText variant="body" color={colors.muted} style={styles.from}>
          {t('venueDetail.startingFrom')}
        </AppText>
        <AppText variant="heading" weight="bold">
          ₹{sport.price}
          <AppText variant="body" color={colors.muted}>
            {t('venue.perHour')}
          </AppText>
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  photo: { height: 160, justifyContent: 'space-between', padding: 14 },
  badges: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.scrim,
  },
  titles: { gap: 2 },
  name: { fontSize: 19 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  from: { flex: 1 },
});
