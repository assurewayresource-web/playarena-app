import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { LogoLockup } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { HeroSportChip } from '@/components/SportChip';
import { colors, radius } from '@/theme/tokens';

// Placeholder photo from the screen PDF (Wikimedia, CC BY-SA — see assets/images/CREDITS.md).
// Replace with a real PlayArena venue photo before release (§11, §17 #4).
const HERO = require('../../../assets/images/welcome-hero.jpg');

/** Screen 2 — Welcome. */
export default function Welcome() {
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.language === 'ta' ? t('language.taNative') : t('language.enNative');

  return (
    <Screen scroll>
      <View style={styles.header}>
        <LogoLockup />
        <Pressable
          onPress={() => router.push('/language')}
          accessibilityRole="button"
          accessibilityLabel={t('welcome.changeLanguage', { language: currentLanguage })}
          hitSlop={6}
          style={({ pressed }) => [styles.langPill, pressed && { backgroundColor: colors.bg3 }]}
        >
          <Feather name="globe" size={18} color={colors.ink2} />
          <AppText variant="bodyLg" weight="medium" color={colors.ink2}>
            {currentLanguage}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.hero}>
        <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 1 1">
          <Defs>
            <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.35" stopColor={colors.ink} stopOpacity="0" />
              <Stop offset="1" stopColor={colors.ink} stopOpacity="0.45" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="1" height="1" fill="url(#shade)" />
        </Svg>

        <View style={styles.badge}>
          <AppText variant="body" weight="semibold" color={colors.primary}>
            {t('welcome.liveBadge')}
          </AppText>
        </View>

        <View style={styles.chips}>
          <View style={styles.chipRow}>
            <HeroSportChip code="badminton" />
            <HeroSportChip code="table_tennis" />
          </View>
          <View style={styles.chipRow}>
            <HeroSportChip code="chess" />
            <HeroSportChip code="boxing" />
          </View>
        </View>
      </View>

      <AppText variant="display" style={styles.title} accessibilityRole="header">
        {t('welcome.title')}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
        {t('welcome.subtitle')}
      </AppText>

      <View style={styles.actions}>
        <Button label={t('welcome.getStarted')} onPress={() => router.push('/language?next=sign-in')} />
        <Button label={t('welcome.haveAccount')} variant="ghost" onPress={() => router.push('/sign-in')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 20,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  hero: {
    aspectRatio: 1.02,
    maxHeight: 380,
    borderRadius: radius.hero,
    overflow: 'hidden',
    backgroundColor: colors.primary900,
    justifyContent: 'space-between',
    padding: 18,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginLeft: 12,
  },
  chips: { gap: 10 },
  chipRow: { flexDirection: 'row', gap: 10 },
  title: { marginTop: 28 },
  subtitle: { marginTop: 10 },
  actions: { marginTop: 'auto', paddingTop: 28, paddingBottom: 8, gap: 12 },
});
