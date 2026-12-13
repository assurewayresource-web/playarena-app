import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, gutter, radius } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

/** Bottom sheet for a route presented as a transparent modal (screens 22, 29). */
export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.scrim, { paddingTop: top + 40 }]}>
      <Pressable style={styles.outside} onPress={() => router.back()} accessibilityLabel={t('common.close')} />
      <View style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.grabber} />
        <View style={styles.head}>
          <AppText variant="sheetTitle" style={styles.title} accessibilityRole="header">
            {title}
          </AppText>
          <IconButton icon="x" appearance="filled" accessibilityLabel={t('common.close')} onPress={() => router.back()} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: bottom + 20 }}
        >
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim },
  outside: { flex: 1 },
  sheet: {
    flexShrink: 1,
    paddingTop: 10,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.white,
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line2 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingVertical: 14 },
  title: { flex: 1 },
});
