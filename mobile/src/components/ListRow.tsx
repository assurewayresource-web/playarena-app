import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme/tokens';
import { AppText } from './AppText';

/** A bordered card holding `ListRow`s (screens 33, 34). */
export function ListCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

type Props = {
  icon: ComponentProps<typeof Feather>['name'];
  label: string;
  hint?: string;
  /** Current value shown on the right. */
  value?: string;
  /** Replaces the chevron, e.g. a switch. */
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
};

export function ListRow({ icon, label, hint, value, right, onPress, danger }: Props) {
  const color = danger ? colors.error : colors.ink;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={styles.row}>
      <Feather name={icon} size={21} color={color} />
      <View style={styles.flex}>
        <AppText variant="bodyLg" weight="semibold" color={color}>
          {label}
        </AppText>
        {hint ? (
          <AppText variant="body" color={colors.muted}>
            {hint}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="body" color={colors.muted2}>
          {value}
        </AppText>
      ) : null}
      {right ?? (onPress ? <Feather name="chevron-right" size={20} color={colors.muted2} /> : null)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { paddingHorizontal: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 58,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
});
