import Constants from 'expo-constants';
import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ListCard, ListRow } from '@/components/ListRow';
import { TopBar } from '@/components/TopBar';
import { bookingStatus } from '@/features/booking/view';
import { formatE164, initials } from '@/lib/format';
import { refreshAdmin, useAdmin } from '@/stores/admin';
import { useBookings, type Booking } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const NONE: Booking[] = [];

/** Screen 33 — Account (no tab bar). */
export default function Account() {
  const { t } = useTranslation();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const bookings = useBookings((s) => (user ? s.byUid[user.uid] : undefined)) ?? NONE;
  const isAdmin = useAdmin((s) => s.isAdmin === true);
  // Picks up a change made on the server (someone just made this account an admin) without signing out.
  useEffect(() => {
    void refreshAdmin(user?.uid);
  }, [user?.uid]);
  if (!user || !profile) return <Redirect href="/welcome" />;

  const now = new Date();
  const made = bookings.filter((b) => b.status === 'confirmed');
  const played = made.filter((b) => bookingStatus(b, now) === 'completed').reduce((sum, b) => sum + b.hours, 0);
  // Name, date of birth and sports are required at sign-up; email and gender can still be added.
  const missing = [!profile.email && 'email', !profile.gender && 'gender'].filter(Boolean) as ('email' | 'gender')[];
  const percent = 100 - missing.length * 20;
  const edit = () => router.push('/account/edit');

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('account.title')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={[styles.card, styles.row]}>
          <View style={styles.avatar}>
            <AppText variant="sheetTitle" color={colors.primary}>
              {initials(profile.fullName)}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText variant="heading" weight="bold" numberOfLines={2}>
              {profile.fullName}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {user.phoneNumber ? formatE164(user.phoneNumber) : (user.email ?? '')}
            </AppText>
          </View>
          <Pressable onPress={edit} accessibilityRole="button" style={styles.edit}>
            <AppText variant="body" weight="bold">
              {t('account.edit')}
            </AppText>
          </Pressable>
        </View>

        {missing.length > 0 ? (
          <Pressable onPress={edit} accessibilityRole="button" style={styles.card}>
            <View style={styles.row}>
              <AppText variant="bodyLg" weight="bold" style={styles.flex}>
                {t('account.completion')}
              </AppText>
              <AppText variant="bodyLg" weight="bold" color={colors.primary}>
                {percent}%
              </AppText>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${percent}%` }]} />
            </View>
            <AppText variant="body" color={colors.muted}>
              {t(`account.add_${missing[0]}`)}
            </AppText>
          </Pressable>
        ) : null}

        <View style={styles.stats}>
          <Stat label={t('account.bookings')} value={made.length} />
          <Stat label={t('account.hours')} value={played} />
        </View>

        <ListCard>
          <ListRow icon="heart" label={t('account.favourites')} onPress={() => router.push('/account/favourites')} />
          <ListRow icon="activity" label={t('account.sports')} onPress={() => router.push('/account/sports')} />
          <ListRow icon="credit-card" label={t('payments.title')} onPress={() => router.push('/account/payments')} />
          <ListRow icon="bell" label={t('inbox.title')} onPress={() => router.push('/account/alerts')} />
          <ListRow icon="settings" label={t('settings.title')} onPress={() => router.push('/account/settings')} />
          {isAdmin ? <ListRow icon="shield" label={t('admin.switch')} onPress={() => router.replace('/admin/overview')} /> : null}
        </ListCard>

        <AppText variant="caption" color={colors.muted2} align="center" style={styles.version}>
          {t('settings.version', { version: Constants.expoConfig?.version ?? '' })}
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={[styles.card, styles.flex]}>
      <AppText variant="body" color={colors.muted}>
        {label}
      </AppText>
      <AppText variant="sheetTitle">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: gutter, gap: 14 },
  version: { marginTop: 'auto' },
  card: { padding: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 66, height: 66, borderRadius: 33, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  edit: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line2 },
  track: { height: 9, borderRadius: 5, marginVertical: 10, overflow: 'hidden', backgroundColor: colors.bg2 },
  fill: { height: '100%', borderRadius: 5, backgroundColor: colors.primary },
  stats: { flexDirection: 'row', gap: 14 },
});
