import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { IconButton } from '@/components/IconButton';
import { SearchField } from '@/components/SearchField';
import { SlotChip } from '@/components/SlotChip';
import { getLocation, getWard } from '@/features/location/catalog';
import { SPORT_CODES } from '@/features/profile/types';
import {
  DEFAULT_FILTERS,
  isSportFilter,
  parseQuery,
  type SearchFilters,
  type When,
} from '@/features/search/query';
import { EventCard } from '@/features/events/EventCard';
import { useLiveEvents } from '@/features/events/load';
import { dayOffsetFor, searchEvents, searchVenues, type SearchHit } from '@/features/search/results';
import { useDiscover } from '@/stores/discover';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const WHENS: When[] = ['today', 'tomorrow', 'weekend', 'nextWeek'];
const PARTS = ['any', 'morning', 'afternoon', 'evening'] as const;
const SLOT_CHIPS = 3;

/** Typed words like "evening" become filters; chips already set by the user stay as they are. */
function withQuery(filters: SearchFilters, q: string): SearchFilters {
  const p = parseQuery(q);
  return {
    sport: p.sport && filters.sport === 'all' ? p.sport : filters.sport,
    when: p.when && filters.when === 'today' ? p.when : filters.when,
    part: p.part && filters.part === 'any' ? p.part : filters.part,
  };
}

function filtersFromParams(p: { sport?: string; when?: string; part?: string }): SearchFilters {
  return {
    sport: isSportFilter(p.sport) ? p.sport : DEFAULT_FILTERS.sport,
    when: WHENS.includes(p.when as When) ? (p.when as When) : DEFAULT_FILTERS.when,
    part: PARTS.includes(p.part as (typeof PARTS)[number]) ? (p.part as SearchFilters['part']) : DEFAULT_FILTERS.part,
  };
}

/** Screen 16 — Search results. */
export default function SearchResults() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const params = useLocalSearchParams<{ q?: string; sport?: string; when?: string; part?: string }>();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const addRecent = useDiscover((s) => s.addRecent);
  const [query, setQuery] = useState(params.q ?? '');
  const [filters, setFilters] = useState<SearchFilters>(() => withQuery(filtersFromParams(params), params.q ?? ''));
  const [sheet, setSheet] = useState(false);
  const [now] = useState(() => new Date());
  const liveEvents = useLiveEvents((s) => s.events);

  if (!profile) return null; // the group layout redirects

  const events = parseQuery(query).words.length ? [] : searchEvents(profile.locationId, filters, liveEvents, now);
  const hits = searchVenues(profile.locationId, filters, parseQuery(query), now);
  const dayOffset = dayOffsetFor(filters.when, now);
  const activeFilters =
    Number(filters.sport !== DEFAULT_FILTERS.sport) +
    Number(filters.when !== DEFAULT_FILTERS.when) +
    Number(filters.part !== DEFAULT_FILTERS.part);
  const summary = [
    t('search.resultCount', { count: hits.length }),
    t(`search.${filters.when}`),
    ...(filters.part !== 'any' ? [t(`search.${filters.part}`)] : []),
  ].join(' · ');

  const submit = () => {
    addRecent(query);
    setFilters((f) => withQuery(f, query));
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={() => router.back()} />
        <View style={styles.flex}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('search.placeholder')}
            clearLabel={t('search.clear')}
            onSubmitEditing={submit}
          />
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        <View style={styles.summary}>
          <AppText variant="body" color={colors.muted} style={styles.flex}>
            {summary}
          </AppText>
          <Pressable onPress={() => setSheet(true)} accessibilityRole="button" style={styles.filterButton}>
            <Feather name="sliders" size={16} color={colors.ink} />
            <AppText variant="body" weight="semibold">
              {activeFilters ? t('search.filtersCount', { count: activeFilters }) : t('search.filters')}
            </AppText>
          </Pressable>
        </View>

        {events.length > 0 ? (
          <>
            <AppText variant="body" weight="semibold" color={colors.muted}>
              {t('search.events')}
            </AppText>
            {events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </>
        ) : null}

        {hits.length === 0 && events.length === 0 ? (
          <View style={styles.empty}>
            <AppText variant="heading" weight="bold" align="center">
              {t('search.noResults')}
            </AppText>
            <AppText variant="body" color={colors.muted} align="center">
              {t('search.noResultsHint')}
            </AppText>
            {activeFilters ? (
              <Button label={t('search.clearFilters')} variant="outline" onPress={() => setFilters(DEFAULT_FILTERS)} style={styles.clear} />
            ) : null}
          </View>
        ) : (
          hits.map((hit) => (
            <ResultCard
              key={`${hit.venue.id}-${hit.sport.code}`}
              hit={hit}
              showSport={filters.sport === 'all'}
              ta={ta}
              onPress={() => router.push({ pathname: '/venue/[id]', params: { id: hit.venue.id, sport: hit.sport.code } })}
              onPressSlot={(hour) =>
                router.push({
                  pathname: '/book/[venueId]',
                  params: { venueId: hit.venue.id, sport: hit.sport.code, day: String(dayOffset), hour: String(hour) },
                })
              }
            />
          ))
        )}
      </ScrollView>

      <FilterSheet visible={sheet} value={filters} onClose={() => setSheet(false)} onApply={(f) => { setFilters(f); setSheet(false); }} />
    </SafeAreaView>
  );
}

function ResultCard({
  hit,
  showSport,
  ta,
  onPress,
  onPressSlot,
}: {
  hit: SearchHit;
  showSport: boolean;
  ta: boolean;
  onPress: () => void;
  onPressSlot: (hour: number) => void;
}) {
  const { t } = useTranslation();
  const { venue, sport, slots } = hit;
  const name = ta ? venue.nameTa : venue.nameEn;
  const location = getLocation(getWard(venue.wardId)?.locationId);
  const meta = [
    ...(showSport ? [t(`sports.${sport.code}`)] : []),
    location ? (ta ? location.nameTa : location.nameEn) : '',
    t(`venue.${sport.code}`, { count: sport.units }),
    t('search.from', { price: sport.price }),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={styles.card}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}. ${meta}`}>
        <Image source={venue.photos[sport.code] ?? venue.cover} style={styles.photo} contentFit="cover" />
        <View style={styles.cardBody}>
          <View style={styles.nameRow}>
            <AppText variant="heading" weight="bold" numberOfLines={1} style={styles.flex}>
              {name}
            </AppText>
            {venue.rating ? (
              <>
                <MaterialCommunityIcons name="star" size={16} color={colors.accent} />
                <AppText variant="body" weight="bold">
                  {venue.rating}
                </AppText>
              </>
            ) : null}
          </View>
          <AppText variant="body" color={colors.muted} numberOfLines={2}>
            {meta}
          </AppText>
        </View>
      </Pressable>
      <View style={styles.slots}>
        {slots.length ? (
          slots.slice(0, SLOT_CHIPS).map((h) => <SlotChip key={h} hour={h} onPress={() => onPressSlot(h)} />)
        ) : (
          <AppText variant="body" color={colors.muted}>
            {t('venue.noSlots')}
          </AppText>
        )}
      </View>
    </View>
  );
}

function FilterSheet({
  visible,
  value,
  onClose,
  onApply,
}: {
  visible: boolean;
  value: SearchFilters;
  onClose: () => void;
  onApply: (f: SearchFilters) => void;
}) {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const [draft, setDraft] = useState(value);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={() => setDraft(value)}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel={t('common.close')} />
      <View style={[styles.sheet, { paddingBottom: bottom + 16 }]}>
        <View style={styles.sheetHeader}>
          <AppText variant="sheetTitle" style={styles.flex} accessibilityRole="header">
            {t('search.filters')}
          </AppText>
          <IconButton icon="x" appearance="filled" accessibilityLabel={t('common.close')} onPress={onClose} />
        </View>

        <AppText variant="label" color={colors.muted} style={styles.group}>
          {t('search.filterSport')}
        </AppText>
        <View style={styles.wrap}>
          {(['all', ...SPORT_CODES] as const).map((code) => (
            <Chip
              key={code}
              label={code === 'all' ? t('search.all') : t(`sports.${code}`)}
              selected={draft.sport === code}
              onPress={() => setDraft((d) => ({ ...d, sport: code }))}
            />
          ))}
        </View>

        <AppText variant="label" color={colors.muted} style={styles.group}>
          {t('search.filterDay')}
        </AppText>
        <View style={styles.wrap}>
          {WHENS.map((when) => (
            <Chip key={when} label={t(`search.${when}`)} selected={draft.when === when} onPress={() => setDraft((d) => ({ ...d, when }))} />
          ))}
        </View>

        <AppText variant="label" color={colors.muted} style={styles.group}>
          {t('search.filterTime')}
        </AppText>
        <View style={styles.wrap}>
          {PARTS.map((part) => (
            <Chip
              key={part}
              label={part === 'any' ? t('search.anyTime') : t(`search.${part}`)}
              selected={draft.part === part}
              onPress={() => setDraft((d) => ({ ...d, part }))}
            />
          ))}
        </View>

        <View style={styles.sheetActions}>
          <Button label={t('search.reset')} variant="outline" onPress={() => setDraft(DEFAULT_FILTERS)} style={styles.flex} />
          <Button label={t('search.apply')} onPress={() => onApply(draft)} style={styles.flex2} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  flex2: { flex: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 8 },
  list: { paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 28, gap: 14 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  empty: { marginTop: 48, gap: 8, alignItems: 'center' },
  clear: { marginTop: 16, alignSelf: 'stretch' },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  photo: { width: '100%', height: 128 },
  cardBody: { paddingHorizontal: 16, paddingTop: 14, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16, paddingTop: 12 },
  scrim: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    paddingHorizontal: gutter,
    paddingTop: 20,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.bg,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center' },
  group: { marginTop: 20, marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheetActions: { flexDirection: 'row', gap: 12, marginTop: 28 },
});
