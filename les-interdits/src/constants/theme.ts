import { DarkTheme, type Theme } from '@react-navigation/native';
import type { TopicDifficulty } from '../types/game';

/**
 * Direction artistique « signalisation interdite » : noir profond et rouge panneau, éléments cernés
 * d'encre avec relief 3D, plaques blanches façon panonceaux routiers, croix rouges en filigrane.
 */
export const colors = {
  // Fond
  bgCenter: '#7A0D13',
  bgMid: '#3A060A',
  bgEdge: '#160204',
  bgDeep: '#080102',
  bgMark: '#E5232B',
  // Encre et papier
  ink: '#0D0D0D',
  cream: '#F6F0E8',
  creamShade: '#B7ADA2',
  paper: '#FBF8F2',
  paperInk: '#161616',
  // Panneaux sombres
  panel: '#150D0F',
  panelRaised: '#251719',
  // Textes sur fond sombre
  text: '#FFF7F2',
  textMuted: '#D8B7B3',
  // Textes sur fond clair
  textDark: '#151515',
  textDarkMuted: '#5E5450',
  // Rouge signalisation (action principale, interdit)
  red: '#E5232B',
  redShade: '#8E1117',
  // Accents
  gold: '#FFC83A',
  goldShade: '#BE8810',
  orange: '#FF8A1F',
  orangeShade: '#B65A0E',
  /** Réservé aux réussites (mot deviné, pack possédé, en ligne). */
  green: '#3DCB7E',
  greenShade: '#22874F',
  // Couleurs d'illustration uniquement
  steel: '#9BA2AA',
  steelShade: '#5F666E',
  sky: '#59C3F2',
  purple: '#8F4FD8',
  navy: '#22223A',
  overlay: 'rgba(8, 1, 2, 0.84)',
  white: '#FFFFFF',
} as const;

/** Polices chargées dans App.tsx via expo-font. Ne pas combiner avec fontWeight (Android). */
export const fonts = {
  display: 'LuckiestGuy_400Regular',
  body: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_800ExtraBold',
  bodyBlack: 'Nunito_900Black',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const fontSize = {
  hero: 40,
  title: 26,
  subtitle: 20,
  body: 16,
  small: 14,
  tiny: 12,
} as const;

/** Épaisseurs du trait « encre » et du relief des éléments en volume. */
export const stroke = {
  border: 3,
  depth: 5,
} as const;

/** Fond des panneaux d'information (noir légèrement translucide sur le dégradé). */
export const panelBackground = 'rgba(18, 9, 11, 0.92)';

export const difficultyMeta: Record<TopicDifficulty, { label: string; color: string }> = {
  facile: { label: 'Facile', color: colors.green },
  moyen: { label: 'Moyen', color: colors.gold },
  difficile: { label: 'Difficile', color: colors.orange },
  extreme: { label: 'Extrême', color: colors.red },
};

/** Couleur d'avatar stable dérivée d'un identifiant. */
const AVATAR_COLORS = [colors.red, colors.gold, colors.orange, colors.cream, '#FF8FB1', colors.steel];

export function avatarColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? colors.red;
}

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.red,
    background: colors.bgDeep,
    card: colors.panel,
    text: colors.text,
    border: colors.ink,
    notification: colors.red,
  },
};
