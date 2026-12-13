import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';
import { AppText } from './AppText';

// Government of Tamil Nadu emblem, rendered from the screen PDF (screens 1–2).
// Owner decision (10 Dec 2026): use the emblem as in the mock. Overview §17 #2 — keep written authorisation on file.
const EMBLEM = require('../../assets/images/tn-emblem.png');
const EMBLEM_ASPECT = 1000 / 1060; // width / height of the source image

/** The Government of Tamil Nadu emblem at a given height. */
export function Emblem({ height = 36 }: { height?: number }) {
  return (
    <Image
      source={EMBLEM}
      style={{ height, width: Math.round(height * EMBLEM_ASPECT) }}
      contentFit="contain"
      accessibilityLabel="Government of Tamil Nadu emblem"
    />
  );
}

/** "Play" in ink + "Arena" in primary, as on screens 1–2. */
export function Wordmark({ size = 22 }: { size?: number }) {
  const style = { fontSize: size, lineHeight: Math.round(size * 1.2), letterSpacing: -size * 0.035 };
  return (
    <AppText weight="extrabold" style={style} accessibilityRole="header" accessibilityLabel="PlayArena">
      Play
      <AppText weight="extrabold" color={colors.primary} style={style}>
        Arena
      </AppText>
    </AppText>
  );
}

/** Emblem + wordmark, used in screen headers (screen 2). */
export function LogoLockup({ emblemHeight = 38, wordSize = 22 }: { emblemHeight?: number; wordSize?: number }) {
  return (
    <View style={styles.row}>
      <Emblem height={emblemHeight} />
      <Wordmark size={wordSize} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
