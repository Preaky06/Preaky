import type { EscalationIntervalSec, GameMode } from '../types/game';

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
