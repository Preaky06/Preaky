import AsyncStorage from '@react-native-async-storage/async-storage';
import { GAME_RULES } from '../constants/game';
import type { PlayerProfile, PlayerStats, Topic, TopicDifficulty } from '../types/game';

export const STORAGE_KEYS = {
  profile: 'les-interdits:profile:v1',
  stats: 'les-interdits:stats:v1',
  store: 'les-interdits:store:v1',
  customTopics: 'les-interdits:custom-topics:v1',
} as const;

type Guard<T> = (value: unknown) => value is T;

/** Lit et valide une valeur JSON. Une donnée corrompue est ignorée (et signalée) plutôt que de planter l'app. */
export async function readJson<T>(key: string, guard: Guard<T>): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (guard(parsed)) return parsed;
    console.warn(`[storage] Donnée invalide ignorée pour la clé ${key}.`);
    return null;
  } catch {
    console.warn(`[storage] JSON illisible ignoré pour la clé ${key}.`);
    return null;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isPlayerProfile(value: unknown): value is PlayerProfile {
  return (
    isRecord(value) &&
    typeof value.playerId === 'string' &&
    typeof value.nickname === 'string' &&
    typeof value.createdAt === 'number'
  );
}

const STAT_KEYS: readonly (keyof PlayerStats)[] = [
  'roundsPlayed',
  'roundsSurvived',
  'roundsLost',
  'draws',
  'wordsFound',
  'totalPoints',
  'currentStreak',
  'bestStreak',
];

export function isPlayerStats(value: unknown): value is PlayerStats {
  return isRecord(value) && STAT_KEYS.every((key) => typeof value[key] === 'number');
}

export const EMPTY_STATS: PlayerStats = {
  roundsPlayed: 0,
  roundsSurvived: 0,
  roundsLost: 0,
  draws: 0,
  wordsFound: 0,
  totalPoints: 0,
  currentStreak: 0,
  bestStreak: 0,
};

const DIFFICULTIES: readonly TopicDifficulty[] = ['facile', 'moyen', 'difficile', 'extreme'];

export function isCustomTopic(value: unknown): value is Topic {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.packId === 'custom' &&
    typeof value.title === 'string' &&
    typeof value.description === 'string' &&
    typeof value.difficulty === 'string' &&
    (DIFFICULTIES as readonly string[]).includes(value.difficulty) &&
    Array.isArray(value.wordPool) &&
    value.wordPool.length >= GAME_RULES.maxWordsPerPlayer &&
    value.wordPool.every((word) => typeof word === 'string')
  );
}

export function isCustomTopicList(value: unknown): value is Topic[] {
  return Array.isArray(value) && value.every(isCustomTopic);
}
