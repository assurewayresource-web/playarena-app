import { Children, isValidElement, type ReactNode } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/tokens';
import { containsTamil, fontFamily, textVariants, type FontWeight, type TextVariant } from '@/theme/typography';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  weight?: FontWeight;
  color?: string;
  align?: TextStyle['textAlign'];
};

/**
 * Tamil words are much longer and taller than their English equivalents (§10: check fit).
 * Headings shrink more than body text so titles stay at ~2–3 lines on a 390pt-wide screen.
 */
function tamilSize(latinSize: number): number {
  if (latinSize >= 26) return Math.round(latinSize * 0.74);
  if (latinSize >= 20) return Math.round(latinSize * 0.82);
  return Math.round(latinSize * 0.92);
}

function hasTamil(node: ReactNode): boolean {
  let found = false;
  Children.forEach(node, (child) => {
    if (found) return;
    if (typeof child === 'string') found = containsTamil(child);
    else if (isValidElement<{ children?: ReactNode }>(child)) found = hasTamil(child.props.children);
  });
  return found;
}

/**
 * The only text primitive. Picks Plus Jakarta Sans or Noto Sans Tamil (§10) per weight,
 * so Tamil strings render correctly even inside the English UI (e.g. "தமிழ்" on the language sheet).
 */
export function AppText({ variant = 'body', weight, color = colors.ink, align, style, children, ...rest }: AppTextProps) {
  const { i18n } = useTranslation();
  const v = textVariants[variant];
  const tamil = i18n.language === 'ta' || hasTamil(children);
  const base: TextStyle = {
    fontFamily: fontFamily(weight ?? v.weight, tamil ? 'tamil' : 'latin'),
    fontSize: tamil ? tamilSize(v.fontSize) : v.fontSize,
    lineHeight: tamil ? Math.round(tamilSize(v.fontSize) * 1.5) : v.lineHeight,
    letterSpacing: tamil ? 0 : v.letterSpacing,
    color,
    textAlign: align,
  };
  return (
    <Text style={[base, style]} maxFontSizeMultiplier={1.4} {...rest}>
      {children}
    </Text>
  );
}
