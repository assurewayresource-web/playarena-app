import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { useTickets } from '@/features/admin/api';
import { AdminPage, adminStyles, Badge, Loading } from '@/features/admin/ui';
import { colors } from '@/theme/tokens';

/** Support tickets from players, open ones first. */
export default function Support() {
  const { t } = useTranslation();
  const tickets = useTickets();
  const order = { open: 0, answered: 1, closed: 2 } as const;
  const sorted = [...(tickets.data ?? [])].sort((a, b) => order[a.status] - order[b.status]);
  return (
    <AdminPage title={t('admin.support')}>
      {!tickets.data ? (
        <Loading error={tickets.error} retry={() => void tickets.refetch()} />
      ) : sorted.length === 0 ? (
        <AppText variant="body" color={colors.muted} align="center">
          {t('admin.supportNone')}
        </AppText>
      ) : (
        sorted.map((k) => (
          <Pressable key={k.code} onPress={() => router.push({ pathname: '/admin/support-ticket', params: { code: k.code } })} accessibilityRole="button" style={adminStyles.card}>
            <View style={adminStyles.row}>
              <AppText variant="bodyLg" weight="bold" style={adminStyles.flex}>
                {k.code} · {t(`help.topic_${k.topic}`)}
              </AppText>
              <Badge tone={k.status === 'open' ? 'warning' : k.status === 'answered' ? 'success' : 'plain'} label={t(`admin.ticket${k.status === 'open' ? 'Open' : k.status === 'answered' ? 'Answered' : 'Closed'}`)} />
            </View>
            <AppText variant="body" color={colors.muted} numberOfLines={2}>
              {k.message}
            </AppText>
          </Pressable>
        ))
      )}
    </AdminPage>
  );
}
