import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ListCard, ListRow } from '@/components/ListRow';
import { AdminPage } from '@/features/admin/ui';

/** The rest of the admin tools. */
export default function More() {
  const { t } = useTranslation();
  return (
    <AdminPage title={t('admin.more')}>
      <ListCard>
        <ListRow icon="dollar-sign" label={t('admin.pricing')} onPress={() => router.push('/admin/pricing')} />
        <ListRow icon="sliders" label={t('admin.rules')} onPress={() => router.push('/admin/rules')} />
        <ListRow icon="calendar" label={t('admin.holidays')} onPress={() => router.push('/admin/holidays')} />
        <ListRow icon="tag" label={t('admin.coupons')} onPress={() => router.push('/admin/coupons')} />
        <ListRow icon="award" label={t('admin.events')} onPress={() => router.push('/admin/events')} />
        <ListRow icon="message-circle" label={t('admin.support')} onPress={() => router.push('/admin/support')} />
        <ListRow icon="file-text" label={t('admin.reports')} onPress={() => router.push('/admin/reports')} />
      </ListCard>
      <ListCard>
        <ListRow icon="user" label={t('admin.switchBack')} onPress={() => router.replace('/home')} />
      </ListCard>
    </AdminPage>
  );
}
