import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

/** Visual only — wrap in a Pressable with the radio accessibility role. */
export function Radio({ selected }: { selected: boolean }) {
  return (
    <View style={[styles.ring, selected && styles.selected]}>
      {selected ? <View style={styles.dot} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  selected: { borderWidth: 0, backgroundColor: colors.primary },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.white },
});
