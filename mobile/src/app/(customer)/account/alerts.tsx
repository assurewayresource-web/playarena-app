import { ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/TopBar';
import { AlertSettings } from '@/features/notifications/AlertSettings';
import { colors, gutter } from '@/theme/tokens';

/** Account → Notifications: the on/off switches. The inbox itself opens from the bell on Home. */
export default function Alerts() {
  const { t } = useTranslation();
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('inbox.title')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AlertSettings />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  content: { padding: gutter },
});
