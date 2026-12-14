import Feather from '@expo/vector-icons/Feather';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { ageOn } from '@/lib/format';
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

/** Where an empty field opens: the month it is now, this many years ago. */
const DEFAULT_AGE = 18;
const CHIP_ROW = 54;

/**
 * Date of birth calendar: one month at a time, with arrows, and tappable month and year in the header.
 * Mount it only while open, so it starts from the field's current value each time.
 */
export function DobSheet({ value, onSelect, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const locale = i18n.language === 'ta' ? 'ta-IN' : 'en-IN';
  const [today] = useState(() => new Date());
  const [selectedYear, selectedMonth, selectedDay] = value ? value.split('-').map(Number) : [];
  // The month on screen. `month` may run past 0–11; Date rolls it into the neighbouring year.
  const [shown, setShown] = useState(() =>
    value ? { year: selectedYear!, month: selectedMonth! - 1 } : { year: today.getFullYear() - DEFAULT_AGE, month: today.getMonth() },
  );
  const [view, setView] = useState<'days' | 'months' | 'years'>('days');
  const scroll = useRef<ScrollViewInstance>(null);

  const { year, month } = shown;
  const latest = today.getFullYear() - MIN_AGE;
  const earliest = today.getFullYear() - MAX_AGE - 1;
  const years = Array.from({ length: latest - earliest + 1 }, (_, i) => latest - i);
  const monthName = (m: number, style: 'short' | 'long') =>
    new Date(2000, m, 1).toLocaleDateString(locale, { month: style });

  const step = (by: number) => {
    const next = new Date(year, month + by, 1);
    setShown({ year: next.getFullYear(), month: next.getMonth() });
  };
  const canGoBack = year * 12 + month > earliest * 12;
  const canGoForward = year * 12 + month < latest * 12 + 11;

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

  const title = (label: string, target: 'months' | 'years') => (
    <Pressable
      onPress={() => setView(view === target ? 'days' : target)}
      accessibilityRole="button"
      accessibilityState={{ expanded: view === target }}
      style={styles.title}
    >
      <AppText variant="bodyLg" weight="bold" color={view === target ? colors.primary : colors.ink}>
        {label}
      </AppText>
      <Feather name={view === target ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable>
  );

  const days = () => {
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
          const iso = `${year}-${pad(month + 1)}-${pad(day)}`;
          const age = ageOn(iso, today);
          const off = age < MIN_AGE || age > MAX_AGE;
          const on = iso === value && day === selectedDay;
          return (
            <View key={day} style={styles.cell}>
              <Pressable
                onPress={() => onSelect(iso)}
                disabled={off}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: off }}
                accessibilityLabel={`${day} ${monthName(month, 'long')} ${year}`}
                style={[styles.day, on && styles.on]}
              >
                <AppText variant="body" weight="semibold" color={on ? colors.white : off ? colors.muted : colors.ink}>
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
            <AppText variant="sheetTitle" accessibilityRole="header" style={styles.flex}>
              {t('profile.dob')}
            </AppText>
            <IconButton icon="x" appearance="filled" accessibilityLabel={t('common.close')} onPress={onClose} />
          </View>

          <View style={styles.nav}>
            <IconButton icon="chevron-left" accessibilityLabel={t('profile.prevMonth')} disabled={!canGoBack} onPress={() => step(-1)} />
            <View style={styles.titles}>
              {title(monthName(month, 'long'), 'months')}
              {title(String(year), 'years')}
            </View>
            <IconButton icon="chevron-right" accessibilityLabel={t('profile.nextMonth')} disabled={!canGoForward} onPress={() => step(1)} />
          </View>

          <ScrollView
            key={view}
            ref={scroll}
            style={styles.body}
            showsVerticalScrollIndicator={false}
            // The year list opens at the year on screen.
            onContentSizeChange={() => {
              if (view === 'years') scroll.current?.scrollTo({ y: Math.max(0, Math.floor((latest - year) / 3) - 2) * CHIP_ROW, animated: false });
            }}
          >
            {view === 'years' ? (
              <View style={styles.grid}>
                {years.map((y) =>
                  choice(String(y), y === year, () => {
                    setShown({ year: y, month });
                    setView('days');
                  }),
                )}
              </View>
            ) : view === 'months' ? (
              <View style={styles.grid}>
                {Array.from({ length: 12 }, (_, m) =>
                  choice(monthName(m, 'short'), m === month, () => {
                    setShown({ year, month: m });
                    setView('days');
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
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8 },
  titles: { flexDirection: 'row', gap: 4 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 10 },
  body: { height: 340 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  third: { width: '33.33%', padding: 5 },
  chip: { height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
});
