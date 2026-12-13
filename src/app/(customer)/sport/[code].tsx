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
import { ADVANCE_DAYS, dayFrom, freeHoursOn } from '@/features/venues/availability';
import { venuesInArea } from '@/features/venues/catalog';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const SHORT_STRIP = 4;

/** Screen 14 — venues for one sport in the chosen area. */
export default function SportVenues() {
  const { t, i18n } = useTranslation();
  const { code } = useLocalSearchParams<{ code: string }>();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const [day, setDay] = useState(0);
  const [allDays, setAllDays] = useState(false);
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
    .sort((a, b) => (byPrice ? a.sport.price - b.sport.price : a.venue.distanceKm - b.venue.distanceKm));

  const dayLabel = (offset: number) => {
    if (offset === 0) return t('sport.today');
    if (offset === 1) return t('sport.tomorrow');
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    return `${t(`sport.wd${d.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6}`)}, ${d.getDate()}`;
  };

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
          <Pressable
            onPress={() => router.push('/explore')}
            accessibilityRole="button"
            accessibilityLabel={t('sport.search')}
            style={styles.searchButton}
          >
            <Feather name="search" size={20} color={colors.ink} />
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
          {Array.from({ length: allDays ? ADVANCE_DAYS : SHORT_STRIP }, (_, i) => (
            <Pressable
              key={i}
              onPress={() => setDay(i)}
              accessibilityRole="radio"
              accessibilityState={{ checked: day === i }}
              style={[styles.date, day === i && styles.dateOn]}
            >
              <AppText variant="body" weight="semibold" color={day === i ? colors.primary : colors.ink2}>
                {dayLabel(i)}
              </AppText>
            </Pressable>
          ))}
          {!allDays ? (
            <Pressable
              onPress={() => setAllDays(true)}
              accessibilityRole="button"
              accessibilityLabel={t('sport.moreDates')}
              style={styles.date}
            >
              <Feather name="calendar" size={18} color={colors.ink2} />
            </Pressable>
          ) : null}
        </ScrollView>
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
                  {t(byPrice ? 'sport.cheapest' : 'sport.nearest')}
                </AppText>
              </Pressable>
            </View>
            {results.map(({ venue, sport }) => (
              <VenueCard
                key={venue.id}
                venue={venue}
                sport={sport}
                slots={freeHoursOn(venue, sport, dayFrom(now, day), now)}
                openNow={now.getHours() >= venue.opens && now.getHours() < venue.closes}
                onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id, sport: sportCode } })}
                onPressSlot={(hour) =>
                  router.push({
                    pathname: '/book/[venueId]',
                    params: { venueId: venue.id, sport: sportCode, day: String(day), hour: String(hour) },
                  })
                }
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
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingTop: 8, gap: 12 },
  titles: { flex: 1 },
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dates: { paddingHorizontal: gutter, paddingVertical: 14, gap: 10 },
  date: {
    height: 42,
    minWidth: 52,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.white,
  },
  dateOn: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  list: { padding: gutter, gap: 14 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { marginTop: 48 },
});
