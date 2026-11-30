/**
 * Modèle de domaine du jeu "Les Interdits".
 * Ces types sont partagés par les données, la logique de jeu, le moteur temps réel et l'UI.
 */

export type TopicPackId = 'essentiels' | 'pack_entre_potes' | 'pack_culture_pop' | 'pack_piege_absolu';

/** Origine d'un sujet : un pack du catalogue ou le générateur personnalisé (Pass Hôte VIP). */
export type TopicOrigin = TopicPackId | 'custom';

export type GameMode = 'duel_1v1' | 'group_rotation';

export type EscalationIntervalSec = 20 | 25 | 35;

export type TopicDifficulty = 'facile' | 'moyen' | 'difficile' | 'extreme';

export interface Topic {
  id: string;
  packId: TopicOrigin;
  title: string;
  description: string;
  difficulty: TopicDifficulty;
  /** Vivier de mots interdits (>= 8, 12 pour les sujets du catalogue). Jamais diffusé aux invités. */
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
  escalationIntervalSec: EscalationIntervalSec;
  topicChoice: TopicChoice;
}

export interface PublicRoomSettings {
  mode: GameMode;
  escalationIntervalSec: EscalationIntervalSec;
  topicChoice: PublicTopicChoice;
}

export interface ForbiddenWord {
  word: string;
  /** Position dans l'escalade : 0 = mot initial, 1..4 = mots ajoutés à chaque intervalle. */
  index: number;
  /** Horodatage (horloge de l'hôte) d'apparition du mot. */
  revealedAt: number;
  /** Identifiants des joueurs ayant percé ce mot à jour. */
  foundBy: string[];
}

/** Liste privée d'un joueur : seuls les mots déjà révélés sont transmis. */
export interface PrivateHand {
  roundId: string;
  playerId: string;
  words: ForbiddenWord[];
}

export interface PendingAccusation {
  id: string;
  accuserId: string;
  targetId: string;
  createdAt: number;
  expiresAt: number;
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
  intervalSec: EscalationIntervalSec;
  maxWords: number;
  revealedCount: number;
  /** Prochaine escalade (horloge de l'hôte), null quand le maximum de mots est atteint. */
  nextWordAt: number | null;
  /** Fin de la mort subite : la manche se termine sur une égalité à cet instant. */
  endsAt: number;
  guessErrorsLeft: Record<string, number>;
  /** Nombre de mots de chaque joueur percés par les autres. */
  foundCounts: Record<string, number>;
  pendingAccusation: PendingAccusation | null;
}

export type RoundEndReason =
  | 'self_report'
  | 'accusation_confirmed'
  | 'sudden_death'
  | 'host_ended'
  | 'abandoned';

export interface PointsBreakdown {
  survival: number;
  observation: number;
  total: number;
}

export interface RevealedHand {
  playerId: string;
  nickname: string;
  words: { word: string; foundBy: string[] }[];
}

export interface PlayerStanding {
  playerId: string;
  nickname: string;
  points: number;
  roundsSurvived: number;
  roundsLost: number;
  wordsFound: number;
}

export interface RoundResult {
  roundId: string;
  roundNumber: number;
  topic: PublicTopic;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  endReason: RoundEndReason;
  loserId: string | null;
  triggerWord: string | null;
  reportedById: string | null;
  revealedCount: number;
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

export type GuessOutcome = 'correct' | 'wrong' | 'already_found';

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
