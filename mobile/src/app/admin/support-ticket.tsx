import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useTickets } from '@/features/admin/api';
import { AdminPage, adminStyles, Loading, showFailure } from '@/features/admin/ui';
import { colors } from '@/theme/tokens';

/** One support ticket: read it, answer it, close it. */
export default function SupportTicket() {
  const { t } = useTranslation();
  const { code } = useLocalSearchParams<{ code: string }>();
  const tickets = useTickets();
  const { replyTicket } = useAdminWrites();
  const k = tickets.data?.find((x) => x.code === code);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const failed = showFailure(t('admin.saveFailed'));

  const send = (close: boolean) => {
    setBusy(true);
    replyTicket(code!, reply, close).then(
      () => {
        setReply('');
        setBusy(false);
        if (close) router.back();
        else Alert.alert(t('admin.replySent'));
      },
      (e: unknown) => {
        setBusy(false);
        failed(e);
      },
    );
  };

  return (
    <AdminPage
      title={code ?? ''}
      subtitle={k ? t('admin.ticketTopic', { topic: t(`help.topic_${k.topic}`) }) : undefined}
      footer={
        k && k.status !== 'closed' ? (
          <View style={adminStyles.row}>
            <Button variant="outline" label={t('admin.closeTicket')} onPress={() => send(true)} disabled={busy} style={adminStyles.flex} />
            <Button label={t('admin.sendReply')} onPress={() => send(false)} disabled={reply.trim().length < 2} loading={busy} style={adminStyles.flex} />
          </View>
        ) : null
      }
    >
      {!k ? (
        <Loading error={tickets.error} retry={() => void tickets.refetch()} />
      ) : (
        <>
          <View style={adminStyles.card}>
            <AppText variant="body" color={colors.muted}>
              {t('admin.ticketFrom', { name: k.customer_name ?? t('admin.deletedUser') })}
            </AppText>
            <AppText variant="bodyLg">{k.message}</AppText>
          </View>
          {k.reply ? (
            <View style={adminStyles.card}>
              <AppText variant="body" color={colors.muted}>
                {t('admin.yourReply')}
              </AppText>
              <AppText variant="bodyLg">{k.reply}</AppText>
            </View>
          ) : null}
          {k.status !== 'closed' ? <TextField label={t('admin.yourReply')} value={reply} onChangeText={setReply} multiline maxLength={1000} /> : null}
        </>
      )}
    </AdminPage>
  );
}
