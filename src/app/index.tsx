import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Emblem, Wordmark } from '@/components/Logo';
import { routeForUser, useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { colors, radius } from '@/theme/tokens';

const MIN_SPLASH_MS = 1400;
const BAR_WIDTH = 128;

type PersistedStore = { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } };

function useHydrated(store: PersistedStore) {
  const [hydrated, setHydrated] = useState(() => store.persist.hasHydrated());
  useEffect(() => {
    if (hydrated) return;
    return store.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated, store]);
  return hydrated;
}

/** Screen 1 — Splash. Resolves the session, then routes (§5.1 step 7). */
export default function Splash() {
  const { t } = useTranslation();
  const sessionReady = useSession((s) => s.ready);
  const user = useSession((s) => s.user);
  const settingsHydrated = useHydrated(useSettings);
  const profilesHydrated = useHydrated(useProfileStore);
  const hydrated = settingsHydrated && profilesHydrated;
  const [minTimeDone, setMinTimeDone] = useState(false);

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: MIN_SPLASH_MS, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) scheduleOnRN(setMinTimeDone, true);
    });
  }, [progress]);
  const barStyle = useAnimatedStyle(() => ({ width: BAR_WIDTH * (0.15 + 0.85 * progress.value) }));

  useEffect(() => {
    if (!minTimeDone || !sessionReady || !hydrated) return;
    // TODO(screen 12): send returning users with a completed profile to Home instead of /location.
    router.replace(user ? routeForUser(user.uid) : '/welcome');
  }, [minTimeDone, sessionReady, hydrated, user]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center} accessible accessibilityLabel={`PlayArena. ${t('brand.tagline')}`}>
        {/* Screen 1: emblem, government name (Tamil + English), divider, wordmark, tagline */}
        <Emblem height={128} />
        <AppText weight="bold" style={styles.govTa} align="center">
          {t('brand.govTa')}
        </AppText>
        <AppText variant="caption" weight="semibold" color={colors.ink2} align="center" style={styles.govEn}>
          {t('brand.govEn')}
        </AppText>
        <View style={styles.divider} />
        <View style={styles.wordmark}>
          <Wordmark size={40} />
        </View>
        <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.tagline}>
          {t('brand.tagline')}
        </AppText>
      </View>

      <View style={styles.footer}>
        <View style={styles.track} accessibilityRole="progressbar">
          <Animated.View style={[styles.bar, barStyle]} />
        </View>
        <View style={styles.pill}>
          <Feather name="map-pin" size={16} color={colors.primary} />
          <AppText variant="bodyLg" weight="bold">
            {t('brand.location')}
          </AppText>
          <AppText variant="bodyLg" color={colors.muted}>
            · {t('brand.city')}
          </AppText>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  govTa: { marginTop: 20, fontSize: 18, lineHeight: 26 },
  govEn: { marginTop: 2, fontSize: 13, letterSpacing: 1.6 },
  divider: { width: 46, height: 1, backgroundColor: colors.line, marginTop: 20 },
  wordmark: { marginTop: 18 },
  tagline: { marginTop: 8 },
  footer: { alignItems: 'center', paddingBottom: 32, gap: 24 },
  track: { width: BAR_WIDTH, height: 3, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' },
  bar: { height: 3, borderRadius: 2, backgroundColor: colors.primary },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg3,
  },
});
