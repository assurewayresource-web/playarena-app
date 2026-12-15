import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { dateKey } from '@/features/venues/availability';
import { colors, gutter, radius } from '@/theme/tokens';

import { adminStyles, Label } from './ui';

const WEEK = [1, 2, 3, 4, 5, 6, 7] as const;
const parse = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** A date shown as text; tapping it opens a month calendar. `min` (yyyy-mm-dd) greys out earlier days. */
export function DateField({ label, value, onChange, min }: { label: string; value: string; onChange: (key: string) => void; min?: string }) {
  const { t, i18n } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const ta = i18n.language === 'ta';
  const locale = ta ? 'ta-IN' : 'en-IN';
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date(parse(value).getFullYear(), parse(value).getMonth(), 1));
  const first = (month.getDay() + 6) % 7; // Monday first
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - first + 1));
  const today = dateKey(new Date());

  const show = () => {
    const d = parse(value);
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setOpen(true);
  };

  return (
    <View style={[adminStyles.flex, { gap: 8 }]}>
      <Label>{label}</Label>
      <Pressable onPress={show} accessibilityRole="button" accessibilityLabel={`${label}: ${parse(value).toLocaleDateString(locale, { dateStyle: 'long' })}`} style={[adminStyles.card, adminStyles.row, styles.field]}>
        <AppText variant="bodyLg" weight="semibold" numberOfLines={1} adjustsFontSizeToFit style={adminStyles.flex}>
          {parse(value).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}
        </AppText>
        <Feather name="calendar" size={20} color={colors.primary} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.scrim}>
          <Pressable style={styles.outside} onPress={() => setOpen(false)} accessibilityLabel={t('common.close')} />
          <View style={[styles.sheet, { paddingBottom: bottom + 20 }]} accessibilityViewIsModal>
            <AppText variant="bodyLg" weight="bold">
              {label}
            </AppText>
            <View style={adminStyles.row}>
              <IconButton icon="chevron-left" accessibilityLabel={t('profile.prevMonth')} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
              <AppText variant="bodyLg" weight="bold" align="center" style={adminStyles.flex}>
                {month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
              </AppText>
              <IconButton icon="chevron-right" accessibilityLabel={t('profile.nextMonth')} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
            </View>
            <View style={styles.grid}>
              {WEEK.map((d) => (
                <AppText key={d} variant="caption" color={colors.muted2} align="center" style={styles.cell}>
                  {t(`admin.day_${d}`).slice(0, 1)}
                </AppText>
              ))}
              {cells.map((d) => {
                const key = dateKey(d);
                const disabled = !!min && key < min;
                const selected = key === value;
                const inMonth = d.getMonth() === month.getMonth();
                return (
                  <Pressable
                    key={key}
                    disabled={disabled}
                    onPress={() => {
                      onChange(key);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled }}
                    accessibilityLabel={d.toLocaleDateString(locale, { dateStyle: 'full' })}
                    style={[styles.cell, styles.day, selected && styles.selected, !selected && key === today && styles.today]}
                  >
                    <AppText variant="body" weight={selected || key === today ? 'bold' : 'regular'} color={selected ? colors.white : disabled ? colors.line2 : inMonth ? colors.ink : colors.muted2}>
                      {d.getDate()}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 70 },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(11,18,32,0.45)' },
  outside: { flex: 1 },
  sheet: { padding: gutter, gap: 12, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: colors.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, paddingVertical: 4 },
  day: { height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  selected: { backgroundColor: colors.primary },
  today: { borderWidth: 1, borderColor: colors.primary },
});
