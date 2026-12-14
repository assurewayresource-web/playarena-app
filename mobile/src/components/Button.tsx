import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, sizes } from '@/theme/tokens';
import { AppText } from './AppText';

type Variant = 'primary' | 'outline' | 'ghost';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

const palette: Record<Variant, { bg: string; bgPressed: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, bgPressed: colors.primary900, fg: colors.white },
  outline: { bg: colors.white, bgPressed: colors.bg3, fg: colors.ink, border: colors.line },
  ghost: { bg: 'transparent', bgPressed: colors.bg2, fg: colors.ink },
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, icon, style, accessibilityHint }: Props) {
  const p = palette[variant];
  const inactive = disabled || loading;
  const isDisabledLook = disabled && !loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: isDisabledLook ? colors.disabledBg : pressed ? p.bgPressed : p.bg,
          borderColor: isDisabledLook ? colors.disabledBg : (p.border ?? 'transparent'),
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <AppText
            variant="button"
            color={isDisabledLook ? colors.muted2 : p.fg}
            align="center"
            numberOfLines={2}
            style={styles.label}
          >
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: sizes.button,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  label: { flexShrink: 1 },
});
