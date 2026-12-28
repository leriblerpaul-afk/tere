/**
 * Deux thèmes : Lagon (clair) et Nuit du Pacifique (sombre).
 * Chaque paire texte / fond est vérifiée par un test de contraste (WCAG AA).
 */
export type ThemeId = 'lagon' | 'nuit';
/** « auto » suit le réglage du téléphone. */
export type ThemeChoice = ThemeId | 'auto';

export interface ThemeColors {
  background: string;
  /** Panneaux posés sur le fond (barre d'onglets, feuilles) */
  surface: string;
  /** Champs et puces non sélectionnées */
  surfaceAlt: string;
  /** Fil de couture : séparations en pointillés */
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  /** Fruit mûr : à surveiller, bientôt */
  sun: string;
  onSun: string;
  leaf: string;
  onLeaf: string;
  danger: string;
  onDanger: string;
  shadow: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  dark: boolean;
  colors: ThemeColors;
}

export const THEMES: Record<ThemeId, Theme> = {
  lagon: {
    id: 'lagon',
    name: 'Lagon',
    dark: false,
    colors: {
      background: '#FBF6EC',
      surface: '#FFFDF7',
      surfaceAlt: '#EFE7D6',
      border: '#B9AD93',
      text: '#0E2F33',
      textMuted: '#48605F',
      primary: '#006D77',
      onPrimary: '#FFFDF7',
      accent: '#C92A36',
      onAccent: '#FFFDF7',
      sun: '#F5A623',
      onSun: '#2B1B00',
      leaf: '#2F6B3C',
      onLeaf: '#FFFDF7',
      danger: '#B3202C',
      onDanger: '#FFFDF7',
      shadow: '#0E2F33',
    },
  },
  nuit: {
    id: 'nuit',
    name: 'Nuit du Pacifique',
    dark: true,
    colors: {
      background: '#0A1C33',
      surface: '#112743',
      surfaceAlt: '#1B3554',
      border: '#496A8C',
      text: '#F6EFDF',
      textMuted: '#B3C3D1',
      primary: '#5CC8C2',
      onPrimary: '#06222B',
      accent: '#FF8F84',
      onAccent: '#33060A',
      sun: '#F5B84A',
      onSun: '#2B1B00',
      leaf: '#9CCB8C',
      onLeaf: '#0B2411',
      danger: '#FF9A91',
      onDanger: '#33060A',
      shadow: '#000000',
    },
  },
};

export const DEFAULT_CHOICE: ThemeChoice = 'auto';
export const isThemeChoice = (v: unknown): v is ThemeChoice => v === 'auto' || v === 'lagon' || v === 'nuit';

/** Tissu coupé aux ciseaux : des coins à peine adoucis, sauf les boutons ronds. */
export const radius = { sm: 6, md: 10, lg: 14, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 18, xl: 24, xxl: 36 } as const;
