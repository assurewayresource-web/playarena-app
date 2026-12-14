import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { colors, gutter, radius } from '@/theme/tokens';

/** Matches the ages `parseDob` accepts. */
const MIN_AGE = 5;
const MAX_AGE = 100;
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

type Props = {
  /** "YYYY-MM-DD" already in the field, or null. */
  value: string | null;
  onSelect: (iso: string) => void;
  onClose: () => void;
};

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Date of birth calendar: year, then month, then day, so nobody has to page back through decades.
 * Mount it only while open, so it starts from the field's current value each time.
 */
export function DobSheet({ value, onSelect, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const locale = i18n.language === 'ta' ? 'ta-IN' : 'en-IN';
  const [today] = useState(() => new Date());
  const [selectedYear, selectedMonth, selectedDay] = value ? value.split('-').map(Number) : [];
  const [year, setYear] = useState<number | null>(selectedYear ?? null);
  const [month, setMonth] = useState<number | null>(selectedMonth ? selectedMonth - 1 : null);
  const [step, setStep] = useState<'year' | 'month' | 'day'>(value ? 'day' : 'year');

  const latest = today.getFullYear() - MIN_AGE;
  const years = Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => latest - i);
  const monthName = (m: number, style: 'short' | 'long') =>
    new Date(2000, m, 1).toLocaleDateString(locale, { month: style });

  const choice = (label: string, on: boolean, press: () => void) => (
    <View key={label} style={styles.third}>
      <Pressable
        onPress={press}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        style={[styles.chip, on && styles.on]}
      >
        <AppText variant="body" weight="semibold" color={on ? colors.white : colors.ink}>
          {label}
        </AppText>
      </Pressable>
    </View>
  );

  const days = () => {
    if (year === null || month === null) return null;
    const blanks = new Date(year, month, 1).getDay();
    const length = new Date(year, month + 1, 0).getDate();
    return (
      <View style={styles.grid}>
        {WEEKDAYS.map((d) => (
          <View key={`w${d}`} style={styles.cell}>
            <AppText variant="caption" color={colors.muted}>
              {t(`sport.wd${d}`)}
            </AppText>
          </View>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <View key={`b${i}`} style={styles.cell} />
        ))}
        {Array.from({ length }, (_, i) => i + 1).map((day) => {
          const on = year === selectedYear && month + 1 === selectedMonth && day === selectedDay;
          return (
            <View key={day} style={styles.cell}>
              <Pressable
                onPress={() => onSelect(`${year}-${pad(month + 1)}-${pad(day)}`)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${day} ${monthName(month, 'long')} ${year}`}
                style={[styles.day, on && styles.on]}
              >
                <AppText variant="body" weight="semibold" color={on ? colors.white : colors.ink}>
                  {day}
                </AppText>
              </Pressable>
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable style={styles.outside} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { paddingBottom: bottom + 16 }]} accessibilityViewIsModal>
          <View style={styles.head}>
            <View style={styles.flex}>
              <AppText variant="sheetTitle" accessibilityRole="header">
                {t('profile.dob')}
              </AppText>
              {/* Tap either part to go back and change it. */}
              <View style={styles.crumbs}>
                {year !== null ? (
                  <Pressable onPress={() => setStep('year')} accessibilityRole="button" hitSlop={10}>
                    <AppText variant="bodyLg" weight="bold" color={colors.primary}>
                      {year}
                    </AppText>
                  </Pressable>
                ) : null}
                {step === 'day' && month !== null ? (
                  <Pressable onPress={() => setStep('month')} accessibilityRole="button" hitSlop={10}>
                    <AppText variant="bodyLg" weight="bold" color={colors.primary}>
                      {monthName(month, 'long')}
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <IconButton icon="x" appearance="filled" accessibilityLabel={t('common.close')} onPress={onClose} />
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {step === 'year' ? (
              <View style={styles.grid}>
                {years.map((y) =>
                  choice(String(y), y === year, () => {
                    setYear(y);
                    setStep('month');
                  }),
                )}
              </View>
            ) : step === 'month' ? (
              <View style={styles.grid}>
                {Array.from({ length: 12 }, (_, m) =>
                  choice(monthName(m, 'short'), m === month, () => {
                    setMonth(m);
                    setStep('day');
                  }),
                )}
              </View>
            ) : (
              days()
            )}
          </ScrollView>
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
  crumbs: { flexDirection: 'row', gap: 16, minHeight: 24 },
  body: { height: 340 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  third: { width: '33.33%', padding: 5 },
  chip: { height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
});
