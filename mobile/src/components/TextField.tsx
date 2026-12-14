import { forwardRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { colors, radius, sizes } from '@/theme/tokens';
import { fontFamily } from '@/theme/typography';
import { AppText } from './AppText';

type Props = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  right?: ReactNode;
};

/** Labelled input with the focus ring from the mocks (screens 4, 6). */
export const TextField = forwardRef<TextInputInstance, Props>(function TextField(
  { label, hint, error, right, onFocus, onBlur, style, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.error : focused ? colors.primary : colors.line2;
  const ringColor = error ? colors.errorBg : focused ? colors.primary50 : 'transparent';

  return (
    <View>
      <AppText variant="label" color={colors.ink2} style={styles.label}>
        {label}
      </AppText>
      <View style={[styles.ring, { borderColor: ringColor }]}>
        <View style={[styles.field, { borderColor }]}>
          <TextInput
            ref={ref}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            placeholderTextColor={colors.muted2}
            accessibilityLabel={label}
            style={[styles.input, style]}
            {...rest}
          />
          {right}
        </View>
      </View>
      {error ? (
        <AppText variant="body" color={colors.error} style={styles.below} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="body" color={colors.muted} style={styles.below}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  // Focus ring drawn as a border: a toggled backgroundColor loses its corner radius on Android.
  ring: { borderRadius: radius.lg + 4, borderWidth: 4, margin: -4 },
  field: {
    height: sizes.input,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: fontFamily('medium', 'latin'),
    fontSize: 17,
    color: colors.ink,
    paddingVertical: 0,
  },
  below: { marginTop: 8 },
});
