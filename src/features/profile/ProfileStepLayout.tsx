import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { colors, gutter } from '@/theme/tokens';

type Props = {
  step: 1 | 2;
  onBack: () => void;
  children: ReactNode;
  /** Sticky bottom area (Continue / Finish), separated by a hairline as in screens 6–8. */
  footer: ReactNode;
};

const STEPS = 2;

/** Shared chrome for the two "Create profile" steps: back button, title, step label, progress segments. */
export function ProfileStepLayout({ step, onBack, children, footer }: Props) {
  const { t } = useTranslation();
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.header}>
        <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={onBack} style={styles.back} />
        <View style={styles.titles} accessible accessibilityRole="header">
          <AppText variant="heading" weight="bold" align="center">
            {t('profile.title')}
          </AppText>
          <AppText variant="body" color={colors.muted} align="center">
            {t('profile.step', { n: step, total: STEPS })}
          </AppText>
        </View>
      </View>
      <View
        style={styles.progress}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: STEPS, now: step }}
      >
        {Array.from({ length: STEPS }, (_, i) => i + 1).map((i) => (
          <View key={i} style={[styles.segment, i <= step && styles.segmentDone]} />
        ))}
      </View>

      {/* Android is edge-to-edge (RN 0.88), so the window no longer resizes for the keyboard: pad on both platforms. */}
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  header: { minHeight: 56, justifyContent: 'center', paddingHorizontal: gutter, marginTop: 8 },
  back: { position: 'absolute', left: gutter, zIndex: 1 },
  titles: { alignItems: 'center', paddingHorizontal: 56 },
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: gutter, marginTop: 14 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  segmentDone: { backgroundColor: colors.primary },
  content: { paddingHorizontal: gutter, paddingTop: 24, paddingBottom: 24 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: gutter,
    paddingTop: 14,
    paddingBottom: 8,
    backgroundColor: colors.bg,
  },
});
