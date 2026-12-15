import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { SearchField } from '@/components/SearchField';
import { useDayBookings, useFindBooking, useVenues } from '@/features/admin/api';
import { BookingCard } from '@/features/admin/BookingCard';
import { DateField } from '@/features/admin/DateField';
import { AdminPage, adminStyles, Loading } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { shortDate } from '@/features/booking/useHold';
import { colors } from '@/theme/tokens';

/** Screen 39 — Find booking, with today's bookings. */
export default function FindBooking() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const todayKey = dateKey(new Date());
  const [text, setText] = useState('');
  const [day, setDay] = useState(todayKey);
  const venues = useVenues();
  const needle = text.trim().toLowerCase();
  // Typing a venue's name lists that venue's bookings for the chosen day.
  const venueHits = needle.length >= 2 ? (venues.data ?? []).filter((v) => `${v.name_en} ${v.name_ta}`.toLowerCase().includes(needle)) : [];
  const byVenue = venueHits.length > 0;
  const found = useFindBooking(byVenue ? '' : text);
  const all = useDayBookings(day);
  const refetch = all.refetch;
  useFocusEffect(useCallback(() => void refetch(), [refetch]));

  const ids = new Set(venueHits.map((v) => v.id));
  const dayList = (all.data ?? []).filter((b) => !byVenue || ids.has(b.venue_id)).sort((a, b) => Number(a.status === 'cancelled') - Number(b.status === 'cancelled') || a.start_hour - b.start_hour || a.court_no - b.court_no);
  const dateText = shortDate(new Date(`${day}T00:00:00`), t, ta);
  const heading = byVenue
    ? t('admin.venueBookings', { venue: venueHits.length === 1 ? (ta ? venueHits[0].name_ta : venueHits[0].name_en) : text.trim(), date: dateText })
    : day === todayKey
      ? t('admin.todays')
      : t('admin.bookingsFor', { date: dateText });

  return (
    <AdminPage root title={t('admin.findBooking')}>
      <SearchField value={text} onChangeText={setText} placeholder={t('admin.searchHint')} clearLabel={t('common.close')} autoCapitalize="characters" autoCorrect={false} />

      {!byVenue && (found.isFetching || found.error) ? <Loading error={found.error} retry={() => void found.refetch()} /> : null}
      {!byVenue && found.data?.length === 0 ? (
        <AppText variant="bodyLg" color={colors.muted} align="center">
          {t('admin.noMatch')}
        </AppText>
      ) : null}
      {!byVenue ? found.data?.map((b) => <BookingCard key={b.code} b={b} />) : null}

      <DateField label={t('admin.bookingsOn')} value={day} onChange={setDay} />

      <View style={[adminStyles.row, styles.between]}>
        <AppText variant="heading" weight="bold" style={adminStyles.flex}>
          {heading}
        </AppText>
        <AppText variant="body" color={colors.muted}>
          {t('admin.bookingCount', { count: dayList.length })}
        </AppText>
      </View>
      {!all.data ? <Loading error={all.error} retry={() => void all.refetch()} /> : null}
      {all.data && dayList.length === 0 ? (
        <AppText variant="body" color={colors.muted}>
          {t('admin.noBookingsDay')}
        </AppText>
      ) : null}
      {dayList.map((b) => <BookingCard key={b.code} b={b} />)}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
});
