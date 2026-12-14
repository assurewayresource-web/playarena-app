import Feather from '@expo/vector-icons/Feather';
import Constants from 'expo-constants';
import { Redirect, router } from 'expo-router';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ListCard, ListRow } from '@/components/ListRow';
import { TopBar } from '@/components/TopBar';
import { getLocation } from '@/features/location/catalog';
import { deleteRemoteProfile } from '@/features/profile/sync';
import { auth } from '@/lib/auth';
import { openPage } from '@/lib/links';
import { useBookings } from '@/stores/bookings';
import { useInbox } from '@/stores/inbox';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter } from '@/theme/tokens';

/** Screen 34 — Settings (§8.2: language, location, privacy, terms, delete account). */
export default function Settings() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const uid = useSession((s) => s.user?.uid);
  const profile = useProfileStore((s) => (uid ? s.profiles[uid] : undefined));
  if (!uid || !profile) return <Redirect href="/welcome" />;
  const location = getLocation(profile.locationId);

  const signOut = () =>
    Alert.alert(t('settings.logoutTitle'), undefined, [
      { text: t('profile.cancel'), style: 'cancel' },
      { text: t('settings.logout'), style: 'destructive', onPress: () => void auth.signOut() },
    ]);

  // TODO(backend): delete the account and its data server-side (required by Google Play before release).
  const deleteAccount = () =>
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteBody'), [
      { text: t('profile.cancel'), style: 'cancel' },
      {
        text: t('settings.deleteConfirm'),
        style: 'destructive',
        onPress: () => {
          // The server copy goes first, while still signed in; otherwise the next sign-in would restore it.
          void deleteRemoteProfile(uid).then(async () => {
            await auth.signOut();
            useBookings.getState().removeUser(uid);
            useInbox.getState().removeUser(uid);
            useProfileStore.getState().removeProfile(uid);
          }, () => Alert.alert(t('settings.deleteFailed')));
        },
      },
    ]);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('settings.title')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Section title={t('settings.preferences')} />
        <ListCard>
          <ListRow
            icon="globe"
            label={t('settings.language')}
            value={ta ? t('language.taNative') : t('language.enNative')}
            onPress={() => router.push('/account/language')}
          />
          <ListRow
            icon="map-pin"
            label={t('settings.location')}
            value={location ? (ta ? location.nameTa : location.nameEn) : ''}
            onPress={() => router.push({ pathname: '/location', params: { from: 'home' } })}
          />
        </ListCard>

        <Section title={t('settings.support')} />
        <ListCard>
          <ListRow icon="help-circle" label={t('help.title')} onPress={() => router.push('/account/help')} />
          <ListRow icon="file-text" label={t('links.terms')} onPress={() => openPage('terms')} />
          <ListRow icon="lock" label={t('links.privacy')} onPress={() => openPage('privacy')} />
          <ListRow icon="trash-2" label={t('settings.delete')} onPress={deleteAccount} danger />
        </ListCard>

        <Button
          variant="outline"
          label={t('settings.logout')}
          icon={<Feather name="log-out" size={18} color={colors.ink} />}
          onPress={signOut}
          style={styles.logout}
        />
        <AppText variant="caption" color={colors.muted2} align="center">
          {t('settings.version', { version: Constants.expoConfig?.version ?? '' })}
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title }: { title: string }) {
  return (
    <AppText variant="body" weight="bold" color={colors.muted} style={styles.section} accessibilityRole="header">
      {title}
    </AppText>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  content: { padding: gutter, paddingBottom: 28, gap: 10 },
  section: { marginTop: 8 },
  logout: { marginTop: 14 },
});
