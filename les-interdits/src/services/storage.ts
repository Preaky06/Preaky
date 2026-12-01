import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PlayerProfile, PlayerStats, Topic, TopicDifficulty } from '../types/game';

export const STORAGE_KEYS = {
  profile: 'les-interdits:profile:v1',
  stats: 'les-interdits:stats:v1',
  progress: 'les-interdits:progress:v1',
  customTopics: 'les-interdits:custom-topics:v1',
} as const;

type Guard<T> = (value: unknown) => value is T;

/**
 * Copie en mémoire de toutes les écritures. Si le stockage persistant est refusé (navigation privée,
 * page web intégrée dans un cadre restreint), l'app continue avec cette copie pour la session en cours.
 */
const memoryStore = new Map<string, string>();
let persistentStorageAvailable = true;

function disablePersistentStorage(error: unknown): void {
  if (!persistentStorageAvailable) return;
  persistentStorageAvailable = false;
  console.warn('[storage] Stockage persistant indisponible, données conservées en mémoire pour cette session :', error);
}

async function getItem(key: string): Promise<string | null> {
  if (persistentStorageAvailable) {
    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      disablePersistentStorage(error);
    }
  }
  return memoryStore.get(key) ?? null;
}

async function setItem(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  if (!persistentStorageAvailable) return;
  try {
    await AsyncStorage.setItem(key, value);
  } catch (error) {
    disablePersistentStorage(error);
  }
}

/** Lit et valide une valeur JSON. Une donnée corrompue est ignorée (et signalée) plutôt que de planter l'app. */
export async function readJson<T>(key: string, guard: Guard<T>): Promise<T | null> {
  const raw = await getItem(key);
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
  await setItem(key, JSON.stringify(value));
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

/** Un sujet personnalisé enregistré compte au moins ce nombre de mots de vocabulaire. */
const MIN_CUSTOM_TOPIC_WORDS = 5;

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
    value.wordPool.length >= MIN_CUSTOM_TOPIC_WORDS &&
    value.wordPool.every((word) => typeof word === 'string')
  );
}

export function isCustomTopicList(value: unknown): value is Topic[] {
  return Array.isArray(value) && value.every(isCustomTopic);
}
