import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Linking, StyleSheet, View } from 'react-native';
import { Trans, useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { GoogleLogo } from '@/components/GoogleLogo';
import { IconButton } from '@/components/IconButton';
import { PhoneField } from '@/components/PhoneField';
import { Screen } from '@/components/Screen';
import { useAfterSignIn } from '@/features/auth/useAfterSignIn';
import { auth, AuthError, type AuthErrorCode } from '@/lib/auth';
import { INDIAN_MOBILE, toE164 } from '@/lib/format';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

const schema = z.object({
  mobile: z.string().regex(INDIAN_MOBILE, 'signIn.invalidMobile'),
});
type FormValues = z.infer<typeof schema>;

const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://playarena.in/terms';
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://playarena.in/privacy';

const errorCode = (e: unknown): AuthErrorCode => (e instanceof AuthError ? e.code : 'generic');

/** Screen 4 — Sign in (mobile OTP or Google). */
export default function SignIn() {
  const { t } = useTranslation();
  useAfterSignIn();
  const setPendingPhone = useSession((s) => s.setPendingPhone);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<AuthErrorCode | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { mobile: '' },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const mobile = useWatch({ control, name: 'mobile' });

  const onSendCode = handleSubmit(async ({ mobile }) => {
    const e164 = toE164(mobile);
    try {
      await auth.sendCode(e164);
      setPendingPhone(e164);
      router.push('/verify');
    } catch (e) {
      setError('mobile', { message: `errors.${errorCode(e)}` });
    }
  });

  const onGoogle = async () => {
    setGoogleError(null);
    setGoogleLoading(true);
    try {
      await auth.signInWithGoogle(); // success → useAfterSignIn navigates
    } catch (e) {
      setGoogleError(errorCode(e));
    } finally {
      setGoogleLoading(false);
    }
  };

  const busy = isSubmitting || googleLoading;
  const fieldError = errors.mobile?.message;

  return (
    <Screen scroll>
      <IconButton
        icon="chevron-left"
        accessibilityLabel={t('common.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
        style={styles.back}
      />

      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        {t('signIn.title')}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
        {t('signIn.subtitle')}
      </AppText>

      <View style={styles.form}>
        <Controller
          control={control}
          name="mobile"
          render={({ field: { value, onChange, onBlur, ref } }) => (
            <PhoneField
              ref={ref}
              label={t('signIn.mobileLabel')}
              placeholder={t('signIn.mobilePlaceholder')}
              value={value}
              onChangeDigits={onChange}
              onBlur={onBlur}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => void onSendCode()}
              editable={!busy}
              // Keys come from zod / auth errors above; all exist in en.json.
              error={fieldError ? t(fieldError as 'signIn.invalidMobile') : undefined}
            />
          )}
        />

        <Button
          label={t('signIn.sendCode')}
          onPress={() => void onSendCode()}
          loading={isSubmitting}
          disabled={mobile.length < 10 || googleLoading}
          style={styles.sendCode}
        />

        <View style={styles.orRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.orLine} />
          <AppText variant="body" color={colors.muted}>
            {t('signIn.or')}
          </AppText>
          <View style={styles.orLine} />
        </View>

        <Button
          label={t('signIn.google')}
          variant="outline"
          icon={<GoogleLogo size={22} />}
          onPress={onGoogle}
          loading={googleLoading}
          disabled={isSubmitting}
        />
        {googleError ? (
          <AppText variant="body" color={colors.error} align="center" style={styles.googleError} accessibilityLiveRegion="polite">
            {t(`errors.${googleError}`)}
          </AppText>
        ) : null}

        <AppText variant="body" color={colors.muted} align="center" style={styles.legal}>
          <Trans
            i18nKey="signIn.legal"
            components={{
              terms: (
                <AppText variant="body" weight="bold" accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL)} />
              ),
              privacy: (
                <AppText variant="body" weight="bold" accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)} />
              ),
            }}
          />
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginTop: 8 },
  title: { marginTop: 20 },
  subtitle: { marginTop: 8 },
  form: { marginTop: 28 },
  sendCode: { marginTop: 16 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 20 },
  orLine: { flex: 1, height: 1, backgroundColor: colors.line },
  googleError: { marginTop: 10 },
  legal: { marginTop: 20, paddingBottom: 16 },
});
