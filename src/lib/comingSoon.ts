import { Alert } from 'react-native';

import i18n from '@/i18n';

/** For controls whose destination screen isn't built yet. */
export function comingSoon() {
  Alert.alert(i18n.t('common.comingSoon'), i18n.t('common.comingSoonBody'));
}
