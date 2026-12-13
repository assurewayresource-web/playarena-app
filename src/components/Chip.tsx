import { Pressable, StyleSheet } from 'react-native';

import { colors, radius } from '@/theme/tokens';
import { AppText } from './AppText';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** "radio" for one-of-many filters, "button" for plain tags. */
  role?: 'radio' | 'button' | 'text';
};

/** Rounded filter / tag chip (screens 15, 17). Selected = primary outline on primary50. */
export function Chip({ label, selected = false, onPress, role = 'radio' }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: selected } : undefined}
      style={({ pressed }) => [styles.chip, selected && styles.on, pressed && !selected && styles.pressed]}
    >
      <AppText variant="body" weight={selected ? 'semibold' : 'medium'} color={selected ? colors.primary : colors.ink2}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.white,
  },
  on: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  pressed: { backgroundColor: colors.bg3 },
});
