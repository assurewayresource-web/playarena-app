import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, gutter } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

const TONES = {
  success: { icon: 'check', fg: colors.success, inner: colors.successBg, ring: '#DCFAE6' },
  error: { icon: 'x', fg: colors.error, inner: colors.errorBg, ring: '#FEE4E2' },
  neutral: { icon: 'check', fg: colors.ink, inner: colors.bg2, ring: colors.bg3 },
} as const;

type Props = {
  tone: keyof typeof TONES;
  title: string;
  subtitle: ReactNode;
  /** Shows the X button. */
  closable?: boolean;
  children: ReactNode;
  footer?: ReactNode;
};

/** Centred outcome layout: confirmed, payment failed, cancelled (screens 24, 25, 30). */
export function ResultScreen({ tone, title, subtitle, closable, children, footer }: Props) {
  const { t } = useTranslation();
  const c = TONES[tone];
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      {closable ? (
        <IconButton icon="x" accessibilityLabel={t('common.close')} onPress={() => router.back()} style={styles.close} />
      ) : null}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={[styles.ring, { backgroundColor: c.ring }]}>
          <View style={[styles.mark, { backgroundColor: c.inner }]}>
            <Feather name={c.icon} size={32} color={c.fg} />
          </View>
        </View>
        <AppText variant="sheetTitle" align="center" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.subtitle}>
          {subtitle}
        </AppText>
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  close: { marginLeft: gutter, marginTop: 8 },
  content: { padding: gutter },
  ring: { alignSelf: 'center', width: 96, height: 96, borderRadius: 48, padding: 10, marginTop: 12, marginBottom: 22 },
  mark: { flex: 1, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  subtitle: { marginTop: 6, marginBottom: 22 },
  footer: { gap: 12, paddingHorizontal: gutter, paddingBottom: 12, paddingTop: 8 },
});
