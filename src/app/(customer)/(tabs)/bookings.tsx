import { useTranslation } from 'react-i18next';

import { ComingSoonScreen } from '@/components/ComingSoonScreen';

/** PLACEHOLDER for screens 26–27 (My bookings). */
export default function Bookings() {
  const { t } = useTranslation();
  return <ComingSoonScreen title={t('tabs.bookings')} />;
}
