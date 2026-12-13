import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme/tokens';
import { AppText } from './AppText';

/** "Soon" tag for areas/wards without venues yet. */
export function SoonPill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <AppText variant="label" color={colors.ink2}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.bg2 },
});
