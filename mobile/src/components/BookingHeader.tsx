import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatCountdown } from '@/lib/format';
import { colors, gutter, radius } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  title: string;
  subtitle: string;
  /** 0 = Slot, 1 = Review, 2 = Pay. */
  step: 0 | 1 | 2;
  /** Seconds left on the slot hold; hidden when null (§5.2 step 3). */
  holdSeconds: number | null;
  onBack?: () => void;
};

/** Checkout header with the hold timer and the Slot · Review · Pay stepper (screens 19–21). */
export function BookingHeader({ title, subtitle, step, holdSeconds, onBack }: Props) {
  const { t } = useTranslation();
  const steps = [t('book.stepSlot'), t('book.stepReview'), t('book.stepPay')];
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={onBack ?? (() => router.back())} />
        <View style={styles.titles}>
          <AppText variant="heading" weight="bold" numberOfLines={1} accessibilityRole="header">
            {title}
          </AppText>
          <AppText variant="body" color={colors.muted} numberOfLines={1}>
            {subtitle}
          </AppText>
        </View>
        {holdSeconds !== null ? (
          <View
            style={styles.timer}
            accessible
            accessibilityLabel={t('book.holdLabel', { time: formatCountdown(holdSeconds) })}
            accessibilityLiveRegion="polite"
          >
            <Feather name="clock" size={14} color={colors.warning} />
            <AppText variant="body" weight="semibold" color={colors.warning} style={styles.tabular}>
              {formatCountdown(holdSeconds)}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.steps} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 3, now: step + 1 }}>
        {steps.map((label, i) => (
          <View key={label} style={styles.step}>
            <View style={[styles.bar, i <= step && styles.barOn]} />
            <AppText variant="body" weight={i === step ? 'semibold' : 'regular'} color={i <= step ? colors.ink : colors.muted2}>
              {label}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: gutter,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titles: { flex: 1 },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#FEDF89',
    backgroundColor: colors.warningBg,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  steps: { flexDirection: 'row', gap: 10, marginTop: 14 },
  step: { flex: 1, gap: 8 },
  bar: { height: 3, borderRadius: 2, backgroundColor: colors.line },
  barOn: { backgroundColor: colors.primary },
});
