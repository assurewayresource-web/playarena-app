import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, gutter } from '@/theme/tokens';
import { IconButton } from './IconButton';

type Props = {
  onBack?: () => void;
  /** Shown below the back button (e.g. the area chip on screen 10). */
  headerExtra?: ReactNode;
  children: ReactNode;
  /** Sticky bottom action, separated by a hairline as in the mocks. */
  footer: ReactNode;
};

/** Back button + scrolling content + sticky footer, used by onboarding screens 9–10. */
export function StepScaffold({ onBack, headerExtra, children, footer }: Props) {
  const { t } = useTranslation();
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.header}>
        {onBack ? <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={onBack} /> : null}
        {headerExtra}
      </View>
      {/* Android is edge-to-edge, so the window no longer resizes for the keyboard: pad on both platforms. */}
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
  // Back button, with any extra (area chip) on its own line below it, as on screen 10.
  header: { alignItems: 'flex-start', gap: 12, paddingHorizontal: gutter, marginTop: 8, minHeight: 44 },
  content: { paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 20 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: gutter,
    paddingTop: 14,
    paddingBottom: 8,
    backgroundColor: colors.bg,
  },
});
