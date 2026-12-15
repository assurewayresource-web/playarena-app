import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, gutter, radius, sizes } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  title: string;
  /** Hide the back button on a screen that is the start of its own area. */
  noBack?: boolean;
  action?: { icon: ComponentProps<typeof Feather>['name']; label: string; onPress: () => void };
};

/** Back button, centred title and an optional action (screens 31, 33–37). */
export function TopBar({ title, action, noBack }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      {noBack ? <View style={styles.spacer} /> : <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={() => router.back()} />}
      <AppText variant="heading" weight="bold" align="center" numberOfLines={1} style={styles.title} accessibilityRole="header">
        {title}
      </AppText>
      {action ? (
        <Pressable onPress={action.onPress} accessibilityRole="button" accessibilityLabel={action.label} style={styles.action}>
          <Feather name={action.icon} size={21} color={colors.ink} />
        </Pressable>
      ) : (
        <View style={styles.spacer} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: gutter, paddingVertical: 8 },
  title: { flex: 1 },
  action: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  spacer: { width: sizes.iconButton },
});
