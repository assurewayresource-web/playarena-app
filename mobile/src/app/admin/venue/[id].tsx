import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SPORT_ICONS } from '@/components/SportChip';
import { UNIT, useAdminWrites, useVenues } from '@/features/admin/api';
import { deletePhoto } from '@/features/admin/media';
import { PhotoStrip } from '@/features/admin/PhotoStrip';
import { AdminPage, adminStyles, Badge, Loading, showFailure } from '@/features/admin/ui';
import { formatRupees } from '@/features/booking/pricing';
import { colors, radius } from '@/theme/tokens';

/** Screen 42 — Sports & courts of one venue. */
export default function SportsAndCourts() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const venues = useVenues();
  const { setCourtStatus, setVenueStatus, deleteVenue } = useAdminWrites();
  const venue = venues.data?.find((v) => v.id === id);
  const failed = showFailure(t('admin.saveFailed'));
  const track = { false: colors.line2, true: colors.primary };
  const bookable = venue?.venue_sports.some((s) => s.visible && s.courts.length > 0);

  return (
    <AdminPage
      title={t('admin.sportsCourts')}
      subtitle={venue && (i18n.language === 'ta' ? venue.name_ta : venue.name_en)}
      footer={venue ? <Button label={t('admin.addSport')} onPress={() => router.push({ pathname: '/admin/venue/sport', params: { venueId: venue.id } })} /> : null}
    >
      {!venue ? (
        <Loading error={venues.error} retry={() => void venues.refetch()} />
      ) : (
        <>
          <View style={[adminStyles.card, adminStyles.row]}>
            <View style={adminStyles.flex}>
              <AppText variant="bodyLg" weight="bold">
                {t('admin.visible')}
              </AppText>
              <AppText variant="body" color={colors.muted}>
                {t(bookable ? 'admin.visibleHint' : 'admin.needsCourt')}
              </AppText>
            </View>
            <Switch
              value={venue.status === 'active'}
              disabled={!bookable && venue.status !== 'active'}
              onValueChange={(on) => void setVenueStatus(venue.id, on ? 'active' : 'draft').catch(failed)}
              accessibilityLabel={t('admin.visible')}
              trackColor={track}
              thumbColor={colors.white}
            />
          </View>
          <Button variant="outline" label={t('admin.editDetails')} onPress={() => router.push({ pathname: '/admin/venue/new', params: { id: venue.id } })} />
          <Button label={t('admin.slotsTitle')} onPress={() => router.push({ pathname: '/admin/venue/slots', params: { id: venue.id } })} />
          <PhotoStrip venueId={venue.id} urls={venue.photo_urls ?? []} />
          {venue.venue_sports.map((s) => {
            const unit = t(`admin.unit_${UNIT[s.sport_code]}`);
            const courts = [...s.courts].sort((a, b) => a.number - b.number);
            return (
              <View key={s.id} style={adminStyles.card}>
                <View style={adminStyles.row}>
                  <View style={styles.icon}>
                    <MaterialCommunityIcons name={SPORT_ICONS[s.sport_code]} size={24} color={colors.primary} />
                  </View>
                  <View style={adminStyles.flex}>
                    <AppText variant="bodyLg" weight="bold">
                      {t(`sports.${s.sport_code}`)}
                    </AppText>
                    <AppText variant="body" color={colors.muted}>
                      {t('admin.unitCount', { count: courts.length })} · {t('admin.perHour', { price: formatRupees(s.base_price) })}
                    </AppText>
                  </View>
                  <Pressable
                    onPress={() => router.push({ pathname: '/admin/venue/sport', params: { venueId: venue.id, code: s.sport_code } })}
                    accessibilityRole="button"
                    accessibilityLabel={t('account.edit')}
                    style={styles.edit}
                  >
                    <Feather name="edit-2" size={18} color={colors.ink} />
                  </Pressable>
                </View>
                {courts.map((c) => {
                  const label = c.name ?? `${unit} ${c.number}`;
                  return (
                    <View key={c.id} style={[adminStyles.row, styles.court]}>
                      <AppText variant="bodyLg" style={adminStyles.flex}>
                        {label}
                      </AppText>
                      {c.status !== 'active' ? <Badge tone="warning" label={t(`admin.court_${c.status}`)} /> : null}
                      <Switch
                        value={c.status === 'active'}
                        onValueChange={(on) => void setCourtStatus(c.id, on ? 'active' : 'maintenance').catch(failed)}
                        accessibilityLabel={label}
                        trackColor={track}
                        thumbColor={colors.white}
                      />
                    </View>
                  );
                })}
                <Pressable onPress={() => router.push({ pathname: '/admin/venue/court', params: { venueId: venue.id, sportId: String(s.id) } })} accessibilityRole="button" style={styles.add}>
                  <AppText variant="body" weight="bold" color={colors.primary}>
                    + {t(`admin.add_${UNIT[s.sport_code]}`)}
                  </AppText>
                </Pressable>
              </View>
            );
          })}
          <Button
            variant="outline"
            label={t('admin.deleteVenue')}
            onPress={() =>
              Alert.alert(t('admin.deleteVenueTitle'), t('admin.deleteVenueBody'), [
                { text: t('common.close'), style: 'cancel' },
                {
                  text: t('admin.delete'),
                  style: 'destructive',
                  onPress: () =>
                    void deleteVenue(venue.id).then(async (r) => {
                      if (r.error === 'has_bookings') return Alert.alert(t('admin.deleteVenueBlocked'));
                      for (const url of r.photos ?? []) await deletePhoto(url).catch(() => undefined);
                      router.back();
                    }, failed),
                },
              ])
            }
          />
        </>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  icon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary50 },
  edit: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  court: { paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
  add: { paddingVertical: 8 },
});
