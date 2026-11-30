import { DarkTheme, type Theme } from '@react-navigation/native';
import type { TopicDifficulty } from '../types/game';

export const colors = {
  background: '#0B0B12',
  surface: '#151521',
  surfaceRaised: '#1E1E2E',
  border: '#2E2E44',
  text: '#F4F4FA',
  textMuted: '#A9A9C2',
  textFaint: '#76768F',
  primary: '#FF3B5C',
  primaryPressed: '#D92648',
  primarySoft: 'rgba(255, 59, 92, 0.16)',
  vip: '#FFC53D',
  vipPressed: '#E0A815',
  vipSoft: 'rgba(255, 197, 61, 0.16)',
  success: '#2DD881',
  successSoft: 'rgba(45, 216, 129, 0.16)',
  warning: '#FFA928',
  warningSoft: 'rgba(255, 169, 40, 0.16)',
  danger: '#FF5A4F',
  dangerSoft: 'rgba(255, 90, 79, 0.16)',
  info: '#5AA9FF',
  infoSoft: 'rgba(90, 169, 255, 0.16)',
  overlay: 'rgba(4, 4, 10, 0.82)',
  onPrimary: '#FFFFFF',
  onVip: '#1A1300',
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
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const fontSize = {
  hero: 34,
  title: 24,
  subtitle: 18,
  body: 16,
  small: 14,
  tiny: 12,
} as const;

export const difficultyMeta: Record<TopicDifficulty, { label: string; color: string }> = {
  facile: { label: 'Facile', color: colors.success },
  moyen: { label: 'Moyen', color: colors.info },
  difficile: { label: 'Difficile', color: colors.warning },
  extreme: { label: 'Extrême', color: colors.danger },
};

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.primary,
  },
};
