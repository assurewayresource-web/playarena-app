import { forwardRef, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius, sizes } from '@/theme/tokens';
import { fontFamily } from '@/theme/typography';
import { AppText } from './AppText';

export const OTP_LENGTH = 6;

type Props = {
  value: string;
  onChange: (code: string) => void;
  error?: boolean;
  disabled?: boolean;
  accessibilityLabel: string;
  autoFocus?: boolean;
};

function Caret() {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withSequence(withTiming(0, { duration: 500 }), withTiming(1, { duration: 500 })), -1);
    return () => cancelAnimation(opacity);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.caret, style]} />;
}

/**
 * 6 boxes (§5.1 — the brief's 6-digit OTP; screen 5 shows 6 boxes too).
 * One hidden TextInput owns the value, so SMS autofill (Android sms-otp / iOS oneTimeCode),
 * paste and backspace all work natively; the boxes are a visual layer.
 */
export const OtpInput = forwardRef<TextInputInstance, Props>(function OtpInput(
  { value, onChange, error, disabled, accessibilityLabel, autoFocus = true },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, OTP_LENGTH - 1);

  return (
    <Pressable
      onPress={() => (ref && typeof ref === 'object' ? ref.current?.focus() : undefined)}
      accessible={false}
      style={styles.row}
    >
      {Array.from({ length: OTP_LENGTH }, (_, i) => {
        const digit = value[i];
        const active = focused && !disabled && i === activeIndex && value.length < OTP_LENGTH;
        const borderColor = error ? colors.error : active ? colors.primary : digit ? colors.line2 : colors.line;
        return (
          <View
            key={i}
            style={[styles.ring, { borderColor: active ? colors.primary50 : error ? colors.errorBg : 'transparent' }]}
          >
            <View style={[styles.box, { borderColor }]}>
              {digit ? (
                <AppText style={styles.digit} weight="bold" accessibilityElementsHidden>
                  {digit}
                </AppText>
              ) : active ? (
                <Caret />
              ) : null}
            </View>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        // Stay editable while `disabled`: toggling `editable` blurs the input on Android and drops the keyboard.
        onChangeText={(t) => {
          if (!disabled) onChange(t.replace(/\D/g, '').slice(0, OTP_LENGTH));
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        maxLength={OTP_LENGTH}
        caretHidden
        contextMenuHidden={false}
        accessibilityLabel={accessibilityLabel}
        style={styles.hiddenInput}
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  // Ring drawn as a border (see PhoneField) so the rounded corners survive on Android.
  ring: { flex: 1, borderRadius: radius.md + 3, borderWidth: 3, margin: -3 },
  box: {
    height: sizes.otpBox,
    borderRadius: radius.md,
    borderWidth: 1.5,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: { fontSize: 26, lineHeight: 32, color: colors.ink },
  caret: { width: 2, height: 26, borderRadius: 1, backgroundColor: colors.primary },
  hiddenInput: {
    ...StyleSheet.absoluteFill,
    opacity: 0.011, // >0 so Android still delivers focus/autofill
    color: 'transparent',
    fontFamily: fontFamily('regular', 'latin'),
  },
});
