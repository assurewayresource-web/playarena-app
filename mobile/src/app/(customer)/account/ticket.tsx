import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Sheet } from '@/components/Sheet';
import { sendTicket } from '@/features/support/remote';
import { isSynced } from '@/lib/supabase';
import { TICKET_TOPICS, type TicketTopic } from '@/stores/inbox';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

/** Help centre → Raise ticket (dev builds until support tickets have a server). */
export default function RaiseTicket() {
  const { t } = useTranslation();
  const uid = useSession((s) => s.user?.uid);
  const name = useProfileStore((s) => (uid ? s.profiles[uid]?.fullName : undefined)) ?? '';
  const [busy, setBusy] = useState(false);
  const [topic, setTopic] = useState<TicketTopic>('booking');
  const [message, setMessage] = useState('');
  const submit = () => {
    if (!uid) return;
    setBusy(true);
    void sendTicket(uid, name, topic, message.trim()).finally(() => router.back());
  };

  return (
    <Sheet title={t('help.raise')}>
      <View style={styles.topics} accessibilityRole="radiogroup">
        {TICKET_TOPICS.map((k) => (
          <Chip key={k} label={t(`help.topic_${k}`)} selected={topic === k} onPress={() => setTopic(k)} />
        ))}
      </View>
      <TextInput
        value={message}
        onChangeText={setMessage}
        placeholder={t('help.message')}
        placeholderTextColor={colors.muted2}
        accessibilityLabel={t('help.message')}
        multiline
        maxLength={1000}
        style={styles.input}
      />
      {uid && isSynced(uid) ? null : (
        <AppText variant="body" color={colors.muted} style={styles.note}>
          {t('help.localNote')}
        </AppText>
      )}
      <Button label={t('help.save')} onPress={submit} disabled={message.trim().length < 5} loading={busy} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  input: { minHeight: 120, marginTop: 16, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line2, color: colors.ink, fontSize: 16, textAlignVertical: 'top' },
  note: { marginVertical: 12 },
});
