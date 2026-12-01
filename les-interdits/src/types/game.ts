/**
 * Modèle de domaine du jeu « Mine de rien » : un orateur fait deviner un mot secret, sans le dire.
 * Ces types sont partagés par les données, la logique de jeu, le moteur temps réel et l'UI.
 */

export type TopicPackId =
  | 'essentiels'
  | 'pack_nature'
  | 'pack_entre_potes'
  | 'pack_culture_pop'
  | 'pack_monde'
  | 'pack_piege_absolu';

/** Collection de thèmes, débloquée en cumulant des points en jouant. */
export interface TopicPack {
  id: TopicPackId;
  name: string;
  /** Nom court pour les légendes de polaroïd. */
  shortName: string;
  tagline: string;
  /** Points cumulés nécessaires pour débloquer la collection (0 = ouverte d'emblée). */
  unlockAt: number;
}

/** Progression locale : points cumulés en jouant, qui débloquent les collections. */
export interface PlayerProgress {
  schemaVersion: 1;
  points: number;
}

/** Origine d'un thème : une collection du catalogue ou le générateur de thèmes personnalisés. */
export type TopicOrigin = TopicPackId | 'custom';

export type GameMode = 'duel_1v1' | 'group_rotation';

/** Durée du chrono d'une manche (un mot à faire deviner). */
export type RoundDurationSec = 30 | 60 | 90;

export type TopicDifficulty = 'facile' | 'moyen' | 'difficile' | 'extreme';

export interface Topic {
  id: string;
  packId: TopicOrigin;
  title: string;
  description: string;
  difficulty: TopicDifficulty;
  /**
   * Mots du thème (>= 8, 12 pour le catalogue) : chaque manche en tire un, à faire deviner.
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
  durationSec: RoundDurationSec;
  topicChoice: TopicChoice;
}

export interface PublicRoomSettings {
  mode: GameMode;
  durationSec: RoundDurationSec;
  topicChoice: PublicTopicChoice;
}

/** Ce que seul l'orateur reçoit : le mot à faire deviner. */
export interface PrivateHand {
  roundId: string;
  playerId: string;
  word: string;
}

/** Proposition tapée par un joueur, visible de tous pendant la manche. */
export interface GuessEntry {
  playerId: string;
  word: string;
  at: number;
  correct: boolean;
}

export type RoomPhase = 'lobby' | 'playing' | 'round_over';

export interface RoundState {
  roundId: string;
  roundNumber: number;
  /** Thème de la manche, indice public ; le mot reste secret. */
  topic: PublicTopic;
  participantIds: string[];
  /** Orateur : il voit le mot et le fait deviner (tourne à chaque manche). */
  giverId: string;
  startedAt: number;
  /** Fin du chrono (horloge de l'hôte). */
  endsAt: number;
  guesses: GuessEntry[];
}

/** Fin de manche : mot trouvé, orateur qui passe, chrono écoulé, arrêt par l'hôte, joueurs partis. */
export type RoundEndReason = 'found' | 'passed' | 'time_up' | 'host_ended' | 'abandoned';

export interface PlayerStanding {
  playerId: string;
  nickname: string;
  points: number;
  /** Mots trouvés en devinant. */
  wordsFound: number;
  /** Mots fait deviner avec succès en tant qu'orateur. */
  wordsGiven: number;
}

export interface RoundResult {
  roundId: string;
  roundNumber: number;
  topic: PublicTopic;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  endReason: RoundEndReason;
  giverId: string;
  word: string;
  /** Joueur qui a trouvé le mot (null si non trouvé). */
  foundBy: string | null;
  /** Temps mis pour trouver, en ms (null si non trouvé). */
  foundAfterMs: number | null;
  participantIds: string[];
  points: Record<string, number>;
  guesses: GuessEntry[];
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

export interface PlayerProfile {
  playerId: string;
  nickname: string;
  createdAt: number;
}

/**
 * Statistiques locales. Les noms de champs datent de la première version du jeu et sont conservés
 * pour relire les données déjà enregistrées : roundsSurvived = manches gagnées (points marqués),
 * roundsLost = mots non trouvés quand on était l'orateur, wordsFound = mots trouvés en devinant.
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
