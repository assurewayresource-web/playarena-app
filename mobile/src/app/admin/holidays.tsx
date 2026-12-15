import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Feather from '@expo/vector-icons/Feather';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { IconButton } from '@/components/IconButton';
import { UNIT, useAdminWrites, useBlocks, useVenues, type Block } from '@/features/admin/api';
import { dayStatus } from '@/features/admin/blocks';
import { AdminPage, adminStyles, Loading, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { formatRupees } from '@/features/booking/pricing';
import { formatHour } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

const WEEK = [1, 2, 3, 4, 5, 6, 7] as const;

/** Screen 47 — Holidays & blocks of one venue. */
export default function Holidays() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const venues = useVenues();
  const [venueId, setVenueId] = useState<string | undefined>();
  const venue = venues.data?.find((v) => v.id === venueId) ?? venues.data?.[0];
  const blocks = useBlocks(venue?.id);
  const { removeBlock } = useAdminWrites();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const refetch = blocks.refetch;
  useFocusEffect(useCallback(() => void refetch(), [refetch]));

  const today = dateKey(new Date());
  const first = (month.getDay() + 6) % 7; // Monday first
  const cells = Array.from({ length: Math.ceil((first + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - first + 1));
  const monthName = month.toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { month: 'long', year: 'numeric' });

  const scope = (b: Block) => (b.sport_code ? `${t(`sports.${b.sport_code}`)} ${b.court_no ? `${t(`admin.unit_${UNIT[b.sport_code]}`)} ${b.court_no}` : ''}`.trim() : t('admin.allCourts'));
  const when = (b: Block) => {
    const day = (k: string) => new Date(`${k.slice(0, 10)}T00:00:00`).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    if (b.recurrence === 'weekly') return t('admin.everyDay', { day: t(`admin.dayFull_${(b.weekday ?? 1) as 1}`) });
    return b.date_to && b.date_to !== b.date_from ? `${day(b.date_from)} – ${day(b.date_to)}` : day(b.date_from);
  };
  const confirmRemove = (b: Block) =>
    Alert.alert(t('admin.removeBlockTitle'), t('admin.removeBlockBody'), [
      { text: t('profile.cancel'), style: 'cancel' },
      { text: t('admin.removeRule'), style: 'destructive', onPress: () => void removeBlock(b.id).then(() => blocks.refetch(), showFailure(t('admin.saveFailed'))) },
    ]);

  return (
    <AdminPage
      title={t('admin.holidays')}
      subtitle={venue && (ta ? venue.name_ta : venue.name_en)}
      footer={venue ? <Button label={`+ ${t('admin.addBlock')}`} onPress={() => router.push({ pathname: '/admin/block', params: { venueId: venue.id } })} /> : null}
    >
      {(venues.data?.length ?? 0) > 1 ? (
        <View style={adminStyles.wrap}>
          {venues.data!.map((v) => (
            <Chip key={v.id} label={ta ? v.name_ta : v.name_en} selected={v.id === venue?.id} onPress={() => setVenueId(v.id)} />
          ))}
        </View>
      ) : null}
      {!venue || !blocks.data ? (
        <Loading error={venues.error ?? blocks.error} retry={() => void Promise.all([venues.refetch(), blocks.refetch()])} />
      ) : (
        <>
          <View style={adminStyles.row}>
            <IconButton icon="chevron-left" accessibilityLabel={t('profile.prevMonth')} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
            <AppText variant="bodyLg" weight="bold" align="center" style={adminStyles.flex}>
              {monthName}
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
              const status = dayStatus(blocks.data, key);
              const inMonth = d.getMonth() === month.getMonth();
              const isToday = key === today;
              return (
                <View key={key} style={[styles.cell, styles.day, status === 'closed' && styles.closed, status === 'partial' && styles.partial, isToday && styles.today]}>
                  <AppText variant="body" weight={status || isToday ? 'bold' : 'regular'} color={isToday ? colors.white : status === 'closed' ? colors.error : status === 'partial' ? colors.warning : inMonth ? colors.ink : colors.muted2}>
                    {d.getDate()}
                  </AppText>
                </View>
              );
            })}
          </View>
          <View style={adminStyles.row}>
            <View style={[styles.dot, { backgroundColor: colors.error }]} />
            <AppText variant="body" color={colors.muted}>
              {t('admin.venueClosed')}
            </AppText>
            <View style={[styles.dot, { backgroundColor: colors.warning }]} />
            <AppText variant="body" color={colors.muted}>
              {t('admin.partialBlock')}
            </AppText>
          </View>

          <AppText variant="body" weight="bold" color={colors.muted}>
            {t('admin.scheduled')}
          </AppText>
          {blocks.data.length === 0 ? (
            <AppText variant="bodyLg" color={colors.muted}>
              {t('admin.noBlocks')}
            </AppText>
          ) : null}
          {blocks.data.map((b) => (
            <Pressable key={b.id} onPress={() => confirmRemove(b)} accessibilityRole="button" style={[adminStyles.row, styles.item]}>
              <Feather name={b.recurrence === 'weekly' ? 'repeat' : b.sport_code ? 'alert-triangle' : 'slash'} size={20} color={b.recurrence === 'weekly' ? colors.primary : b.sport_code ? colors.warning : colors.error} />
              <View style={adminStyles.flex}>
                <AppText variant="bodyLg" weight="bold">
                  {t(`admin.reason_${b.reason}`)} · {scope(b)}
                </AppText>
                <AppText variant="body" color={colors.muted}>
                  {when(b)} · {b.start_hour === null ? t('admin.allDay') : `${formatHour(b.start_hour)} – ${formatHour(b.end_hour ?? 24)}`}
                  {b.refunded_count > 0 ? ` · ${t('admin.refundedCount', { count: b.refunded_count, amount: formatRupees(b.refunded_amount) })}` : ''}
                </AppText>
              </View>
              <Feather name="trash-2" size={18} color={colors.muted2} />
            </Pressable>
          ))}
        </>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, paddingVertical: 4 },
  day: { height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  closed: { backgroundColor: colors.errorBg },
  partial: { backgroundColor: colors.warningBg },
  today: { backgroundColor: colors.primary },
  dot: { width: 10, height: 10, borderRadius: 5 },
  item: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
});
