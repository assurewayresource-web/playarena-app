import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius, sizes } from '@/theme/tokens';
import { fontFamily } from '@/theme/typography';

type Props = Omit<TextInputProps, 'style'> & {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  clearLabel: string;
};

/** Search box with a leading icon and a clear button (screens 9, 10). */
export function SearchField({ value, onChangeText, placeholder, clearLabel, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, focused && styles.focused]}>
      <Feather name="search" size={20} color={colors.muted2} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted2}
        accessibilityLabel={placeholder}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        returnKeyType="search"
        autoCorrect={false}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={styles.input}
        {...rest}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} accessibilityRole="button" accessibilityLabel={clearLabel} hitSlop={10}>
          <Feather name="x" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: sizes.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: colors.line2,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
  },
  focused: { borderColor: colors.primary },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontFamily: fontFamily('medium', 'latin'),
    fontSize: 16,
    color: colors.ink,
  },
});
