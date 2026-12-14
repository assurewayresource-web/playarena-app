import Feather from '@expo/vector-icons/Feather';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Keyboard, Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AppText } from '@/components/AppText';
import { TextField } from '@/components/TextField';
import { DobSheet } from '@/features/profile/DobSheet';
import type { Gender } from '@/features/profile/types';
import { formatDobDigits, initials, isoToDobDigits, parseDob } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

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

export type ProfileValues = { fullName: string; email: string | null; dob: string; gender: Gender | null };

/** Name, email, date of birth and gender: Create profile step 1 and Account → Personal information. */
export function useProfileForm(initial: { fullName: string; email: string; dob?: string; gender: Gender | null }) {
  const [gender, setGender] = useState<Gender | null>(initial.gender);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { fullName: initial.fullName, email: initial.email, dobDigits: isoToDobDigits(initial.dob) },
  });

  /** Runs `done` only when every field is valid. */
  const submit = (done: (values: ProfileValues) => void) =>
    form.handleSubmit(({ fullName, email, dobDigits }) => {
      const dob = parseDob(dobDigits);
      if (!('iso' in dob)) return; // unreachable: schema already validated
      done({ fullName: fullName.trim(), email: email || null, dob: dob.iso, gender });
    });

  return { ...form, gender, setGender, submit };
}

export function ProfileFields({ form }: { form: ReturnType<typeof useProfileForm> }) {
  const { t } = useTranslation();
  const { control, gender, setGender } = form;
  const emailRef = useRef<TextInputInstance>(null);
  const dobRef = useRef<TextInputInstance>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const fullName = useWatch({ control, name: 'fullName' });
  const err = (key?: string) => (key ? t(key as ErrorKey) : undefined);
  const userInitials = initials(fullName);

  return (
    <View>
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
          render={({ field, fieldState }) => {
            const typed = parseDob(field.value);
            return (
              <>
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
                  right={
                    <Pressable
                      onPress={() => {
                        Keyboard.dismiss();
                        setCalendarOpen(true);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={t('profile.openCalendar')}
                      hitSlop={12}
                    >
                      <Feather name="calendar" size={22} color={colors.primary} />
                    </Pressable>
                  }
                />
                {calendarOpen ? (
                  <DobSheet
                    value={'iso' in typed ? typed.iso : null}
                    onSelect={(iso) => {
                      field.onChange(isoToDobDigits(iso));
                      field.onBlur();
                      setCalendarOpen(false);
                    }}
                    onClose={() => setCalendarOpen(false)}
                  />
                ) : null}
              </>
            );
          }}
        />
      </View>

      <AppText variant="label" color={colors.ink2} accessibilityRole="header" style={styles.genderTitle}>
        {t('profile.gender')}
      </AppText>
      <View style={styles.genderRow} accessibilityRole="radiogroup">
        {(['male', 'female'] as const).map((g) => {
          const selected = gender === g;
          return (
            <Pressable
              key={g}
              onPress={() => setGender(selected ? null : g)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              style={[styles.genderCard, selected && styles.cardSelected]}
            >
              <Feather name="user" size={26} color={selected ? colors.primary : colors.ink} />
              <AppText variant="bodyLg" weight="semibold" color={selected ? colors.primary : colors.ink}>
                {t(`profile.${g}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        onPress={() => setGender(gender === 'undisclosed' ? null : 'undisclosed')}
        accessibilityRole="radio"
        accessibilityState={{ checked: gender === 'undisclosed' }}
        style={styles.undisclosed}
        hitSlop={6}
      >
        <View style={[styles.radio, gender === 'undisclosed' && styles.radioSelected]}>
          {gender === 'undisclosed' ? <View style={styles.radioDot} /> : null}
        </View>
        <AppText variant="bodyLg" weight="medium">
          {t('profile.undisclosed')}
        </AppText>
      </Pressable>
    </View>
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
  genderTitle: { marginTop: 24 },
  genderRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  genderCard: {
    flex: 1,
    minHeight: 84,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  cardSelected: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  undisclosed: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, alignSelf: 'flex-start' },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderWidth: 0, backgroundColor: colors.primary },
  radioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.white },
});
