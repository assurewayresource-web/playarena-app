import Feather from '@expo/vector-icons/Feather';
import * as Location from 'expo-location';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Radio } from '@/components/Radio';
import { SearchField } from '@/components/SearchField';
import { SoonPill } from '@/components/SoonPill';
import { StepScaffold } from '@/components/StepScaffold';
import {
  CITY,
  LAUNCH_LOCATION_ID,
  LOCATIONS,
  isOpenLocation,
  nearestLocation,
  type LocationEntry,
} from '@/features/location/catalog';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

type Gps =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'found'; name: string }
  | { state: 'denied' | 'error' | 'outside' }
  | { state: 'soon'; name: string };

const GPS_TIMEOUT_MS = 15_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(id);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

/** Screen 9 — Select your location. */
export default function SelectLocation() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  /** 'home' when opened from the Home header to change area (not part of first-time setup). */
  const { from } = useLocalSearchParams<{ from?: string }>();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const setLocation = useProfileStore((s) => s.setLocation);
  const reopenProfile = useProfileStore((s) => s.reopenProfile);

  // The launch area is preselected, as in the mock.
  const [selected, setSelected] = useState<string>(LAUNCH_LOCATION_ID);
  const [query, setQuery] = useState('');
  const [gps, setGps] = useState<Gps>({ state: 'idle' });

  const nameOf = (l: LocationEntry) => (ta ? l.nameTa : l.nameEn);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LOCATIONS;
    return LOCATIONS.filter((l) => l.nameEn.toLowerCase().includes(q) || l.nameTa.includes(q));
  }, [query]);

  if (!user || !profile) return <Redirect href="/welcome" />;

  const detail = (l: LocationEntry) => {
    const parts: string[] = [];
    if (l.wardCount) parts.push(t('location.wards', { count: l.wardCount }));
    parts.push(t('location.venues', { count: l.venues }));
    if (l.courts) parts.push(t('location.courts', { count: l.courts }));
    return parts.join(' · ');
  };

  const detectLocation = async () => {
    setGps({ state: 'loading' });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setGps({ state: 'denied' });
      // A recent fix is enough to pick an area. High accuracy uses GPS as well as network location.
      const pos =
        (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 })) ??
        (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), GPS_TIMEOUT_MS));
      const near = nearestLocation(pos.coords.latitude, pos.coords.longitude);
      if (!near) return setGps({ state: 'outside' });
      if (!isOpenLocation(near.id)) return setGps({ state: 'soon', name: ta ? near.nameTa : near.nameEn });
      setSelected(near.id);
      setQuery('');
      setGps({ state: 'found', name: ta ? near.nameTa : near.nameEn });
    } catch {
      setGps({ state: 'error' });
    }
  };

  const gpsMessage = (() => {
    switch (gps.state) {
      case 'loading':
        return t('location.detecting');
      case 'found':
        return t('location.found', { name: gps.name });
      case 'soon':
        return t('location.soonNearest', { name: gps.name });
      case 'denied':
        return t('location.denied');
      case 'outside':
        return t('location.outside');
      case 'error':
        return t('location.unavailable');
      default:
        return null;
    }
  })();

  const onBack = () => {
    if (from === 'home') return router.back();
    // Back reopens the saved profile answers so the Create profile steps can be edited again.
    reopenProfile(user.uid);
    if (router.canGoBack()) router.back();
    else router.replace('/sports');
  };

  // No ward step (owner decision, 13 Dec 2026): the area is the last place choice.
  const onNext = () => {
    setLocation(user.uid, selected);
    // Changing area from Home returns there; first-time setup continues to notifications.
    if (from === 'home') router.back();
    else if (profile.notifications) router.replace('/home');
    else router.replace('/notifications');
  };

  return (
    <StepScaffold
      onBack={onBack}
      footer={<Button label={t('location.next')} onPress={onNext} disabled={!isOpenLocation(selected)} />}
    >
      <AppText variant="title" accessibilityRole="header">
        {t('location.title')}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
        {t('location.subtitle')}
      </AppText>

      <View style={styles.search}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t('location.search')}
          clearLabel={t('location.clearSearch')}
        />
      </View>

      <Pressable
        onPress={() => void detectLocation()}
        disabled={gps.state === 'loading'}
        accessibilityRole="button"
        accessibilityLabel={`${t('location.useCurrent')}. ${t('location.useCurrentHint')}`}
        style={({ pressed }) => [styles.gpsRow, pressed && { opacity: 0.7 }]}
      >
        <View style={styles.gpsIcon}>
          {gps.state === 'loading' ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Feather name="crosshair" size={24} color={colors.primary} />
          )}
        </View>
        <View style={styles.flex}>
          <AppText variant="heading" weight="bold" color={colors.primary}>
            {t('location.useCurrent')}
          </AppText>
          <AppText variant="body" color={colors.muted}>
            {t('location.useCurrentHint')}
          </AppText>
        </View>
      </Pressable>
      {gpsMessage ? (
        <AppText
          variant="body"
          color={gps.state === 'found' ? colors.success : gps.state === 'loading' ? colors.muted : colors.warning}
          style={styles.gpsMessage}
          accessibilityLiveRegion="polite"
        >
          {gpsMessage}
        </AppText>
      ) : null}

      <AppText variant="label" color={colors.muted} style={styles.section}>
        {t('location.available', { city: ta ? CITY.ta : CITY.en })}
      </AppText>

      {visible.length === 0 ? (
        <AppText variant="bodyLg" color={colors.muted} style={styles.empty} accessibilityLiveRegion="polite">
          {t('location.noResults', { q: query.trim() })}
        </AppText>
      ) : (
        visible.map((l, i) => {
          const soon = !isOpenLocation(l.id);
          const isSelected = selected === l.id;
          return (
            <Pressable
              key={l.id}
              disabled={soon}
              onPress={() => setSelected(l.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected, disabled: soon }}
              accessibilityLabel={`${nameOf(l)}. ${detail(l)}`}
              style={[styles.row, i < visible.length - 1 && styles.rowDivider]}
            >
              <View style={styles.pinTile}>
                <Feather name="map-pin" size={22} color={soon ? colors.muted2 : colors.ink} />
              </View>
              <View style={styles.flex}>
                <AppText variant="heading" weight="bold" color={soon ? colors.muted2 : colors.ink}>
                  {nameOf(l)}
                </AppText>
                <AppText variant="body" color={soon ? colors.muted2 : colors.muted}>
                  {detail(l)}
                </AppText>
              </View>
              {soon ? <SoonPill label={t('location.soon')} /> : <Radio selected={isSelected} />}
            </Pressable>
          );
        })
      )}
    </StepScaffold>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  subtitle: { marginTop: 8 },
  search: { marginTop: 22 },
  gpsRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18 },
  gpsIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsMessage: { marginTop: 10 },
  section: { marginTop: 24, marginBottom: 4 },
  empty: { paddingVertical: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, minHeight: 76 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  pinTile: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.bg2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
