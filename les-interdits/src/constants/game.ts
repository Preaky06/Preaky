import type { GameMode, RoundDurationSec } from '../types/game';

/** Règles chiffrées du jeu, centralisées pour l'hôte, l'UI et les tests. */
export const GAME_RULES = {
  minPlayersByMode: { duel_1v1: 2, group_rotation: 3 } as const satisfies Record<GameMode, number>,
  maxPlayersByMode: { duel_1v1: 2, group_rotation: 6 } as const satisfies Record<GameMode, number>,
  maxPlayersInRoom: 6,
  /** Sous 2 joueurs connectés pendant ce délai, la manche est abandonnée. */
  abandonGraceMs: 30_000,
  /** Un invité déconnecté dans le salon est retiré après ce délai. */
  lobbyPruneMs: 30_000,
  tickWarningSeconds: 3,
  roundDurations: [30, 60, 90] as const satisfies readonly RoundDurationSec[],
  defaultRoundDurationSec: 60 as RoundDurationSec,
  /**
   * Points selon le tiers du chrono où le mot est trouvé (1er, 2e, 3e), attribués à celui qui trouve
   * et à l'orateur.
   */
  pointsByThird: [3, 2, 1] as const,
  /** Délai minimal entre deux propositions tapées par un même joueur. */
  guessCooldownMs: 800,
  /** Propositions conservées dans le fil de la manche. */
  maxGuessFeed: 40,
  maxGuessLength: 40,
} as const;

export const MODE_LABELS: Record<GameMode, { title: string; subtitle: string }> = {
  duel_1v1: { title: 'Duel 1v1', subtitle: 'Exactement 2 joueurs : chacun fait deviner à son tour.' },
  group_rotation: {
    title: 'Groupe (rotation)',
    subtitle: '3 à 6 joueurs : un orateur, tous les autres devinent ; le rôle tourne à chaque manche.',
  },
};

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 16;
