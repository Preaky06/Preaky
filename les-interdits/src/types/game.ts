/**
 * Modèle de domaine du jeu « Mine de rien ».
 * Ces types sont partagés par les données, la logique de jeu, le moteur temps réel et l'UI.
 */

export type TopicPackId = 'essentiels' | 'pack_entre_potes' | 'pack_culture_pop' | 'pack_piege_absolu';

/** Origine d'un sujet : un pack du catalogue ou le générateur personnalisé (Pass Hôte VIP). */
export type TopicOrigin = TopicPackId | 'custom';

export type GameMode = 'duel_1v1' | 'group_rotation';

/**
 * Objectif de la manche : placer son mot un nombre de fois fixé par l'hôte (3 minimum), ou le plus
 * de fois possible (3 minimum pour marquer).
 */
export type PlacerGoal = { kind: 'quota'; times: number } | { kind: 'max' };

export type RoundDurationSec = 120 | 180 | 300;

export type TopicDifficulty = 'facile' | 'moyen' | 'difficile' | 'extreme';

export interface Topic {
  id: string;
  packId: TopicOrigin;
  title: string;
  description: string;
  difficulty: TopicDifficulty;
  /**
   * Vocabulaire du sujet (>= 8 mots, 12 pour le catalogue) : chaque joueur y reçoit son mot à placer.
   * Jamais diffusé aux invités.
   */
  wordPool: readonly string[];
}

/** Sujet tel qu'il circule sur le réseau : sans vivier de mots. */
export type PublicTopic = Omit<Topic, 'wordPool'>;

export interface Player {
  id: string;
  nickname: string;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  joinedAt: number;
}

export type TopicChoice =
  | { kind: 'random' }
  | { kind: 'fixed'; topicId: string }
  | { kind: 'custom'; topic: Topic };

/** Choix de sujet visible par les invités (le sujet personnalisé n'expose pas ses mots). */
export type PublicTopicChoice =
  | { kind: 'random' }
  | { kind: 'fixed' | 'custom'; title: string; difficulty: TopicDifficulty };

export interface RoomSettings {
  mode: GameMode;
  goal: PlacerGoal;
  durationSec: RoundDurationSec;
  topicChoice: TopicChoice;
}

export interface PublicRoomSettings {
  mode: GameMode;
  goal: PlacerGoal;
  durationSec: RoundDurationSec;
  topicChoice: PublicTopicChoice;
}

/** Mission privée d'un joueur : compteur secret de placements et statut « grillé ». */
export interface PlacerMission {
  count: number;
  /** Joueur qui a deviné le mot, ou null. */
  caughtBy: string | null;
}

/** Ce que seul le joueur concerné reçoit : son mot à placer et sa mission. */
export interface PrivateHand extends PlacerMission {
  roundId: string;
  playerId: string;
  word: string;
}

export type RoomPhase = 'lobby' | 'playing' | 'round_over';

export interface RoundState {
  roundId: string;
  roundNumber: number;
  topic: PublicTopic;
  participantIds: string[];
  /** Joueur qui lance la conversation (tourne à chaque manche). */
  starterId: string;
  startedAt: number;
  /** Fin du chrono (horloge de l'hôte). */
  endsAt: number;
  goal: PlacerGoal;
  guessErrorsLeft: Record<string, number>;
  /** Joueurs déjà grillés : joueur → qui l'a grillé. Les mots et compteurs restent privés. */
  caughtBy: Record<string, string>;
}

export type RoundEndReason = 'time_up' | 'all_caught' | 'host_ended' | 'abandoned';

export interface PointsBreakdown {
  /** Points de mission (objectif atteint sans se faire griller). */
  mission: number;
  /** Points de détective (joueurs grillés). */
  detective: number;
  total: number;
}

/** Bilan public d'un joueur en fin de manche : son mot est révélé à tous. */
export interface RevealedHand extends PlacerMission {
  playerId: string;
  nickname: string;
  word: string;
  success: boolean;
}

export interface PlayerStanding {
  playerId: string;
  nickname: string;
  points: number;
  missionsWon: number;
  timesCaught: number;
  catches: number;
}

export interface RoundResult {
  roundId: string;
  roundNumber: number;
  topic: PublicTopic;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  endReason: RoundEndReason;
  goal: PlacerGoal;
  participantIds: string[];
  hands: RevealedHand[];
  points: Record<string, PointsBreakdown>;
  standings: PlayerStanding[];
}

export interface PublicRoomState {
  code: string;
  hostId: string;
  /** Incrémenté à chaque diffusion : les invités ignorent les états plus anciens. */
  version: number;
  /** Date.now() de l'hôte au moment de l'envoi, pour estimer le décalage d'horloge. */
  hostNow: number;
  phase: RoomPhase;
  settings: PublicRoomSettings;
  players: Player[];
  round: RoundState | null;
  lastResult: RoundResult | null;
  standings: PlayerStanding[];
}

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

export interface RoomNotice {
  id: string;
  tone: NoticeTone;
  message: string;
  createdAt: number;
}

export type GuessOutcome = 'correct' | 'wrong' | 'already_caught';

export interface GuessFeedback {
  roundId: string;
  targetId: string;
  word: string;
  outcome: GuessOutcome;
  errorsLeft: number;
}

export interface PlayerProfile {
  playerId: string;
  nickname: string;
  createdAt: number;
}

/**
 * Statistiques locales. Les noms de champs datent de la première version du jeu et sont conservés
 * pour relire les données déjà enregistrées : roundsSurvived = missions réussies, roundsLost = fois
 * grillé, wordsFound = joueurs grillés.
 */
export interface PlayerStats {
  roundsPlayed: number;
  roundsSurvived: number;
  roundsLost: number;
  draws: number;
  wordsFound: number;
  totalPoints: number;
  currentStreak: number;
  bestStreak: number;
}

export type ActionResult = { ok: true } | { ok: false; error: string };
