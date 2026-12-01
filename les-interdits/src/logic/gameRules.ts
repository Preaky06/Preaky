import { GAME_RULES, NICKNAME_MAX_LENGTH, NICKNAME_MIN_LENGTH } from '../constants/game';
import type { Player, PlayerStanding, PublicTopic, RoundResult, Topic } from '../types/game';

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

/** Issue d'une manche pour un joueur : il a marqué, il a échoué (orateur), ou ni l'un ni l'autre. */
export type RoundOutcome = 'won' | 'lost' | 'draw';

/** Points pour un mot trouvé après `elapsedMs` sur un chrono de `totalMs` : 3, 2 ou 1 selon le tiers. */
export function pointsForFoundAt(elapsedMs: number, totalMs: number): number {
  const [first, second, third] = GAME_RULES.pointsByThird;
  const ratio = totalMs > 0 ? Math.max(0, elapsedMs) / totalMs : 1;
  if (ratio < 1 / 3) return first;
  if (ratio < 2 / 3) return second;
  return third;
}

/** Celui qui trouve et l'orateur marquent les mêmes points ; personne ne marque si le mot n'est pas trouvé. */
export function computeRoundPoints(
  participantIds: readonly string[],
  giverId: string,
  foundBy: string | null,
  foundAfterMs: number | null,
  totalMs: number,
): Record<string, number> {
  const points: Record<string, number> = Object.fromEntries(participantIds.map((id) => [id, 0]));
  if (foundBy === null || foundAfterMs === null) return points;
  const earned = pointsForFoundAt(foundAfterMs, totalMs);
  points[foundBy] = earned;
  points[giverId] = earned;
  return points;
}

/**
 * Issue d'une manche pour un joueur (null s'il n'y participait pas) : l'orateur gagne si son mot est
 * trouvé et perd s'il passe ou si le chrono s'écoule ; celui qui trouve gagne ; les autres font match nul.
 */
export function roundOutcomeFor(result: RoundResult, playerId: string): RoundOutcome | null {
  if (!result.participantIds.includes(playerId)) return null;
  if (result.foundBy !== null) {
    return playerId === result.giverId || playerId === result.foundBy ? 'won' : 'draw';
  }
  const giverFailed = result.endReason === 'passed' || result.endReason === 'time_up';
  return playerId === result.giverId && giverFailed ? 'lost' : 'draw';
}

export function updateStandings(
  previous: readonly PlayerStanding[],
  players: readonly Player[],
  result: Pick<RoundResult, 'participantIds' | 'points' | 'giverId' | 'foundBy'>,
): PlayerStanding[] {
  const byId = new Map<string, PlayerStanding>(previous.map((s) => [s.playerId, { ...s }]));
  for (const player of players) {
    const current = byId.get(player.id);
    byId.set(
      player.id,
      current
        ? { ...current, nickname: player.nickname }
        : { playerId: player.id, nickname: player.nickname, points: 0, wordsFound: 0, wordsGiven: 0 },
    );
  }
  for (const id of result.participantIds) {
    const standing = byId.get(id);
    if (!standing) continue;
    standing.points += result.points[id] ?? 0;
    if (result.foundBy === id) standing.wordsFound += 1;
    if (result.foundBy !== null && result.giverId === id) standing.wordsGiven += 1;
  }
  return sortStandings([...byId.values()]);
}

function tokenStems(input: string): string[] {
  return normalizeText(input)
    .split(' ')
    .filter((token) => token.length > 0)
    .map((token) => (token.length > 3 && /[sx]$/.test(token) ? token.slice(0, -1) : token));
}

/** Le texte cite-t-il ce mot (ou cette expression) ? Insensible à la casse, aux accents et aux pluriels. */
export function textMentionsWord(text: string, word: string): boolean {
  const needle = tokenStems(word).join(' ');
  return needle.length > 0 && ` ${tokenStems(text).join(' ')} `.includes(` ${needle} `);
}

/**
 * Tire le mot de la manche dans le thème :
 * - jamais un mot cité dans les textes visibles par ceux qui devinent (titre, description du thème) ;
 * - pas un mot déjà joué dans le salon (forme normalisée), tant que le thème en propose d'autres.
 */
export function pickRoundWord(
  pool: readonly string[],
  played: ReadonlySet<string>,
  random: RandomSource,
  visibleTexts: readonly string[] = [],
): string {
  const hidden = pool.filter((word) => !visibleTexts.some((text) => textMentionsWord(text, word)));
  const candidates = hidden.length > 0 ? hidden : pool;
  const fresh = candidates.filter((word) => !played.has(canonicalWord(word)));
  const word = pickOne(fresh.length > 0 ? fresh : candidates, random);
  if (word === undefined) throw new Error('Ce thème ne contient aucun mot.');
  return word;
}

/** Clé de comparaison d'un mot (casse, accents, article, pluriel), pour mémoriser les mots joués. */
export function wordKey(word: string): string {
  return canonicalWord(word);
}

export function sortStandings(standings: PlayerStanding[]): PlayerStanding[] {
  return standings.sort(
    (a, b) =>
      b.points - a.points ||
      b.wordsFound - a.wordsFound ||
      b.wordsGiven - a.wordsGiven ||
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
