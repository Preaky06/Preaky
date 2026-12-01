import { GAME_RULES, NICKNAME_MAX_LENGTH, NICKNAME_MIN_LENGTH } from '../constants/game';
import type {
  PlacerGoal,
  PlacerMission,
  Player,
  PlayerStanding,
  PointsBreakdown,
  PublicTopic,
  RoundResult,
  Topic,
} from '../types/game';

export type RandomSource = () => number;

/** PRNG déterministe (mulberry32) pour les générations reproductibles. */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash FNV-1a 32 bits. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function shuffle<T>(items: readonly T[], random: RandomSource): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = result[i] as T;
    result[i] = result[j] as T;
    result[j] = a;
  }
  return result;
}

export function pickOne<T>(items: readonly T[], random: RandomSource): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(random() * items.length)];
}

const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function randomId(prefix: string, random: RandomSource = Math.random): string {
  let body = '';
  for (let i = 0; i < 12; i += 1) {
    body += ID_ALPHABET.charAt(Math.floor(random() * ID_ALPHABET.length));
  }
  return `${prefix}_${body}`;
}

export const ROOM_CODE_PREFIX = 'MR-';
/** Préfixes acceptés à la saisie : MR (Mine de rien) et LI (anciens codes « Les Interdits »). */
const ROOM_CODE_INPUT_PREFIXES = ['MR', 'LI'];
/** Alphabet sans caractères ambigus (0/O, 1/I/L) : 31^3 = 29 791 codes possibles. */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const ROOM_CODE_SUFFIX_LENGTH = 3;

export function generateRoomCode(random: RandomSource = Math.random): string {
  let suffix = '';
  for (let i = 0; i < ROOM_CODE_SUFFIX_LENGTH; i += 1) {
    suffix += ROOM_CODE_ALPHABET.charAt(Math.floor(random() * ROOM_CODE_ALPHABET.length));
  }
  return `${ROOM_CODE_PREFIX}${suffix}`;
}

/** Accepte "MR-7KQ", "mr7kq", "7kq", "mr 7kq" et renvoie "MR-7KQ" (ou null si invalide). */
export function normalizeRoomCode(input: string): string | null {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const prefixed = compact.length === 5 && ROOM_CODE_INPUT_PREFIXES.some((prefix) => compact.startsWith(prefix));
  const suffix = prefixed ? compact.slice(2) : compact;
  if (suffix.length !== ROOM_CODE_SUFFIX_LENGTH) return null;
  for (const char of suffix) {
    if (!ROOM_CODE_ALPHABET.includes(char)) return null;
  }
  return `${ROOM_CODE_PREFIX}${suffix}`;
}

/** Segment de chemin des liens d'invitation : `<schéma>://rejoindre/MR-7KQ`. */
export const JOIN_LINK_PATH = 'rejoindre';

/**
 * Extrait le code d'un lien d'invitation (QR code, lien partagé) :
 * - `…/rejoindre/MR-7KQ` (application mobile, Expo Go compris) ;
 * - `…#MR-7KQ` (version web, où seul le fragment survit à l'hébergement statique) ;
 * - un code seul (`MR-7KQ`, `7kq`).
 * Renvoie null pour tout autre contenu.
 */
export function parseJoinLink(text: string): string | null {
  const value = text.trim();
  const hashIndex = value.indexOf('#');
  if (hashIndex >= 0) {
    const fromHash = normalizeRoomCode(value.slice(hashIndex + 1));
    if (fromHash) return fromHash;
  }
  const marker = `/${JOIN_LINK_PATH}/`;
  const markerIndex = value.indexOf(marker);
  if (markerIndex >= 0) {
    const segment = value.slice(markerIndex + marker.length).split(/[/?#]/)[0] ?? '';
    try {
      return normalizeRoomCode(decodeURIComponent(segment));
    } catch {
      return null;
    }
  }
  return value.length <= 8 ? normalizeRoomCode(value) : null;
}

const ACCENT_MAP: Record<string, string> = {
  à: 'a', â: 'a', ä: 'a', á: 'a', ã: 'a', å: 'a',
  ç: 'c',
  é: 'e', è: 'e', ê: 'e', ë: 'e',
  î: 'i', ï: 'i', í: 'i', ì: 'i',
  ô: 'o', ö: 'o', ó: 'o', ò: 'o', õ: 'o',
  ù: 'u', û: 'u', ü: 'u', ú: 'u',
  ÿ: 'y', ý: 'y',
  ñ: 'n',
  œ: 'oe',
  æ: 'ae',
};

/**
 * Normalisation portable (sans String.prototype.normalize, dont le support varie selon le moteur JS) :
 * minuscules, accents retirés, ponctuation et tirets remplacés par des espaces.
 */
export function normalizeText(input: string): string {
  let output = '';
  for (const char of input.toLowerCase()) {
    output += ACCENT_MAP[char] ?? char;
  }
  return output
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const LEADING_ARTICLES = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd']);

function canonicalWord(input: string): string {
  const tokens = normalizeText(input).split(' ').filter((token) => token.length > 0);
  while (tokens.length > 1 && LEADING_ARTICLES.has(tokens[0] ?? '')) {
    tokens.shift();
  }
  return tokens
    .map((token) => (token.length > 3 && /[sx]$/.test(token) ? token.slice(0, -1) : token))
    .join(' ');
}

/** Comparaison tolérante : casse, accents, tirets, article initial et pluriel en s/x. */
export function wordsMatch(candidate: string, target: string): boolean {
  const a = canonicalWord(candidate);
  return a.length > 0 && a === canonicalWord(target);
}

/** Issue d'une manche pour un joueur : mission réussie, grillé, ou mission ratée sans être grillé. */
export type RoundOutcome = 'won' | 'lost' | 'draw';

/** Objectif valide : « le plus possible », ou un nombre entier entre minPlacements et maxQuota. */
export function isValidGoal(goal: PlacerGoal): boolean {
  if (goal.kind === 'max') return true;
  return Number.isInteger(goal.times) && goal.times >= GAME_RULES.minPlacements && goal.times <= GAME_RULES.maxQuota;
}

export function placerGoalLabel(goal: PlacerGoal): string {
  return goal.kind === 'max' ? 'le plus de fois possible' : `${goal.times} fois`;
}

/** Placements exigés pour réussir la mission (3 au minimum, y compris pour « le plus possible »). */
export function requiredPlacements(goal: PlacerGoal): number {
  return goal.kind === 'max' ? GAME_RULES.minPlacements : goal.times;
}

/** Mission réussie : pas grillé, et au moins le nombre de placements exigé. */
export function isMissionSuccess(goal: PlacerGoal, mission: PlacerMission): boolean {
  return mission.caughtBy === null && mission.count >= requiredPlacements(goal);
}

/**
 * Points d'une manche :
 * - mission : si elle est réussie, 1 point par placement compté (plafonné à l'objectif en mode
 *   « N fois », sans plafond en mode « le plus possible ») ; 0 si grillé ou objectif non atteint ;
 * - détective : +2 par joueur grillé.
 */
export function computeRoundPoints(
  participantIds: readonly string[],
  goal: PlacerGoal,
  missions: Readonly<Record<string, PlacerMission>>,
  catchesByPlayer: Readonly<Record<string, number>>,
): Record<string, PointsBreakdown> {
  const points: Record<string, PointsBreakdown> = {};
  for (const id of participantIds) {
    const mission = missions[id] ?? { count: 0, caughtBy: null };
    const counted = goal.kind === 'max' ? mission.count : Math.min(mission.count, goal.times);
    const missionPoints = isMissionSuccess(goal, mission) ? counted * GAME_RULES.pointsPerPlacement : 0;
    const detective = (catchesByPlayer[id] ?? 0) * GAME_RULES.pointsCatch;
    points[id] = { mission: missionPoints, detective, total: missionPoints + detective };
  }
  return points;
}

/** Grillé = perdu ; mission réussie = gagné ; sinon mission ratée (égalité). */
export function roundOutcomes(
  participantIds: readonly string[],
  goal: PlacerGoal,
  missions: Readonly<Record<string, PlacerMission>>,
): Record<string, RoundOutcome> {
  return Object.fromEntries(
    participantIds.map((id) => {
      const mission = missions[id] ?? { count: 0, caughtBy: null };
      const outcome: RoundOutcome =
        mission.caughtBy !== null ? 'lost' : isMissionSuccess(goal, mission) ? 'won' : 'draw';
      return [id, outcome];
    }),
  );
}

/** Issue d'une manche terminée pour un joueur (null s'il n'y participait pas). */
export function roundOutcomeFor(result: RoundResult, playerId: string): RoundOutcome | null {
  if (!result.participantIds.includes(playerId)) return null;
  const hand = result.hands.find((candidate) => candidate.playerId === playerId);
  if (!hand) return 'draw';
  return hand.caughtBy !== null ? 'lost' : hand.success ? 'won' : 'draw';
}

export function updateStandings(
  previous: readonly PlayerStanding[],
  players: readonly Player[],
  participantIds: readonly string[],
  points: Readonly<Record<string, PointsBreakdown>>,
  outcomes: Readonly<Record<string, RoundOutcome>>,
  catchesByPlayer: Readonly<Record<string, number>>,
): PlayerStanding[] {
  const byId = new Map<string, PlayerStanding>(previous.map((s) => [s.playerId, { ...s }]));
  for (const player of players) {
    const current = byId.get(player.id);
    byId.set(
      player.id,
      current
        ? { ...current, nickname: player.nickname }
        : { playerId: player.id, nickname: player.nickname, points: 0, missionsWon: 0, timesCaught: 0, catches: 0 },
    );
  }
  for (const id of participantIds) {
    const standing = byId.get(id);
    if (!standing) continue;
    standing.points += points[id]?.total ?? 0;
    standing.catches += catchesByPlayer[id] ?? 0;
    if (outcomes[id] === 'lost') standing.timesCaught += 1;
    else if (outcomes[id] === 'won') standing.missionsWon += 1;
  }
  return sortStandings([...byId.values()]);
}

/**
 * Tire pour chaque joueur un mot différent dans le vocabulaire du sujet : le sujet de discussion
 * donne le contexte pour le placer, et c'est sa répétition qui peut le trahir.
 */
export function dealPlacerWords(
  playerIds: readonly string[],
  pool: readonly string[],
  random: RandomSource,
): Record<string, string> {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const word of pool) {
    const key = canonicalWord(word);
    if (key.length > 0 && !seen.has(key)) {
      seen.add(key);
      unique.push(word);
    }
  }
  if (unique.length < playerIds.length) {
    throw new Error(`Vocabulaire insuffisant : ${unique.length} mots pour ${playerIds.length} joueurs.`);
  }
  const deck = shuffle(unique, random);
  const dealt: Record<string, string> = {};
  playerIds.forEach((id, index) => {
    const word = deck[index];
    if (word !== undefined) dealt[id] = word;
  });
  return dealt;
}

export function sortStandings(standings: PlayerStanding[]): PlayerStanding[] {
  return standings.sort(
    (a, b) =>
      b.points - a.points ||
      b.catches - a.catches ||
      a.timesCaught - b.timesCaught ||
      a.nickname.localeCompare(b.nickname),
  );
}

export function toPublicTopic(topic: Topic): PublicTopic {
  return {
    id: topic.id,
    packId: topic.packId,
    title: topic.title,
    description: topic.description,
    difficulty: topic.difficulty,
  };
}

export function sanitizeNickname(input: string): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, NICKNAME_MAX_LENGTH);
}

/** Renvoie un message d'erreur, ou null si le pseudo est valide. */
export function validateNickname(input: string): string | null {
  const nickname = sanitizeNickname(input);
  if (nickname.length < NICKNAME_MIN_LENGTH) {
    return `Ton pseudo doit contenir au moins ${NICKNAME_MIN_LENGTH} caractères.`;
  }
  if (!/[A-Za-z0-9À-ɏЀ-ӿ]/.test(nickname)) {
    return 'Ton pseudo doit contenir au moins une lettre ou un chiffre.';
  }
  return null;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
