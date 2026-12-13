import { useTranslation } from 'react-i18next';

import { ComingSoonScreen } from '@/components/ComingSoonScreen';

/** PLACEHOLDER for screens 15–16 (Search). */
export default function Explore() {
  const { t } = useTranslation();
  return <ComingSoonScreen title={t('tabs.explore')} />;
}
