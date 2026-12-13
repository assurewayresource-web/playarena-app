import Feather from '@expo/vector-icons/Feather';
import { zodResolver } from '@hookform/resolvers/zod';
import { Redirect, router } from 'expo-router';
import { useRef } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { ProfileStepLayout } from '@/features/profile/ProfileStepLayout';
import { useLeaveSetup } from '@/features/profile/useLeaveSetup';
import { formatDobDigits, initials, isoToDobDigits, parseDob } from '@/lib/format';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

// Letters in any script (incl. Tamil) plus spaces, dots, apostrophes, hyphens — no digits or symbols.
const NAME_CHARS = /^[^0-9!@#$%^&*()_+=[\]{};:"\\|<>/?~`]+$/;

const schema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'profile.errors.nameRequired')
    .min(2, 'profile.errors.nameInvalid')
    .max(60, 'profile.errors.nameInvalid')
    .regex(NAME_CHARS, 'profile.errors.nameInvalid'),
  email: z.union([z.literal(''), z.email('profile.errors.emailInvalid')]),
  dobDigits: z.string().superRefine((digits, ctx) => {
    const r = parseDob(digits);
    if ('error' in r) ctx.addIssue({ code: 'custom', message: `profile.errors.${r.error}` });
  }),
});
type FormValues = z.infer<typeof schema>;
type ErrorKey = `profile.errors.${keyof typeof import('@/i18n/en.json')['profile']['errors']}`;

/** Screen 6 — Create profile, step 1 of 3. */
export default function ProfileDetails() {
  const { t } = useTranslation();
  const user = useSession((s) => s.user);
  const draft = useProfileStore((s) => (s.draft && user && s.draft.uid === user.uid ? s.draft : null));
  const updateDraft = useProfileStore((s) => s.updateDraft);
  const leave = useLeaveSetup();
  const emailRef = useRef<TextInputInstance>(null);
  const dobRef = useRef<TextInputInstance>(null);

  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      // Google sign-in already gives us a name and email; use them as a starting point.
      fullName: draft?.fullName ?? user?.displayName ?? '',
      email: draft?.email ?? user?.email ?? '',
      dobDigits: isoToDobDigits(draft?.dob),
    },
  });
  const fullName = useWatch({ control, name: 'fullName' });

  if (!user) return <Redirect href="/welcome" />;

  const onContinue = handleSubmit(({ fullName, email, dobDigits }) => {
    const dob = parseDob(dobDigits);
    if (!('iso' in dob)) return; // unreachable: schema already validated
    updateDraft(user.uid, { fullName: fullName.trim(), email: email || null, dob: dob.iso });
    router.push('/profile-2');
  });

  const err = (key?: string) => (key ? t(key as ErrorKey) : undefined);
  const userInitials = initials(fullName);

  return (
    <ProfileStepLayout
      step={1}
      onBack={leave}
      footer={<Button label={t('common.continue')} onPress={() => void onContinue()} loading={formState.isSubmitting} />}
    >
      <View style={styles.avatar} accessible accessibilityLabel={`${t('profile.avatar')}: ${userInitials}`}>
        {userInitials ? (
          <AppText weight="bold" color={colors.primary} style={styles.initials}>
            {userInitials}
          </AppText>
        ) : (
          <Feather name="user" size={40} color={colors.primary} />
        )}
      </View>

      <View style={styles.fields}>
        <Controller
          control={control}
          name="fullName"
          render={({ field, fieldState }) => (
            <TextField
              label={t('profile.fullName')}
              placeholder={t('profile.fullNamePlaceholder')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={err(fieldState.error?.message)}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              submitBehavior="submit"
            />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <TextField
              ref={emailRef}
              label={t('profile.email')}
              placeholder={t('profile.emailPlaceholder')}
              hint={t('profile.emailHint')}
              value={field.value}
              onChangeText={(v) => field.onChange(v.trim())}
              onBlur={field.onBlur}
              error={err(fieldState.error?.message)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => dobRef.current?.focus()}
              submitBehavior="submit"
            />
          )}
        />
        <Controller
          control={control}
          name="dobDigits"
          render={({ field, fieldState }) => (
            <TextField
              ref={dobRef}
              label={t('profile.dob')}
              placeholder={t('profile.dobPlaceholder')}
              value={formatDobDigits(field.value)}
              onChangeText={(text) => {
                let digits = text.replace(/\D/g, '').slice(0, 8);
                // Backspacing over a " / " separator removes no digit — drop the preceding digit instead.
                if (text.length < formatDobDigits(field.value).length && digits === field.value) {
                  digits = digits.slice(0, -1);
                }
                field.onChange(digits);
              }}
              onBlur={field.onBlur}
              error={err(fieldState.error?.message)}
              keyboardType="number-pad"
              autoComplete="birthdate-full"
              maxLength={14}
              returnKeyType="done"
              onSubmitEditing={() => void onContinue()}
              right={<Feather name="calendar" size={22} color={colors.muted} />}
            />
          )}
        />
      </View>
    </ProfileStepLayout>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 34, lineHeight: 42 },
  fields: { marginTop: 24, gap: 20 },
});
