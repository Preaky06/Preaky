import type { EscalationIntervalSec, GameMode, GameVariant, PlacerDurationSec, PlacerGoal } from '../types/game';

/** Règles chiffrées du jeu, centralisées pour l'hôte, l'UI et les tests. */
export const GAME_RULES = {
  maxWordsPerPlayer: 5,
  escalationIntervals: [20, 25, 35] as const satisfies readonly EscalationIntervalSec[],
  defaultEscalationIntervalSec: 25 as EscalationIntervalSec,
  /** Durée de la mort subite après l'apparition du dernier mot. Fin sur égalité ensuite. */
  suddenDeathSec: 45,
  /** Erreurs autorisées sur "J'ai deviné son mot !" par joueur et par manche. */
  guessErrorsPerRound: 3,
  pointsSurvival: 2,
  pointsDraw: 1,
  pointsPerWordFound: 1,
  minPlayersByMode: { duel_1v1: 2, group_rotation: 3 } as const satisfies Record<GameMode, number>,
  maxPlayersByMode: { duel_1v1: 2, group_rotation: 6 } as const satisfies Record<GameMode, number>,
  maxPlayersInRoom: 6,
  accusationTimeoutMs: 20_000,
  /** Sous 2 joueurs connectés pendant ce délai, la manche est abandonnée. */
  abandonGraceMs: 30_000,
  /** Un invité déconnecté dans le salon est retiré après ce délai. */
  lobbyPruneMs: 30_000,
  newWordHighlightMs: 5_000,
  tickWarningSeconds: 3,
  // Mode « Mot à placer »
  defaultVariant: 'mot_a_placer' as GameVariant,
  placerGoals: [
    { kind: 'quota', times: 2 },
    { kind: 'quota', times: 3 },
    { kind: 'quota', times: 5 },
    { kind: 'max' },
  ] as const satisfies readonly PlacerGoal[],
  defaultPlacerGoal: { kind: 'quota', times: 3 } as PlacerGoal,
  placerDurations: [120, 180, 300] as const satisfies readonly PlacerDurationSec[],
  defaultPlacerDurationSec: 180 as PlacerDurationSec,
  /** Objectif « N fois » atteint sans se faire griller. */
  pointsPlacerMission: 3,
  /** Objectif « le plus possible » : par placement, si on ne s'est pas fait griller. */
  pointsPlacerPerPlacement: 1,
  /** Joueur grillé : bonus pour celui qui a deviné son mot. */
  pointsPlacerCatch: 2,
  placerMaxCount: 99,
} as const;

export const VARIANT_LABELS: Record<GameVariant, { title: string; subtitle: string }> = {
  mot_a_placer: {
    title: 'Mot à placer',
    subtitle: 'Glisse ton mot secret dans la conversation sans te faire griller.',
  },
  interdits: {
    title: 'Interdits',
    subtitle: 'Évite tes mots interdits, de plus en plus nombreux.',
  },
};

export const MODE_LABELS: Record<GameMode, { title: string; subtitle: string }> = {
  duel_1v1: { title: 'Duel 1v1', subtitle: 'Exactement 2 joueurs, face à face.' },
  group_rotation: {
    title: 'Groupe (rotation)',
    subtitle: '3 à 6 joueurs, tout le monde joue, le lanceur de conversation tourne.',
  },
};

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 16;
