import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SearchField } from '@/components/SearchField';
import { SPORT_ICONS } from '@/components/SportChip';
import { UNIT, useAdminBookings, useFindBooking, useVenues } from '@/features/admin/api';
import { maskMobile, type AdminBooking } from '@/features/admin/stats';
import { AdminPage, adminStyles, Badge, Loading } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { formatRupees } from '@/features/booking/pricing';
import { shortDate } from '@/features/booking/useHold';
import { slotRange } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

/** Screen 39 — Find booking, with today's bookings. */
export default function FindBooking() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const [text, setText] = useState('');
  const found = useFindBooking(text);
  const all = useAdminBookings();
  const venues = useVenues();
  const refetch = all.refetch;
  useFocusEffect(useCallback(() => void refetch(), [refetch]));

  const today = all.data?.filter((b) => b.slot_date === dateKey(new Date()) && b.status === 'confirmed') ?? [];
  const unit = (b: AdminBooking) => `${t(`admin.unit_${UNIT[b.sport_code]}`)} ${b.court_no}`;
  const range = (b: AdminBooking) => slotRange(b.start_hour, b.hours);
  const who = (b: AdminBooking) => b.customer_name ?? t('admin.deletedUser');
  const paid = (b: AdminBooking) => <Badge tone={b.status === 'confirmed' ? 'success' : 'plain'} label={t(`admin.booking_${b.status}`)} />;

  return (
    <AdminPage title={t('admin.findBooking')}>
      <SearchField value={text} onChangeText={setText} placeholder={t('admin.searchHint')} clearLabel={t('common.close')} autoCapitalize="characters" autoCorrect={false} />

      {found.isFetching || found.error ? <Loading error={found.error} retry={() => void found.refetch()} /> : null}
      {found.data?.length === 0 ? (
        <AppText variant="bodyLg" color={colors.muted} align="center">
          {t('admin.noMatch')}
        </AppText>
      ) : null}
      {found.data?.map((b) => {
        const venue = venues.data?.find((v) => v.id === b.venue_id);
        const facts = [
          ['customer', who(b)],
          ['mobile', b.customer_mobile ? maskMobile(b.customer_mobile) : '—'],
          ['players', String(b.players)],
          ['paid', `${formatRupees(b.paid)} · ${b.method.toUpperCase()}`],
          ['venue', (ta ? venue?.name_ta : venue?.name_en) ?? b.venue_id],
          ['equipment', b.equipment.map((e) => `${e.id} × ${e.qty}`).join(', ') || '—'],
        ] as const;
        return (
          <View key={b.code} style={adminStyles.card}>
            <View style={[adminStyles.row, styles.between]}>
              {paid(b)}
              <AppText variant="body" color={colors.muted}>
                {b.code}
              </AppText>
            </View>
            <View style={adminStyles.row}>
              <View style={[styles.icon, styles.dark]}>
                <MaterialCommunityIcons name={SPORT_ICONS[b.sport_code]} size={26} color={colors.white} />
              </View>
              <View style={adminStyles.flex}>
                <AppText variant="bodyLg" weight="bold">
                  {t(`sports.${b.sport_code}`)} · {unit(b)}
                </AppText>
                <AppText variant="body" color={colors.muted}>
                  {shortDate(new Date(`${b.slot_date}T00:00:00`), t, ta)} · {range(b)}
                </AppText>
              </View>
            </View>
            <View style={styles.facts}>
              {facts.map(([key, value]) => (
                <View key={key} style={styles.fact}>
                  <AppText variant="body" color={colors.muted}>
                    {t(`admin.field_${key}`)}
                  </AppText>
                  <AppText variant="body" weight="bold">
                    {value}
                  </AppText>
                </View>
              ))}
            </View>
            {b.status === 'confirmed' ? <Button variant="outline" label={t('admin.cancelBooking')} onPress={() => router.push({ pathname: '/admin/cancel-booking', params: { code: b.code } })} /> : null}
            {b.customer_mobile ? <Button variant="outline" label={t('admin.call')} onPress={() => void Linking.openURL(`tel:${b.customer_mobile}`)} /> : null}
          </View>
        );
      })}

      <View style={[adminStyles.row, styles.between]}>
        <AppText variant="heading" weight="bold">
          {t('admin.todays')}
        </AppText>
        <AppText variant="body" color={colors.muted}>
          {t('admin.bookingCount', { count: today.length })}
        </AppText>
      </View>
      {!all.data ? <Loading error={all.error} retry={() => void all.refetch()} /> : null}
      {today.map((b) => (
        <Pressable key={b.code} onPress={() => router.push({ pathname: '/admin/cancel-booking', params: { code: b.code } })} accessibilityRole="button" style={[adminStyles.card, adminStyles.row]}>
          <View style={styles.icon}>
            <MaterialCommunityIcons name={SPORT_ICONS[b.sport_code]} size={24} color={colors.primary} />
          </View>
          <View style={adminStyles.flex}>
            <AppText variant="bodyLg" weight="bold">
              {who(b)} · {t('admin.playerCount', { count: b.players })}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {unit(b)} · {range(b)} · {b.code}
            </AppText>
          </View>
          {paid(b)}
        </Pressable>
      ))}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  icon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary50 },
  dark: { backgroundColor: colors.ink },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  fact: { width: '50%', paddingRight: 8 },
});
