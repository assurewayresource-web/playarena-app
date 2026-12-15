import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ListCard, ListRow } from '@/components/ListRow';
import { AdminPage } from '@/features/admin/ui';

/** Tools that are not already tiles on Overview → Manage. */
export default function More() {
  const { t } = useTranslation();
  return (
    <AdminPage root title={t('admin.more')}>
      <ListCard>
        <ListRow icon="message-circle" label={t('admin.support')} onPress={() => router.push('/admin/support')} />
        <ListRow icon="file-text" label={t('admin.reports')} onPress={() => router.push('/admin/reports')} />
      </ListCard>
      <ListCard>
        <ListRow icon="user" label={t('admin.switchBack')} onPress={() => router.replace('/home')} />
      </ListCard>
    </AdminPage>
  );
}
