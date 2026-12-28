import { Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';

type Variant = 'title' | 'heading' | 'subheading' | 'body' | 'caption' | 'label';
type Tone = 'default' | 'muted' | 'primary' | 'accent' | 'danger' | 'leaf' | 'onPrimary' | 'onAccent' | 'onDanger';

/** Une famille par graisse : sur Android, `fontWeight` ne choisit pas le bon fichier. */
export const FONTS = {
  title: 'TereTitre-ExtraBold',
  heading: 'TereTitre-SemiBold',
  regular: 'TereTexte-Regular',
  medium: 'TereTexte-Medium',
  bold: 'TereTexte-Bold',
  extra: 'TereTexte-ExtraBold',
} as const;

const VARIANTS: Record<Variant, TextStyle> = {
  title: { fontFamily: FONTS.title, fontSize: 34, lineHeight: 38, letterSpacing: -0.6 },
  heading: { fontFamily: FONTS.heading, fontSize: 23, lineHeight: 28, letterSpacing: -0.3 },
  subheading: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 24 },
  body: { fontFamily: FONTS.regular, fontSize: 18, lineHeight: 24 },
  caption: { fontFamily: FONTS.regular, fontSize: 16, lineHeight: 21 },
  label: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 22 },
};

export interface TereTextProps extends TextProps {
  variant?: Variant;
  tone?: Tone;
  center?: boolean;
  /** Montants : chiffres de même largeur, alignés d'une ligne à l'autre. */
  tabular?: boolean;
}

/** Texte thémé. Les tailles suivent le réglage de police du téléphone (plafonné à x1,6). */
export function Text({ variant = 'body', tone = 'default', center, tabular, style, ...rest }: TereTextProps) {
  const c = useColors();
  const color = {
    default: c.text,
    muted: c.textMuted,
    primary: c.primary,
    accent: c.accent,
    danger: c.danger,
    leaf: c.leaf,
    onPrimary: c.onPrimary,
    onAccent: c.onAccent,
    onDanger: c.onDanger,
  }[tone];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[VARIANTS[variant], { color }, center && { textAlign: 'center' }, tabular && { fontVariant: ['tabular-nums'] }, style]}
    />
  );
}
