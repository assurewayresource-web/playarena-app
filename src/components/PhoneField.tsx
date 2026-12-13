import { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { formatMobile, normalizeMobileInput } from '@/lib/format';
import { colors, radius, sizes } from '@/theme/tokens';
import { fontFamily } from '@/theme/typography';
import { AppText } from './AppText';

type Props = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  label: string;
  /** Raw digits, max 10. */
  value: string;
  onChangeDigits: (digits: string) => void;
  error?: string;
};

/** "+91 | 98765 43210" field from screen 4, with the focus ring from the mock. */
export const PhoneField = forwardRef<TextInputInstance, Props>(function PhoneField(
  { label, value, onChangeDigits, error, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.error : focused ? colors.primary : colors.line;
  const ringColor = error ? colors.errorBg : focused ? colors.primary50 : 'transparent';

  return (
    <View>
      <AppText variant="label" color={colors.ink2} style={styles.label} nativeID="mobile-label">
        {label}
      </AppText>
      <View style={[styles.ring, { borderColor: ringColor }]}>
        <View style={[styles.field, { borderColor }]}>
          <AppText variant="bodyLg" weight="bold" style={styles.prefix} accessibilityElementsHidden>
            +91
          </AppText>
          <View style={styles.divider} />
          <TextInput
            ref={ref}
            value={formatMobile(value)}
            onChangeText={(text) => onChangeDigits(normalizeMobileInput(text))}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel-national"
            maxLength={11} // 10 digits + 1 formatting space
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            placeholderTextColor={colors.muted2}
            accessibilityLabel={`${label}, +91`}
            accessibilityLabelledBy="mobile-label"
            style={styles.input}
            {...rest}
          />
        </View>
      </View>
      {error ? (
        <AppText variant="body" color={colors.error} style={styles.error} accessibilityLiveRegion="polite">
          {error}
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
  },
  prefix: { fontSize: 17 },
  divider: { width: 1, height: 24, backgroundColor: colors.line, marginHorizontal: 14 },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: fontFamily('medium', 'latin'),
    fontSize: 17,
    letterSpacing: 0.3,
    color: colors.ink,
    paddingVertical: 0,
  },
  error: { marginTop: 8 },
});
