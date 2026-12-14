import { Pressable, StyleSheet } from 'react-native';

import { slotRange } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';
import { AppText } from './AppText';

/** A free hourly slot (screens 13, 14). */
/** `compact` fits three chips beside the price on a venue card. */
export function SlotChip({ hour, compact, onPress }: { hour: number; compact?: boolean; onPress: () => void }) {
  const label = slotRange(hour);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.chip, compact && styles.compact, pressed && { backgroundColor: colors.primary50 }]}
    >
      <AppText variant="body" weight="semibold" color={colors.ink2} style={compact && styles.compactText}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 36,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.white,
  },
  compact: { height: 34, paddingHorizontal: 9 },
  compactText: { fontSize: 13 },
});
