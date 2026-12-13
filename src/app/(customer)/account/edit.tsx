import { Redirect, router } from 'expo-router';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { TopBar } from '@/components/TopBar';
import { ProfileFields, useProfileForm } from '@/features/profile/ProfileFields';
import type { Profile } from '@/features/profile/types';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter } from '@/theme/tokens';

/** Account → Personal information. */
export default function EditProfile() {
  const uid = useSession((s) => s.user?.uid);
  const profile = useProfileStore((s) => (uid ? s.profiles[uid] : undefined));
  if (!uid || !profile) return <Redirect href="/welcome" />;
  return <EditForm uid={uid} profile={profile} />;
}

function EditForm({ uid, profile }: { uid: string; profile: Profile }) {
  const { t } = useTranslation();
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const form = useProfileForm({ fullName: profile.fullName, email: profile.email ?? '', dob: profile.dob, gender: profile.gender });
  const save = form.submit((values) => {
    updateProfile(uid, values);
    router.back();
  });

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('account.personal')} />
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <ProfileFields form={form} />
        </ScrollView>
        <View style={styles.footer}>
          <Button label={t('account.save')} onPress={() => void save()} loading={form.formState.isSubmitting} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: gutter },
  footer: { paddingHorizontal: gutter, paddingVertical: 12 },
});
