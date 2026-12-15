import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useAdminWrites, useEvents, type AdminEvent } from '@/features/admin/api';
import { deletePhoto } from '@/features/admin/media';
import { AdminPage, adminStyles, Badge, Loading, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { colors, radius } from '@/theme/tokens';

/** Tournaments and events players see on Home. */
export default function Events() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const events = useEvents();
  const { setEventStatus, removeEvent } = useAdminWrites();
  const failed = showFailure(t('admin.saveFailed'));
  const today = dateKey(new Date());
  const day = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const ask = (e: AdminEvent) =>
    Alert.alert(t('admin.removeEventTitle'), t('admin.removeEventBody'), [
      { text: t('common.close'), style: 'cancel' },
      { text: t('admin.delete'), style: 'destructive', onPress: () => void removeEvent(e.id).then(() => (e.image_url ? deletePhoto(e.image_url) : undefined)).catch(failed) },
    ]);

  return (
    <AdminPage title={t('admin.events')} footer={<Button label={t('admin.addEvent')} onPress={() => router.push('/admin/event-new')} />}>
      {!events.data ? (
        <Loading error={events.error} retry={() => void events.refetch()} />
      ) : events.data.length === 0 ? (
        <AppText variant="body" color={colors.muted} style={styles.none}>
          {t('admin.eventsNone')}
        </AppText>
      ) : (
        events.data.map((e) => {
          const over = (e.ends_on ?? e.starts_on) < today;
          return (
            <View key={e.id} style={adminStyles.card}>
              {e.image_url ? <Image source={{ uri: e.image_url }} style={styles.photo} contentFit="cover" /> : null}
              <View style={adminStyles.row}>
                <View style={adminStyles.flex}>
                  <AppText variant="bodyLg" weight="bold">
                    {ta && e.title_ta ? e.title_ta : e.title_en}
                  </AppText>
                  <AppText variant="body" color={colors.muted}>
                    {day(e.starts_on)}
                    {e.start_hour !== null ? ` · ${e.start_hour}:00` : ''}
                  </AppText>
                </View>
                {over ? <Badge tone="plain" label={t('admin.eventPast')} /> : null}
              </View>
              <View style={adminStyles.row}>
                <AppText variant="body" style={adminStyles.flex}>
                  {t(e.status === 'published' ? 'admin.eventPublished' : 'admin.eventHidden')}
                </AppText>
                <Switch
                  value={e.status === 'published'}
                  onValueChange={(on) => void setEventStatus(e.id, on ? 'published' : 'draft').catch(failed)}
                  accessibilityLabel={t('admin.eventPublished')}
                  trackColor={{ false: colors.line2, true: colors.primary }}
                  thumbColor={colors.white}
                />
              </View>
              <View style={adminStyles.row}>
                <AppText variant="body" weight="bold" color={colors.primary} onPress={() => router.push({ pathname: '/admin/event-new', params: { id: e.id } })} accessibilityRole="button" style={adminStyles.flex}>
                  {t('account.edit')}
                </AppText>
                <AppText variant="body" weight="bold" color={colors.error} onPress={() => ask(e)} accessibilityRole="button">
                  {t('admin.delete')}
                </AppText>
              </View>
            </View>
          );
        })
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 140, borderRadius: radius.lg, backgroundColor: colors.line },
  none: { textAlign: 'center', paddingVertical: 32 },
});
