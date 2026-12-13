import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { NotoSansTamil_400Regular } from '@expo-google-fonts/noto-sans-tamil/400Regular';
import { NotoSansTamil_500Medium } from '@expo-google-fonts/noto-sans-tamil/500Medium';
import { NotoSansTamil_600SemiBold } from '@expo-google-fonts/noto-sans-tamil/600SemiBold';
import { NotoSansTamil_700Bold } from '@expo-google-fonts/noto-sans-tamil/700Bold';
import { NotoSansTamil_800ExtraBold } from '@expo-google-fonts/noto-sans-tamil/800ExtraBold';

/** Passed to useFonts() in the root layout. Keys become the fontFamily names. */
export const fontAssets = {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  NotoSansTamil_400Regular,
  NotoSansTamil_500Medium,
  NotoSansTamil_600SemiBold,
  NotoSansTamil_700Bold,
  NotoSansTamil_800ExtraBold,
};

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';

// Static fonts: on Android the weight must come from the family name, not fontWeight.
const latin: Record<FontWeight, string> = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

const tamil: Record<FontWeight, string> = {
  regular: 'NotoSansTamil_400Regular',
  medium: 'NotoSansTamil_500Medium',
  semibold: 'NotoSansTamil_600SemiBold',
  bold: 'NotoSansTamil_700Bold',
  extrabold: 'NotoSansTamil_800ExtraBold',
};

export function fontFamily(weight: FontWeight, script: 'latin' | 'tamil'): string {
  return (script === 'tamil' ? tamil : latin)[weight];
}

const TAMIL_RANGE = /[஀-௿]/;
export function containsTamil(text: string): boolean {
  return TAMIL_RANGE.test(text);
}

/**
 * Type scale (§11, measured against the screen PDF).
 * Tamil glyphs are taller, so Tamil variants get extra line height and no negative tracking.
 */
export const textVariants = {
  display: { fontSize: 30, lineHeight: 36, letterSpacing: -0.8, weight: 'bold' },
  title: { fontSize: 28, lineHeight: 34, letterSpacing: -0.7, weight: 'bold' },
  sheetTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, weight: 'bold' },
  heading: { fontSize: 17, lineHeight: 24, letterSpacing: 0, weight: 'semibold' },
  bodyLg: { fontSize: 16, lineHeight: 22, letterSpacing: 0, weight: 'regular' },
  body: { fontSize: 14, lineHeight: 20, letterSpacing: 0, weight: 'regular' },
  label: { fontSize: 14, lineHeight: 20, letterSpacing: 0, weight: 'semibold' },
  button: { fontSize: 17, lineHeight: 22, letterSpacing: 0, weight: 'semibold' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0, weight: 'regular' },
  chip: { fontSize: 11, lineHeight: 14, letterSpacing: 0, weight: 'semibold' },
} as const satisfies Record<
  string,
  { fontSize: number; lineHeight: number; letterSpacing: number; weight: FontWeight }
>;

export type TextVariant = keyof typeof textVariants;
