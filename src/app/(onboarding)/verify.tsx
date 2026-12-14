import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type TextInputInstance } from 'react-native';
import { Trans, useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { OTP_LENGTH, OtpInput } from '@/components/OtpInput';
import { Screen } from '@/components/Screen';
import { useAfterSignIn } from '@/features/auth/useAfterSignIn';
import { auth, AuthError, isMockPhone, MOCK_OTP, type AuthErrorCode } from '@/lib/auth';
import { formatCountdown, formatE164 } from '@/lib/format';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

const RESEND_SECONDS = 30; // §5.1: "Resend in 00:30"

function useCountdown(seconds: number) {
  const [deadline, setDeadline] = useState(() => Date.now() + seconds * 1000);
  const [now, setNow] = useState(() => Date.now());
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  useEffect(() => {
    if (remaining === 0) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [remaining]);
  const restart = useCallback(() => {
    setDeadline(Date.now() + seconds * 1000);
    setNow(Date.now());
  }, [seconds]);
  return { remaining, restart };
}

/** Screen 5 — Verify code. */
export default function Verify() {
  const { t } = useTranslation();
  useAfterSignIn();
  const phone = useSession((s) => s.pendingPhone);
  const inputRef = useRef<TextInputInstance>(null);

  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [notice, setNotice] = useState(false);
  const { remaining, restart } = useCountdown(RESEND_SECONDS);

  const verify = useCallback(
    async (value: string) => {
      if (value.length !== OTP_LENGTH || verifying) return;
      setVerifying(true);
      setError(null);
      try {
        await auth.confirmCode(value); // success → useAfterSignIn navigates
      } catch (e) {
        setError(e instanceof AuthError ? e.code : 'generic');
        setCode('');
        inputRef.current?.focus();
      } finally {
        setVerifying(false);
      }
    },
    [verifying],
  );

  const onChange = (value: string) => {
    setCode(value);
    if (error) setError(null);
    setNotice(false);
    if (value.length === OTP_LENGTH) void verify(value); // submit as soon as the 6th digit lands
  };

  const onResend = async () => {
    if (!phone || remaining > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      await auth.sendCode(phone);
      setCode('');
      setNotice(true);
      restart();
    } catch (e) {
      setError(e instanceof AuthError ? e.code : 'generic');
    } finally {
      setResending(false);
    }
  };

  // Deep link / reload with no OTP in flight → back to the number entry.
  if (!phone) return <Redirect href="/sign-in" />;

  const showAutoDetect = Platform.OS !== 'ios'; // Android reads the SMS; iOS offers it on the keyboard

  return (
    <Screen scroll>
      <IconButton
        icon="chevron-left"
        accessibilityLabel={t('common.back')}
        onPress={() => router.back()}
        style={styles.back}
      />

      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        {t('verify.title')}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
        <Trans
          i18nKey="verify.sentTo"
          values={{ phone: formatE164(phone) }}
          components={{ b: <AppText variant="bodyLg" weight="bold" /> }}
        />
      </AppText>
      <AppText
        variant="bodyLg"
        weight="bold"
        color={colors.primary}
        accessibilityRole="button"
        onPress={() => router.back()}
        suppressHighlighting={false}
        style={styles.change}
      >
        {t('verify.change')}
      </AppText>

      <View style={styles.otp}>
        <OtpInput
          ref={inputRef}
          value={code}
          onChange={onChange}
          error={!!error}
          disabled={verifying}
          accessibilityLabel={t('verify.codeField')}
        />
      </View>

      <View style={styles.statusRow}>
        <View style={styles.detect}>
          {showAutoDetect ? (
            <>
              <MaterialCommunityIcons name="shield-check-outline" size={18} color={colors.success} />
              <AppText variant="body" color={colors.muted} numberOfLines={2} style={styles.detectText}>
                {t('verify.detecting')}
              </AppText>
            </>
          ) : null}
        </View>
        {remaining > 0 ? (
          <AppText variant="body" color={colors.muted} accessibilityLiveRegion="none">
            <Trans
              i18nKey="verify.resendIn"
              values={{ time: formatCountdown(remaining) }}
              components={{ b: <AppText variant="body" weight="bold" /> }}
            />
          </AppText>
        ) : (
          <AppText
            variant="body"
            weight="bold"
            color={resending ? colors.muted2 : colors.primary}
            accessibilityRole="button"
            accessibilityState={{ disabled: resending }}
            onPress={onResend}
          >
            {t('verify.resend')}
          </AppText>
        )}
      </View>

      {error ? (
        <AppText variant="body" color={colors.error} style={styles.message} accessibilityLiveRegion="assertive">
          {t(`errors.${error}`)}
        </AppText>
      ) : notice ? (
        <AppText variant="body" color={colors.success} style={styles.message} accessibilityLiveRegion="polite">
          {t('verify.resent')}
        </AppText>
      ) : null}

      <Button
        label={t('verify.verify')}
        onPress={() => verify(code)}
        loading={verifying}
        disabled={code.length < OTP_LENGTH}
        style={styles.verify}
      />

      {isMockPhone ? (
        <AppText variant="caption" color={colors.muted2} align="center" style={styles.devHint}>
          DEV · mock auth · code {MOCK_OTP}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginTop: 8 },
  title: { marginTop: 20 },
  subtitle: { marginTop: 8 },
  change: { marginTop: 2, alignSelf: 'flex-start' },
  otp: { marginTop: 28 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16 },
  detect: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  detectText: { flexShrink: 1 },
  message: { marginTop: 12 },
  verify: { marginTop: 24 },
  devHint: { marginTop: 16 },
});
