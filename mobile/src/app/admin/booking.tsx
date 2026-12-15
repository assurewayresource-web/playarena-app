import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SPORT_ICONS } from '@/components/SportChip';
import { UNIT, useFindBooking, useVenues } from '@/features/admin/api';
import { maskMobile } from '@/features/admin/stats';
import { AdminPage, adminStyles, Badge, Loading } from '@/features/admin/ui';
import { formatRupees } from '@/features/booking/pricing';
import { shortDate } from '@/features/booking/useHold';
import { slotRange } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

/** One booking in full: who, when, what they paid, with Cancel and Call. Opened from Find booking. */
export default function BookingDetails() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { code } = useLocalSearchParams<{ code: string }>();
  const found = useFindBooking(code ?? '');
  const venues = useVenues();
  const b = found.data?.find((x) => x.code === code);

  if (!b) {
    return (
      <AdminPage title={t('admin.bookingDetails')}>
        <Loading error={found.error} retry={() => void found.refetch()} />
      </AdminPage>
    );
  }
  const venue = venues.data?.find((v) => v.id === b.venue_id);
  const facts = [
    ['customer', b.customer_name ?? t('admin.deletedUser')],
    ['mobile', b.customer_mobile ? maskMobile(b.customer_mobile) : '—'],
    ['players', String(b.players)],
    ['paid', `${formatRupees(b.paid)} · ${b.method.toUpperCase()}`],
    ['venue', (ta ? venue?.name_ta : venue?.name_en) ?? b.venue_id],
    ['equipment', b.equipment.map((e) => `${e.id} × ${e.qty}`).join(', ') || '—'],
  ] as const;

  return (
    <AdminPage title={t('admin.bookingDetails')}>
      <View style={adminStyles.card}>
        <View style={[adminStyles.row, styles.between]}>
          <Badge tone={b.status === 'confirmed' ? 'success' : 'plain'} label={t(`admin.booking_${b.status}`)} />
          <AppText variant="body" color={colors.muted}>
            {b.code}
          </AppText>
        </View>
        <View style={adminStyles.row}>
          <View style={styles.icon}>
            <MaterialCommunityIcons name={SPORT_ICONS[b.sport_code]} size={26} color={colors.white} />
          </View>
          <View style={adminStyles.flex}>
            <AppText variant="bodyLg" weight="bold">
              {t(`sports.${b.sport_code}`)} · {t(`admin.unit_${UNIT[b.sport_code]}`)} {b.court_no}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {shortDate(new Date(`${b.slot_date}T00:00:00`), t, ta)} · {slotRange(b.start_hour, b.hours)}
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
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  icon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  fact: { width: '50%', paddingRight: 8 },
});
