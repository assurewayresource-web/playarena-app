import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { longDate } from '@/features/booking/view';
import { RULES } from '@/features/rules/rules';
import { dayFrom } from '@/features/venues/availability';
import { colors, gutter, radius } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  visible: boolean;
  now: Date;
  /** Days from today. */
  selected: number;
  onSelect: (offset: number) => void;
  onClose: () => void;
};

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** A week grid of the bookable days (today and the next RULES.advanceDays - 1). */
export function CalendarSheet({ visible, now, selected, onSelect, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const ta = i18n.language === 'ta';
  const last = dayFrom(now, RULES.advanceDays - 1);
  // Blank cells put today under its weekday.
  const cells = [
    ...Array.from({ length: now.getDay() }, () => null),
    ...Array.from({ length: RULES.advanceDays }, (_, offset) => offset),
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable style={styles.outside} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { paddingBottom: bottom + 20 }]} accessibilityViewIsModal>
          <View style={styles.head}>
            <View style={styles.flex}>
              <AppText variant="sheetTitle" accessibilityRole="header">
                {t('sport.chooseDate')}
              </AppText>
              <AppText variant="body" color={colors.muted}>
                {longDate(now, t, ta)} – {longDate(last, t, ta)}
              </AppText>
            </View>
            <IconButton icon="x" appearance="filled" accessibilityLabel={t('common.close')} onPress={onClose} />
          </View>
          <View style={styles.grid}>
            {WEEKDAYS.map((d) => (
              <View key={`w${d}`} style={styles.cell}>
                <AppText variant="caption" color={colors.muted}>
                  {t(`sport.wd${d}`)}
                </AppText>
              </View>
            ))}
            {cells.map((offset, i) => {
              if (offset === null) return <View key={`b${i}`} style={styles.cell} />;
              const date = dayFrom(now, offset);
              const on = offset === selected;
              return (
                <View key={`d${offset}`} style={styles.cell}>
                  <Pressable
                    onPress={() => onSelect(offset)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={longDate(date, t, ta)}
                    style={[styles.day, on && styles.dayOn]}
                  >
                    <AppText variant="body" weight="semibold" color={on ? colors.white : colors.ink}>
                      {date.getDate()}
                    </AppText>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim },
  outside: { flex: 1 },
  sheet: {
    paddingHorizontal: gutter,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.white,
  },
  head: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, gap: 12 },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line2 },
  dayOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
