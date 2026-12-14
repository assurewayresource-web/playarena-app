import Feather from '@expo/vector-icons/Feather';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { VenueCard } from '@/components/VenueCard';
import { CITY, getLocation } from '@/features/location/catalog';
import { SPORT_CODES, type SportCode } from '@/features/profile/types';
import { venuesInArea } from '@/features/venues/catalog';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter } from '@/theme/tokens';

/** Screen 14 — venues for one sport in the chosen area. */
export default function SportVenues() {
  const { t, i18n } = useTranslation();
  const { code } = useLocalSearchParams<{ code: string }>();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const [byPrice, setByPrice] = useState(false);
  const [now] = useState(() => new Date());

  if (!SPORT_CODES.includes(code as SportCode)) return <Redirect href="/home" />;
  if (!profile) return null; // the group layout redirects
  const sportCode = code as SportCode;

  const location = getLocation(profile.locationId);
  const area = location ? (i18n.language === 'ta' ? location.nameTa : location.nameEn) : '';
  const sportName = t(`sports.${sportCode}`);

  const results = venuesInArea(profile.locationId)
    .flatMap((venue) => venue.sports.filter((s) => s.code === sportCode).map((sport) => ({ venue, sport })))
    .sort((a, b) => (byPrice ? a.sport.price - b.sport.price : (b.venue.rating ?? 0) - (a.venue.rating ?? 0)));

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.top}>
        <View style={styles.header}>
          <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={() => router.back()} />
          <View style={styles.titles}>
            <AppText variant="heading" weight="bold" align="center" accessibilityRole="header">
              {sportName}
            </AppText>
            <AppText variant="body" color={colors.muted} align="center">
              {area} · {i18n.language === 'ta' ? CITY.ta : CITY.en}
            </AppText>
          </View>
          {/* Balances the back button so the title stays centred. */}
          <View style={styles.headerSpacer} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        {results.length === 0 ? (
          <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.empty}>
            {t('sport.empty')}
          </AppText>
        ) : (
          <>
            <View style={styles.summary}>
              <AppText variant="body" weight="bold" style={styles.flex}>
                {t('sport.found', { count: results.length, sport: sportName.toLocaleLowerCase() })}
              </AppText>
              <Pressable onPress={() => setByPrice((v) => !v)} accessibilityRole="button" hitSlop={10} style={styles.sort}>
                <Feather name="sliders" size={15} color={colors.muted} />
                <AppText variant="body" color={colors.muted}>
                  {t(byPrice ? 'sport.cheapest' : 'sport.topRated')}
                </AppText>
              </Pressable>
            </View>
            {results.map(({ venue, sport }) => (
              <VenueCard
                key={venue.id}
                venue={venue}
                sport={sport}
                openNow={now.getHours() >= venue.opens && now.getHours() < venue.closes}
                onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id, sport: sportCode } })}
              />
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  flex: { flex: 1 },
  top: { backgroundColor: colors.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 14, gap: 12 },
  titles: { flex: 1 },
  headerSpacer: { width: 44 },
  list: { padding: gutter, gap: 14 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { marginTop: 48 },
});
