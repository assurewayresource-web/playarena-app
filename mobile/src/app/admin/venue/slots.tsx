import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { UNIT, useBlocks, useDayBookings, useVenues, type AdminVenue } from '@/features/admin/api';
import { blockOnDate, weekdayOf } from '@/features/admin/blocks';
import { DateField } from '@/features/admin/DateField';
import { AdminPage, adminStyles, Loading } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { slotRange } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

type Cell = { hour: number; state: 'booked' | 'free' | 'blocked' | 'past'; code?: string };

/** Slots of one venue on one day: for every court, which hours are booked and which are free. */
export default function VenueSlots() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const venues = useVenues();
  const venue = venues.data?.find((v) => v.id === id);
  const [day, setDay] = useState(() => dateKey(new Date()));
  const bookings = useDayBookings(day);
  const blocks = useBlocks(id);

  return (
    <AdminPage title={t('admin.slotsTitle')} subtitle={venue && (i18n.language === 'ta' ? venue.name_ta : venue.name_en)}>
      {!venue || !bookings.data || !blocks.data ? (
        <Loading error={venues.error ?? bookings.error ?? blocks.error} retry={() => void Promise.all([venues.refetch(), bookings.refetch(), blocks.refetch()])} />
      ) : (
        <>
          <DateField label={t('admin.slotsFor')} value={day} onChange={setDay} />
          <AppText variant="caption" color={colors.muted}>
            {t('admin.slotsHint')}
          </AppText>
          <Courts venue={venue} day={day} bookings={bookings.data} blocks={blocks.data} />
        </>
      )}
    </AdminPage>
  );
}

function Courts({ venue, day, bookings, blocks }: { venue: AdminVenue; day: string; bookings: NonNullable<ReturnType<typeof useDayBookings>['data']>; blocks: NonNullable<ReturnType<typeof useBlocks>['data']> }) {
  const { t } = useTranslation();
  const now = new Date();
  const today = dateKey(now);
  const opens = parseInt(venue.opens_at, 10);
  const closes = parseInt(venue.closes_at, 10);
  const weekday = weekdayOf(day);
  const mine = bookings.filter((b) => b.venue_id === venue.id && b.status === 'confirmed');
  const dayBlocks = blocks.filter((b) => blockOnDate(b, day));

  return (
    <>
      {venue.venue_sports.map((s) => {
        const unit = t(`admin.unit_${UNIT[s.sport_code]}`);
        const courts = [...s.courts].sort((a, b) => a.number - b.number);
        return (
          <View key={s.id} style={adminStyles.card}>
            <AppText variant="bodyLg" weight="bold">
              {t(`sports.${s.sport_code}`)}
            </AppText>
            {courts.map((c) => {
              const label = c.name ?? `${unit} ${c.number}`;
              const unavailable = c.status !== 'active' ? t('admin.slotsNA') : !c.operating_days.includes(weekday) ? t('admin.slotsClosedDay') : null;
              const cells: Cell[] = [];
              if (!unavailable) {
                for (let h = opens; h < closes; h++) {
                  const hit = mine.find((b) => b.sport_code === s.sport_code && b.court_no === c.number && h >= b.start_hour && h < b.start_hour + b.hours);
                  const blocked = dayBlocks.some((b) => (b.sport_code === null || b.sport_code === s.sport_code) && (b.court_no === null || b.court_no === c.number) && (b.start_hour === null || (h >= b.start_hour && h < (b.end_hour ?? 24))));
                  const past = day < today || (day === today && h <= now.getHours());
                  cells.push(hit ? { hour: h, state: 'booked', code: hit.code } : blocked ? { hour: h, state: 'blocked' } : past ? { hour: h, state: 'past' } : { hour: h, state: 'free' });
                }
              }
              const booked = cells.filter((x) => x.state === 'booked').length;
              const free = cells.filter((x) => x.state === 'free').length;
              return (
                <View key={c.id} style={styles.court}>
                  <View style={adminStyles.row}>
                    <AppText variant="bodyLg" weight="semibold" style={adminStyles.flex}>
                      {label}
                    </AppText>
                    <AppText variant="body" weight="semibold" color={unavailable ? colors.muted : colors.ink}>
                      {unavailable ?? t('admin.slotsCount', { booked, free })}
                    </AppText>
                  </View>
                  {cells.length ? (
                    <View style={adminStyles.wrap}>
                      {cells.map((x) => (
                        <Pressable
                          key={x.hour}
                          disabled={x.state !== 'booked'}
                          onPress={() => router.push({ pathname: '/admin/booking', params: { code: x.code } })}
                          accessibilityRole={x.state === 'booked' ? 'button' : 'text'}
                          accessibilityLabel={`${hourLabel(x.hour)} ${x.state === 'booked' ? t('admin.slotsBooked') : x.state === 'free' ? t('admin.slotsFree') : t('admin.slotsClosed')}`}
                          style={[styles.hour, x.state === 'booked' && styles.booked, x.state === 'free' && styles.free, (x.state === 'blocked' || x.state === 'past') && styles.dim]}
                        >
                          <AppText variant="caption" weight="semibold" color={x.state === 'booked' ? colors.white : x.state === 'free' ? colors.primary : colors.muted}>
                            {hourLabel(x.hour)}
                          </AppText>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        );
      })}
    </>
  );
}

const hourLabel = (h: number) => slotRange(h, 1);

const styles = StyleSheet.create({
  court: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  hour: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  booked: { backgroundColor: colors.primary, borderColor: colors.primary },
  free: { backgroundColor: colors.primary50, borderColor: colors.primary50 },
  dim: { backgroundColor: colors.line, borderColor: colors.line },
});
