import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, radius } from '@/theme/tokens';
import { AppText } from './AppText';

export type SportCode = 'badminton' | 'table_tennis' | 'chess' | 'boxing';

export const SPORT_ICONS: Record<SportCode, keyof typeof MaterialCommunityIcons.glyphMap> = {
  badminton: 'badminton',
  table_tennis: 'table-tennis',
  chess: 'chess-pawn',
  boxing: 'boxing-glove',
};

/** Frosted chip laid over the Welcome hero photo (screen 2). */
export function HeroSportChip({ code }: { code: SportCode }) {
  const { t } = useTranslation();
  return (
    <View style={styles.chip}>
      <MaterialCommunityIcons name={SPORT_ICONS[code]} size={20} color={colors.white} />
      {/* Tamil sport names are ~2× longer: shrink to fit rather than truncate. */}
      <AppText
        variant="bodyLg"
        weight="semibold"
        color={colors.white}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={styles.label}
      >
        {t(`sports.${code}`)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flex: 1,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  label: { flexShrink: 1 },
});
