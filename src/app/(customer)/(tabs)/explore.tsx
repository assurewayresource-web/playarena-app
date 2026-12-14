import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { IconButton } from '@/components/IconButton';
import { SearchField } from '@/components/SearchField';
import { SPORT_ICONS } from '@/components/SportChip';
import { SPORT_CODES } from '@/features/profile/types';
import { DEFAULT_FILTERS, type SearchFilters, type SportFilter, type When } from '@/features/search/query';
import { searchVenues } from '@/features/search/results';
import { freeSlotCount } from '@/features/venues/availability';
import { useDiscover } from '@/stores/discover';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const WHENS: When[] = ['today', 'tomorrow', 'weekend'];
const PARTS = ['morning', 'afternoon', 'evening'] as const;
const POPULAR = 3;

/** Screen 15 — Search (the Explore tab). */
export default function Explore() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const recent = useDiscover((s) => s.recent);
  const addRecent = useDiscover((s) => s.addRecent);
  const removeRecent = useDiscover((s) => s.removeRecent);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  if (!profile) return null; // the group layout redirects

  const popular = searchVenues(profile.locationId, DEFAULT_FILTERS, { words: [] }, now)
    .map((hit) => ({ ...hit, left: freeSlotCount(hit.venue, hit.sport, now, now) }))
    .sort((a, b) => (b.venue.rating ?? 0) - (a.venue.rating ?? 0) || b.left - a.left)
    .slice(0, POPULAR);

  const submit = (text: string) => {
    addRecent(text);
    router.push({
      pathname: '/search-results',
      params: { q: text.trim(), sport: filters.sport, when: filters.when, part: filters.part },
    });
  };
  const goBack = () => (router.canGoBack() ? router.back() : router.navigate('/home'));
  const setSport = (sport: SportFilter) => setFilters((f) => ({ ...f, sport }));

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={goBack} />
        <View style={styles.flex}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('search.placeholder')}
            clearLabel={t('search.clear')}
            autoFocus={focus === '1'}
            onSubmitEditing={() => submit(query)}
          />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
      >
        {(['all', ...SPORT_CODES] as const).map((code) => {
          const on = filters.sport === code;
          return (
            <Pressable
              key={code}
              onPress={() => setSport(code)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <AppText variant="bodyLg" weight={on ? 'semibold' : 'medium'} color={on ? colors.primary : colors.muted}>
                {code === 'all' ? t('search.all') : t(`sports.${code}`)}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.bleed}
          contentContainerStyle={styles.chips}
        >
          {WHENS.map((when) => (
            <Chip
              key={when}
              label={t(`search.${when}`)}
              selected={filters.when === when}
              onPress={() => setFilters((f) => ({ ...f, when }))}
            />
          ))}
          {PARTS.map((part) => (
            <Chip
              key={part}
              label={t(`search.${part}`)}
              selected={filters.part === part}
              onPress={() => setFilters((f) => ({ ...f, part: f.part === part ? 'any' : part }))}
            />
          ))}
        </ScrollView>

        {recent.length > 0 ? (
          <>
            <AppText variant="body" weight="semibold" color={colors.muted} style={styles.section}>
              {t('search.recent')}
            </AppText>
            {recent.map((q) => (
              <View key={q} style={styles.recentRow}>
                <Pressable onPress={() => submit(q)} accessibilityRole="button" style={styles.recentText}>
                  <Feather name="clock" size={18} color={colors.muted2} />
                  <AppText variant="bodyLg" weight="medium" numberOfLines={1} style={styles.flex}>
                    {q}
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => removeRecent(q)}
                  accessibilityRole="button"
                  accessibilityLabel={t('search.removeRecent', { q })}
                  hitSlop={12}
                >
                  <Feather name="x" size={18} color={colors.muted2} />
                </Pressable>
              </View>
            ))}
          </>
        ) : null}

        {popular.length > 0 ? (
          <>
            <AppText variant="body" weight="semibold" color={colors.muted} style={styles.section}>
              {t('search.popular')}
            </AppText>
            {popular.map(({ venue, sport, left }) => {
              const name = ta ? venue.nameTa : venue.nameEn;
              return (
                <Pressable
                  key={`${venue.id}-${sport.code}`}
                  onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id, sport: sport.code } })}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.popular, pressed && styles.pressed]}
                >
                  <View style={styles.popularIcon}>
                    <MaterialCommunityIcons name={SPORT_ICONS[sport.code]} size={24} color={colors.primary} />
                  </View>
                  <View style={styles.flex}>
                    <AppText variant="bodyLg" weight="bold" numberOfLines={1}>
                      {t(`sports.${sport.code}`)} · {name}
                    </AppText>
                    <AppText variant="body" color={left ? colors.muted : colors.error}>
                      {left ? t('search.slotsLeft', { count: left }) : t('search.fullToday')}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </>
        ) : (
          <AppText variant="body" color={colors.muted} style={styles.section}>
            {t('search.noArea')}
          </AppText>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 8 },
  tabsScroll: {
    flexGrow: 0,
    marginTop: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  tabs: { paddingHorizontal: gutter, gap: 22 },
  tab: { paddingVertical: 10, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.primary },
  content: { paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 28 },
  bleed: { marginHorizontal: -gutter },
  chips: { paddingHorizontal: gutter, gap: 8 },
  section: { marginTop: 24, marginBottom: 6 },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  recentText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  popular: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bg3 },
  popularIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
