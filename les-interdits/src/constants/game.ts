import type { GameMode, PlacerGoal, RoundDurationSec } from '../types/game';

/** Règles chiffrées du jeu, centralisées pour l'hôte, l'UI et les tests. */
export const GAME_RULES = {
  /** Erreurs autorisées sur « Je l'ai grillé ! » par joueur et par manche. */
  guessErrorsPerRound: 3,
  minPlayersByMode: { duel_1v1: 2, group_rotation: 3 } as const satisfies Record<GameMode, number>,
  maxPlayersByMode: { duel_1v1: 2, group_rotation: 6 } as const satisfies Record<GameMode, number>,
  maxPlayersInRoom: 6,
  /** Sous 2 joueurs connectés pendant ce délai, la manche est abandonnée. */
  abandonGraceMs: 30_000,
  /** Un invité déconnecté dans le salon est retiré après ce délai. */
  lobbyPruneMs: 30_000,
  tickWarningSeconds: 3,
  /** Nombre minimum de placements exigés, quel que soit l'objectif. */
  minPlacements: 3,
  /** Objectif « N fois » réglable par l'hôte entre minPlacements et maxQuota. */
  maxQuota: 10,
  defaultGoal: { kind: 'quota', times: 3 } as PlacerGoal,
  roundDurations: [120, 180, 300] as const satisfies readonly RoundDurationSec[],
  defaultRoundDurationSec: 180 as RoundDurationSec,
  /** Mission réussie : 1 point par placement compté (objectif N fois = N points). */
  pointsPerPlacement: 1,
  /** Joueur grillé : bonus pour celui qui a deviné son mot. */
  pointsCatch: 2,
  placerMaxCount: 99,
} as const;

export const MODE_LABELS: Record<GameMode, { title: string; subtitle: string }> = {
  duel_1v1: { title: 'Duel 1v1', subtitle: 'Exactement 2 joueurs, face à face.' },
  group_rotation: {
    title: 'Groupe (rotation)',
    subtitle: '3 à 6 joueurs, tout le monde joue, le lanceur de conversation tourne.',
  },
};

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 16;
