import { DarkTheme, type Theme } from '@react-navigation/native';
import type { TopicDifficulty } from '../types/game';

/**
 * Direction artistique « Mine de rien » : nuit indigo, jaune surligneur pour l'action principale
 * (le mot secret est « surligné »), rose pour les échecs, vert pour les mots trouvés, éléments cernés
 * d'encre avec relief 3D, bulles de dialogue en filigrane.
 */
export const colors = {
  // Fond
  bgCenter: '#2B2775',
  bgMid: '#1A1752',
  bgEdge: '#0E0C33',
  bgDeep: '#07061C',
  bgMark: '#9A8CFF',
  // Encre et papier
  ink: '#100E22',
  cream: '#F7F4FF',
  creamShade: '#B5AED8',
  paper: '#FFFDF7',
  paperInk: '#1A1838',
  // Panneaux sombres
  panel: '#15123F',
  panelRaised: '#221E5A',
  // Textes sur fond sombre
  text: '#F7F5FF',
  textMuted: '#BDB6EA',
  // Textes sur fond clair
  textDark: '#14122B',
  textDarkMuted: '#5B5677',
  // Action principale : jaune surligneur
  primary: '#FFE14D',
  primaryShade: '#C9A20B',
  // Grillé, défaite, action risquée
  danger: '#FF5FA2',
  dangerShade: '#B13670',
  // Pass Hôte VIP, récompenses
  gold: '#FFAE42',
  goldShade: '#B8731A',
  // Avertissements
  orange: '#FF7A3D',
  orangeShade: '#B24E1E',
  /** Réservé aux réussites (mot deviné, mission réussie, pack possédé, en ligne). */
  green: '#3EE0A1',
  greenShade: '#1F9C6C',
  /** Informations secondaires (lanceur de conversation, détails). */
  lavender: '#A99BFF',
  // Couleurs d'illustration uniquement
  steel: '#9BA2AA',
  steelShade: '#5F666E',
  sky: '#59C3F2',
  purple: '#8F4FD8',
  navy: '#22223A',
  blush: '#FF9CC2',
  overlay: 'rgba(7, 6, 28, 0.84)',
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

/** Fond des panneaux d'information (indigo nuit légèrement translucide sur le dégradé). */
export const panelBackground = 'rgba(16, 13, 52, 0.92)';

export const difficultyMeta: Record<TopicDifficulty, { label: string; color: string }> = {
  facile: { label: 'Facile', color: colors.green },
  moyen: { label: 'Moyen', color: colors.lavender },
  difficile: { label: 'Difficile', color: colors.orange },
  extreme: { label: 'Extrême', color: colors.danger },
};

/** Couleur d'avatar stable dérivée d'un identifiant. */
const AVATAR_COLORS = [colors.primary, colors.danger, colors.green, colors.lavender, colors.gold, colors.sky];

export function avatarColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? colors.primary;
}

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.bgDeep,
    card: colors.panel,
    text: colors.text,
    border: colors.ink,
    notification: colors.danger,
  },
};
