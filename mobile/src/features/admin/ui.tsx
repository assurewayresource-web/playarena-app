import type { ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { TopBar } from '@/components/TopBar';
import { colors, gutter, radius } from '@/theme/tokens';

/** Back bar, scrolling body and an optional pinned button, as on screens 39–44. */
/** `root` = a main tab of the admin area: no back button, so it never leads back to the customer side. */
export function AdminPage({ title, subtitle, footer, children, root }: { title: string; subtitle?: string; footer?: ReactNode; children: ReactNode; root?: boolean }) {
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={title} noBack={root} />
      {subtitle ? (
        <AppText variant="body" color={colors.muted} align="center">
          {subtitle}
        </AppText>
      ) : null}
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  return (
    <View style={styles.segments}>
      {options.map((o) => (
        <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityRole="radio" accessibilityState={{ checked: o.key === value }} style={[styles.segment, o.key === value && styles.segmentOn]}>
          <AppText variant="body" weight="semibold" color={o.key === value ? colors.ink : colors.muted} numberOfLines={1}>
            {o.label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/** [−] value [+] for hours and counts. */
export function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus?: () => void; onPlus?: () => void }) {
  return (
    <View style={[adminStyles.flex, { gap: 8 }]}>
      <Label>{label}</Label>
      <View style={[adminStyles.card, styles.stepper]}>
        <Pressable onPress={onMinus} disabled={!onMinus} accessibilityRole="button" accessibilityLabel="−" hitSlop={6} style={[styles.stepBtn, !onMinus && styles.stepOff]}>
          <AppText variant="bodyLg" weight="bold">
            −
          </AppText>
        </Pressable>
        <AppText variant="bodyLg" weight="semibold" align="center" numberOfLines={1} style={styles.stepValue}>
          {value}
        </AppText>
        <Pressable onPress={onPlus} disabled={!onPlus} accessibilityRole="button" accessibilityLabel="+" hitSlop={6} style={[styles.stepBtn, !onPlus && styles.stepOff]}>
          <AppText variant="bodyLg" weight="bold">
            +
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

/** One-of-many choices as a tidy two-column grid of equal-size tiles (long names wrap to two lines). */
export function OptionGrid<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T | null; onChange: (key: T) => void }) {
  return (
    <View style={styles.optionGrid} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.option, on && styles.optionOn]}>
            <AppText variant="body" weight={on ? 'semibold' : 'medium'} color={on ? colors.primary : colors.ink2} numberOfLines={2} align="center">
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Label({ children }: { children: string }) {
  return (
    <AppText variant="label" color={colors.ink2}>
      {children}
    </AppText>
  );
}

export function Badge({ label, tone }: { label: string; tone: 'success' | 'warning' | 'plain' }) {
  const c = tone === 'success' ? [colors.success, colors.successBg] : tone === 'warning' ? [colors.warning, colors.warningBg] : [colors.muted, colors.bg2];
  return (
    <View style={[styles.badge, { backgroundColor: c[1] }]}>
      <AppText variant="caption" weight="semibold" color={c[0]}>
        {label}
      </AppText>
    </View>
  );
}

/** Spinner, or the error with a retry, until a query has data. */
export function Loading({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useTranslation();
  if (!error) return <ActivityIndicator size="large" color={colors.primary} style={styles.loading} />;
  return (
    <View style={styles.loading}>
      <AppText variant="bodyLg" color={colors.muted} align="center">
        {t('admin.loadFailed')}
      </AppText>
      <Button variant="outline" label={t('admin.retry')} onPress={retry} />
    </View>
  );
}

export const showFailure = (title: string) => (e: unknown) => Alert.alert(title, e instanceof Error ? e.message : String(e));

export const adminStyles = StyleSheet.create({
  card: { padding: 16, gap: 10, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  flex: { flex: 1 },
});

const styles = StyleSheet.create({
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { width: '48%', flexGrow: 1, minHeight: 52, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.white },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  safe: { flex: 1, backgroundColor: colors.bg3 },
  content: { padding: gutter, paddingBottom: 32, gap: 14 },
  footer: { paddingHorizontal: gutter, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, gap: 4 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  stepOff: { opacity: 0.4 },
  stepValue: { flex: 1 },
  segments: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: radius.lg, backgroundColor: colors.bg2 },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  segmentOn: { backgroundColor: colors.white },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  loading: { marginTop: 48, gap: 16 },
});
