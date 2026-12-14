import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Sheet } from '@/components/Sheet';
import type { Language } from '@/i18n';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { colors, radius } from '@/theme/tokens';

const OPTIONS = [
  { code: 'en', native: 'language.enNative' },
  { code: 'ta', native: 'language.taNative' },
] as const;

/** Settings → Language. Saved to the device and the profile (§8.2 #3). */
export default function SettingsLanguage() {
  const { t, i18n } = useTranslation();
  const uid = useSession((s) => s.user?.uid);
  const setLanguage = useSettings((s) => s.setLanguage);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const choose = (code: Language) => {
    setLanguage(code);
    if (uid) updateProfile(uid, { language: code });
    router.back();
  };

  return (
    <Sheet title={t('language.title')}>
      <View style={styles.list} accessibilityRole="radiogroup">
        {OPTIONS.map((o) => {
          const on = i18n.language === o.code;
          return (
            <Pressable
              key={o.code}
              onPress={() => choose(o.code)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.option, on && styles.on]}
            >
              <AppText variant="heading" weight="bold" style={styles.flex}>
                {t(o.native)}
              </AppText>
              {on ? <Feather name="check" size={22} color={colors.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 12 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 66, paddingHorizontal: 18, borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.line },
  on: { borderColor: colors.primary, backgroundColor: colors.primary50 },
});
