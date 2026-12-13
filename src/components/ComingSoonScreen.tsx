import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/tokens';
import { AppText } from './AppText';
import { Screen } from './Screen';

/** Stand-in for a tab whose screen isn't built yet. */
export function ComingSoonScreen({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <Screen edges={['top']} contentStyle={styles.center}>
      <AppText variant="title" align="center" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} align="center">
        {t('common.comingSoonBody')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({ center: { justifyContent: 'center', gap: 8 } });
