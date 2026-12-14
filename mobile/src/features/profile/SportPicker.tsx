import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { SPORT_ICONS } from '@/components/SportChip';
import { SPORT_CODES, type SportCode } from '@/features/profile/types';
import i18n from '@/i18n';
import { colors, radius } from '@/theme/tokens';

const tEn = i18n.getFixedT('en');
const tTa = i18n.getFixedT('ta');

/** Multi-select sport cards with both English and Tamil names (§8.2 #8). Selection order is kept. */
export function SportPicker({ selected, onChange }: { selected: SportCode[]; onChange: (next: SportCode[]) => void }) {
  const { i18n: active } = useTranslation();
  const tamilFirst = active.language === 'ta';
  const toggle = (code: SportCode) =>
    onChange(selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code]);

  return (
    <View style={styles.list}>
      {SPORT_CODES.map((code) => {
        const isSelected = selected.includes(code);
        const en = tEn(`sports.${code}`);
        const ta = tTa(`sports.${code}`);
        return (
          <Pressable
            key={code}
            onPress={() => toggle(code)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isSelected }}
            accessibilityLabel={`${en}, ${ta}`}
            style={[styles.card, isSelected && styles.cardSelected]}
          >
            <View style={[styles.iconTile, isSelected && styles.iconTileSelected]}>
              <MaterialCommunityIcons
                name={SPORT_ICONS[code]}
                size={28}
                color={isSelected ? colors.white : colors.primary}
              />
            </View>
            <View style={styles.names}>
              <AppText variant="heading" weight="semibold">
                {tamilFirst ? ta : en}
              </AppText>
              <AppText variant="body" color={colors.muted}>
                {tamilFirst ? en : ta}
              </AppText>
            </View>
            <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
              {isSelected ? <Feather name="check" size={18} color={colors.white} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 80,
    padding: 12,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  cardSelected: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  iconTile: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileSelected: { backgroundColor: colors.ink },
  names: { flex: 1, gap: 2 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  checkboxSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
});
