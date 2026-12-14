import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, sizes } from '@/theme/tokens';

type Props = {
  icon: 'chevron-left' | 'chevron-right' | 'x';
  accessibilityLabel: string;
  onPress: () => void;
  /** "outlined" = back button on Sign in/Verify; "filled" = close button on the language sheet. */
  appearance?: 'outlined' | 'filled';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({ icon, accessibilityLabel, onPress, appearance = 'outlined', disabled, style }: Props) {
  const filled = appearance === 'filled';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={({ pressed }) => [
        styles.base,
        filled ? styles.filled : styles.outlined,
        pressed && { backgroundColor: filled ? colors.line : colors.bg2 },
        disabled && { opacity: 0.3 },
        style,
      ]}
    >
      <Feather name={icon} size={icon === 'x' ? 22 : 24} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlined: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  filled: {
    borderRadius: radius.pill,
    backgroundColor: colors.bg2,
  },
});
