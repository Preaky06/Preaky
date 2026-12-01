import { GAME_RULES, NICKNAME_MAX_LENGTH, NICKNAME_MIN_LENGTH } from '../constants/game';
import { PLACER_WORDS } from '../data/placerWords';
import type {
  PlacerGoal,
  PlacerMission,
  Player,
  PlayerStanding,
  PointsBreakdown,
  PublicTopic,
  RoundEndReason,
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

/**
 * Distribue `perPlayer` mots distincts à chaque joueur. Les mots sont tirés d'un paquet mélangé :
 * tant que le vivier le permet, aucun mot n'est partagé entre deux joueurs (12 mots couvrent un
 * duel complet de 2 x 5). Au-delà, le paquet est rebattu mais un joueur n'a jamais deux fois le même mot.
 */
export function dealForbiddenWords(
  pool: readonly string[],
  playerIds: readonly string[],
  perPlayer: number,
  random: RandomSource,
): Record<string, string[]> {
  const uniquePool: string[] = [];
  const seen = new Set<string>();
  for (const word of pool) {
    const key = canonicalWord(word);
    if (key.length > 0 && !seen.has(key)) {
      seen.add(key);
      uniquePool.push(word);
    }
  }
  if (uniquePool.length < perPlayer) {
    throw new Error(`Vivier insuffisant : ${uniquePool.length} mots pour ${perPlayer} par joueur.`);
  }
  const hands: Record<string, string[]> = {};
  for (const id of playerIds) hands[id] = [];
  let deck: string[] = [];
  for (let k = 0; k < perPlayer; k += 1) {
    for (const id of playerIds) {
      const hand = hands[id] ?? [];
      const isFree = (word: string) => !hand.includes(word);
      let index = deck.findIndex(isFree);
      if (index === -1) {
        deck = [...deck, ...shuffle(uniquePool, random)];
        index = deck.findIndex(isFree);
      }
      const [word] = deck.splice(index, 1);
      if (word !== undefined) hand.push(word);
      hands[id] = hand;
    }
  }
  return hands;
}

export function computeRevealedCount(
  startedAt: number,
  now: number,
  intervalMs: number,
  maxWords: number,
): number {
  const elapsed = Math.max(0, now - startedAt);
  return Math.min(maxWords, 1 + Math.floor(elapsed / intervalMs));
}

export function computeNextWordAt(
  startedAt: number,
  revealedCount: number,
  intervalMs: number,
  maxWords: number,
): number | null {
  return revealedCount >= maxWords ? null : startedAt + revealedCount * intervalMs;
}

export function computeRoundEndsAt(startedAt: number, intervalMs: number, maxWords: number): number {
  return startedAt + (maxWords - 1) * intervalMs + GAME_RULES.suddenDeathSec * 1000;
}

export function roundHasLoser(reason: RoundEndReason): boolean {
  return reason === 'self_report' || reason === 'accusation_confirmed';
}

export function computeRoundPoints(
  participantIds: readonly string[],
  reason: RoundEndReason,
  loserId: string | null,
  wordsFoundByPlayer: Readonly<Record<string, number>>,
): Record<string, PointsBreakdown> {
  const points: Record<string, PointsBreakdown> = {};
  const hasLoser = roundHasLoser(reason) && loserId !== null;
  for (const id of participantIds) {
    let survival = 0;
    if (hasLoser) survival = id === loserId ? 0 : GAME_RULES.pointsSurvival;
    else if (reason === 'sudden_death') survival = GAME_RULES.pointsDraw;
    const observation = (wordsFoundByPlayer[id] ?? 0) * GAME_RULES.pointsPerWordFound;
    points[id] = { survival, observation, total: survival + observation };
  }
  return points;
}

/** Issue d'une manche pour un joueur : il l'emporte, la perd, ou ni l'un ni l'autre. */
export type RoundOutcome = 'won' | 'lost' | 'draw';

/** Variante Interdits : seul le perdant perd, les autres survivent ; pas de perdant = égalité. */
export function interditsOutcomes(
  participantIds: readonly string[],
  reason: RoundEndReason,
  loserId: string | null,
): Record<string, RoundOutcome> {
  const hasLoser = roundHasLoser(reason) && loserId !== null;
  return Object.fromEntries(
    participantIds.map((id) => [id, hasLoser ? (id === loserId ? 'lost' : 'won') : 'draw']),
  );
}

export function updateStandings(
  previous: readonly PlayerStanding[],
  players: readonly Player[],
  participantIds: readonly string[],
  points: Readonly<Record<string, PointsBreakdown>>,
  outcomes: Readonly<Record<string, RoundOutcome>>,
  wordsFoundByPlayer: Readonly<Record<string, number>>,
): PlayerStanding[] {
  const byId = new Map<string, PlayerStanding>(previous.map((s) => [s.playerId, { ...s }]));
  for (const player of players) {
    const current = byId.get(player.id);
    byId.set(
      player.id,
      current
        ? { ...current, nickname: player.nickname }
        : {
            playerId: player.id,
            nickname: player.nickname,
            points: 0,
            roundsSurvived: 0,
            roundsLost: 0,
            wordsFound: 0,
          },
    );
  }
  for (const id of participantIds) {
    const standing = byId.get(id);
    if (!standing) continue;
    standing.points += points[id]?.total ?? 0;
    standing.wordsFound += wordsFoundByPlayer[id] ?? 0;
    if (outcomes[id] === 'lost') standing.roundsLost += 1;
    else if (outcomes[id] === 'won') standing.roundsSurvived += 1;
  }
  return sortStandings([...byId.values()]);
}

/** Issue d'une manche terminée pour un joueur (null s'il n'y participait pas). */
export function roundOutcomeFor(result: RoundResult, playerId: string): RoundOutcome | null {
  if (!result.participantIds.includes(playerId)) return null;
  if (result.variant === 'mot_a_placer') {
    const mission = result.hands.find((hand) => hand.playerId === playerId)?.mission;
    if (!mission) return 'draw';
    return mission.caughtBy !== null ? 'lost' : mission.success ? 'won' : 'draw';
  }
  if (!roundHasLoser(result.endReason) || result.loserId === null) return 'draw';
  return result.loserId === playerId ? 'lost' : 'won';
}

// ─── Mode « Mot à placer » ──────────────────────────────────────────────────────

export function placerGoalLabel(goal: PlacerGoal): string {
  return goal.kind === 'max' ? 'le plus de fois possible' : `${goal.times} fois`;
}

/** Mission réussie : pas grillé, et objectif atteint (au moins un placement pour « le plus possible »). */
export function isPlacerMissionSuccess(goal: PlacerGoal, mission: PlacerMission): boolean {
  if (mission.caughtBy !== null) return false;
  return goal.kind === 'max' ? mission.count > 0 : mission.count >= goal.times;
}

/**
 * Points d'une manche « Mot à placer » :
 * - mission (colonne « survie ») : objectif N fois réussi = +3 ; « le plus possible » = +1 par placement ;
 *   grillé = 0 ;
 * - détective (colonne « observation ») : +2 par joueur grillé.
 */
export function computePlacerPoints(
  participantIds: readonly string[],
  goal: PlacerGoal,
  missions: Readonly<Record<string, PlacerMission>>,
  catchesByPlayer: Readonly<Record<string, number>>,
): Record<string, PointsBreakdown> {
  const points: Record<string, PointsBreakdown> = {};
  for (const id of participantIds) {
    const mission = missions[id] ?? { count: 0, caughtBy: null };
    let survival = 0;
    if (mission.caughtBy === null) {
      if (goal.kind === 'max') survival = mission.count * GAME_RULES.pointsPlacerPerPlacement;
      else if (mission.count >= goal.times) survival = GAME_RULES.pointsPlacerMission;
    }
    const observation = (catchesByPlayer[id] ?? 0) * GAME_RULES.pointsPlacerCatch;
    points[id] = { survival, observation, total: survival + observation };
  }
  return points;
}

/** Grillé = manche perdue ; mission réussie = gagnée ; sinon égalité. */
export function placerOutcomes(
  participantIds: readonly string[],
  goal: PlacerGoal,
  missions: Readonly<Record<string, PlacerMission>>,
): Record<string, RoundOutcome> {
  return Object.fromEntries(
    participantIds.map((id) => {
      const mission = missions[id] ?? { count: 0, caughtBy: null };
      const outcome: RoundOutcome =
        mission.caughtBy !== null ? 'lost' : isPlacerMissionSuccess(goal, mission) ? 'won' : 'draw';
      return [id, outcome];
    }),
  );
}

/**
 * Attribue à chaque joueur un mot à placer différent, en excluant les mots déjà présents dans le
 * vivier du sujet (ils se placeraient trop facilement).
 */
export function dealPlacerWords(
  playerIds: readonly string[],
  random: RandomSource,
  excluded: readonly string[] = [],
  words: readonly string[] = PLACER_WORDS,
): Record<string, string> {
  const blocked = new Set(excluded.map((word) => canonicalWord(word)));
  const candidates = shuffle(
    words.filter((word) => !blocked.has(canonicalWord(word))),
    random,
  );
  if (candidates.length < playerIds.length) {
    throw new Error('Pas assez de mots à placer pour tous les joueurs.');
  }
  const dealt: Record<string, string> = {};
  playerIds.forEach((id, index) => {
    const word = candidates[index];
    if (word !== undefined) dealt[id] = word;
  });
  return dealt;
}

export function sortStandings(standings: PlayerStanding[]): PlayerStanding[] {
  return standings.sort(
    (a, b) =>
      b.points - a.points ||
      b.wordsFound - a.wordsFound ||
      a.roundsLost - b.roundsLost ||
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
