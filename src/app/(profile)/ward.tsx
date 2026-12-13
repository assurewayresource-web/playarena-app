import Feather from '@expo/vector-icons/Feather';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Radio } from '@/components/Radio';
import { SearchField } from '@/components/SearchField';
import { SoonPill } from '@/components/SoonPill';
import { StepScaffold } from '@/components/StepScaffold';
import { LAUNCH_WARD_ID, getLocation, getWard, isOpenWard, wardsOf } from '@/features/location/catalog';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

/** Screen 10 — Select your ward. */
export default function SelectWard() {
  const { t, i18n } = useTranslation();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const setWard = useProfileStore((s) => s.setWard);

  const location = getLocation(profile?.locationId);
  const wards = useMemo(() => (location ? wardsOf(location.id) : []), [location]);

  // Preselect the launch ward when it belongs to this area (it's the only one that can be chosen).
  const [selected, setSelected] = useState<string | null>(() =>
    wardsOf(location?.id ?? '').some((w) => w.id === LAUNCH_WARD_ID) ? LAUNCH_WARD_ID : null,
  );
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const q = query.trim().replace(/^ward\s*/i, '');
    return q ? wards.filter((w) => String(w.number).includes(q)) : wards;
  }, [wards, query]);

  if (!user || !profile) return <Redirect href="/welcome" />;
  if (!location) return <Redirect href="/location" />;

  const areaName = i18n.language === 'ta' ? location.nameTa : location.nameEn;
  const selectedWard = getWard(selected);

  const onConfirm = () => {
    if (!selectedWard) return;
    setWard(user.uid, selectedWard.id);
    // Changing area from Home returns there; first-time setup continues to notifications.
    if (from === 'home') router.dismissTo('/home');
    else if (profile.notifications) router.replace('/home');
    else router.replace('/notifications');
  };

  return (
    <StepScaffold
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/location'))}
      headerExtra={
        <View style={styles.chipRow}>
          <View style={styles.chip}>
            <Feather name="map-pin" size={14} color={colors.primary} />
            <AppText variant="label" weight="semibold" color={colors.primary}>
              {areaName}
            </AppText>
          </View>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/location'))}
            accessibilityRole="button"
            accessibilityLabel={t('ward.changeArea', { name: areaName })}
            hitSlop={10}
          >
            <AppText variant="label" weight="semibold" color={colors.primary}>
              {t('ward.change')}
            </AppText>
          </Pressable>
        </View>
      }
      footer={
        <Button
          label={selectedWard ? t('ward.confirm', { n: selectedWard.number }) : t('ward.confirmNone')}
          onPress={onConfirm}
          disabled={!selectedWard}
        />
      }
    >
      <AppText variant="title" accessibilityRole="header">
        {t('ward.title')}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
        {t('ward.subtitle')}
      </AppText>

      <View style={styles.search}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t('ward.search')}
          clearLabel={t('location.clearSearch')}
          keyboardType="number-pad"
        />
      </View>

      <AppText variant="label" color={colors.muted} style={styles.section}>
        {t('ward.zone', { name: areaName, count: wards.length })}
      </AppText>

      {visible.length === 0 ? (
        <AppText variant="bodyLg" color={colors.muted} style={styles.empty} accessibilityLiveRegion="polite">
          {t('ward.noResults', { q: query.trim() })}
        </AppText>
      ) : (
        <View style={styles.list}>
          {visible.map((w) => {
            const soon = !isOpenWard(w.id);
            const isSelected = selected === w.id;
            const detail = w.venues === 0 ? t('ward.noVenues') : t('ward.live', { count: w.venues });
            return (
              <Pressable
                key={w.id}
                disabled={soon}
                onPress={() => setSelected(w.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected, disabled: soon }}
                accessibilityLabel={`${t('ward.name', { n: w.number })}. ${detail}`}
                style={[styles.card, isSelected && styles.cardSelected]}
              >
                <View style={[styles.numTile, isSelected && styles.numTileSelected]}>
                  <AppText variant="heading" weight="bold" color={isSelected ? colors.primary : colors.ink2}>
                    {w.number}
                  </AppText>
                </View>
                <View style={styles.flex}>
                  <AppText variant="heading" weight="bold" color={soon ? colors.ink2 : colors.ink}>
                    {t('ward.name', { n: w.number })}
                  </AppText>
                  <AppText variant="body" color={colors.muted}>
                    {detail}
                  </AppText>
                </View>
                {soon ? <SoonPill label={t('ward.soon')} /> : <Radio selected={isSelected} />}
              </Pressable>
            );
          })}
        </View>
      )}
    </StepScaffold>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.primary50,
  },
  subtitle: { marginTop: 8 },
  search: { marginTop: 22 },
  section: { marginTop: 24, marginBottom: 12 },
  empty: { paddingVertical: 24 },
  list: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 84,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  cardSelected: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  numTile: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.bg2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numTileSelected: { backgroundColor: colors.white },
});
