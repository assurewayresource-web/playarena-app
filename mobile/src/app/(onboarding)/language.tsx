import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { deviceLanguage, type Language } from '@/i18n';
import { useSettings } from '@/stores/settings';
import { colors, gutter, radius } from '@/theme/tokens';

type Option = { code: Language; native: 'language.enNative' | 'language.taNative'; local: 'language.en' | 'language.ta' };
const OPTIONS: Option[] = [
  { code: 'en', native: 'language.enNative', local: 'language.en' },
  { code: 'ta', native: 'language.taNative', local: 'language.ta' },
];

/**
 * Screen 3 — Choose language (bottom sheet).
 * Opened from Welcome's language pill, and from "Get started" with ?next=sign-in.
 */
export default function ChooseLanguage() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const saved = useSettings((s) => s.language);
  const setLanguage = useSettings((s) => s.setLanguage);
  const [selected, setSelected] = useState<Language>(saved ?? deviceLanguage());

  const close = () => (router.canGoBack() ? router.back() : router.replace('/welcome'));
  const onContinue = () => {
    setLanguage(selected);
    if (next === 'sign-in') router.replace('/sign-in');
    else close();
  };

  return (
    <View style={styles.root}>
      <Animated.View entering={FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrim]}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
      </Animated.View>

      <Animated.View
        entering={SlideInDown.duration(260)}
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
        accessibilityViewIsModal
      >
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <AppText variant="sheetTitle" accessibilityRole="header">
              {t('language.title')}
            </AppText>
            <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
              {t('language.subtitle')}
            </AppText>
          </View>
          <IconButton icon="x" appearance="filled" accessibilityLabel={t('common.close')} onPress={close} />
        </View>

        <View style={styles.options} accessibilityRole="radiogroup">
          {OPTIONS.map((o) => {
            const isSelected = o.code === selected;
            return (
              <Pressable
                key={o.code}
                onPress={() => setSelected(o.code)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${t(o.native)}, ${t(o.local)}`}
                style={[styles.option, isSelected && styles.optionSelected]}
              >
                <View style={styles.optionText}>
                  <AppText variant="heading" weight="bold">
                    {t(o.native)}
                  </AppText>
                  <AppText variant="body" color={colors.muted}>
                    {t(o.local)}
                  </AppText>
                </View>
                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                  {isSelected ? <View style={styles.radioDot} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Button label={t('common.continue')} onPress={onContinue} style={styles.cta} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: gutter,
    paddingTop: 10,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 18 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headerText: { flex: 1, paddingTop: 4 },
  subtitle: { marginTop: 4 },
  options: { marginTop: 20, gap: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 72,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  optionText: { flex: 1, gap: 2 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.muted2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderWidth: 0, backgroundColor: colors.primary },
  radioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.white },
  cta: { marginTop: 20 },
});
