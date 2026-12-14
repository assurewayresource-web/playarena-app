import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { TopBar } from '@/components/TopBar';
import { VenueCard } from '@/components/VenueCard';
import { getVenue } from '@/features/venues/catalog';
import { isTestBuild } from '@/lib/testBuild';
import { useDiscover } from '@/stores/discover';
import { colors, gutter } from '@/theme/tokens';

/** Account → Favourites: the venues hearted on the venue page, latest first. */
export default function Favourites() {
  const { t } = useTranslation();
  const ids = useDiscover((s) => s.favourites);
  const [now] = useState(() => new Date());
  const venues = [...ids]
    .reverse()
    .map((id) => getVenue(id))
    .filter((v) => v !== undefined && (isTestBuild || !v.listed))
    .map((v) => v!);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('account.favourites')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        {venues.length === 0 ? (
          <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.empty}>
            {t('account.noFavourites')}
          </AppText>
        ) : (
          venues.map((venue) => (
            <VenueCard
              key={venue.id}
              venue={venue}
              sport={venue.sports[0]!}
              openNow={now.getHours() >= venue.opens && now.getHours() < venue.closes}
              onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id, sport: venue.sports[0]!.code } })}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  list: { padding: gutter, gap: 14 },
  empty: { marginTop: 48 },
});
