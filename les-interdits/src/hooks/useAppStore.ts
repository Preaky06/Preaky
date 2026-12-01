import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { randomId, roundOutcomeFor, sanitizeNickname, validateNickname } from '../logic/gameRules';
import {
  addPoints,
  EMPTY_PROGRESS,
  isOriginUnlocked,
  isPackUnlocked,
  isPlayerProgress,
  nextPackToUnlock,
  packsUnlockedBetween,
  packUnlockAt,
} from '../logic/progression';
import { EMPTY_STATS, isCustomTopicList, isPlayerProfile, isPlayerStats, readJson, STORAGE_KEYS, writeJson } from '../services/storage';
import type {
  ActionResult,
  PlayerProfile,
  PlayerProgress,
  PlayerStanding,
  PlayerStats,
  RoundResult,
  Topic,
  TopicPack,
  TopicPackId,
} from '../types/game';

const MAX_CUSTOM_TOPICS = 20;

interface AppStoreData {
  hydrated: boolean;
  hydrationError: string | null;
  profile: PlayerProfile | null;
  stats: PlayerStats;
  progress: PlayerProgress;
  /** Collections débloquées depuis le dernier affichage (célébration au résultat de manche). */
  newlyUnlocked: TopicPack[];
  customTopics: Topic[];
  /** Manches vues pendant cette session d'application (classement de session). */
  sessionResults: RoundResult[];
}

export interface PackStatus {
  unlocked: boolean;
  unlockAt: number;
  /** Points manquants avant le déblocage (0 si déjà ouvert). */
  missing: number;
}

export interface AppStoreValue extends AppStoreData {
  sessionStandings: PlayerStanding[];
  /** Prochaine collection à débloquer, ou null quand tout est ouvert. */
  nextUnlock: TopicPack | null;
  canUsePack(packId: TopicPackId): boolean;
  canUseTopic(topic: Pick<Topic, 'packId'>): boolean;
  packStatus(packId: TopicPackId): PackStatus;
  saveNickname(nickname: string): Promise<ActionResult>;
  saveCustomTopic(topic: Topic): Promise<ActionResult>;
  deleteCustomTopic(topicId: string): Promise<void>;
  recordRoundResult(result: RoundResult, selfId: string): void;
  clearNewlyUnlocked(): void;
  resetStats(): Promise<void>;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function applyRoundToStats(stats: PlayerStats, result: RoundResult, selfId: string): PlayerStats {
  if (!result.participantIds.includes(selfId)) return stats;
  // Champs historiques (voir PlayerStats) : wordsFound = mots trouvés, roundsSurvived = manches gagnées.
  const next: PlayerStats = {
    ...stats,
    roundsPlayed: stats.roundsPlayed + 1,
    wordsFound: stats.wordsFound + (result.foundBy === selfId ? 1 : 0),
    totalPoints: stats.totalPoints + (result.points[selfId] ?? 0),
  };
  const outcome = roundOutcomeFor(result, selfId);
  if (outcome === 'lost') {
    next.roundsLost += 1;
    next.currentStreak = 0;
  } else if (outcome === 'won') {
    next.roundsSurvived += 1;
    next.currentStreak += 1;
    next.bestStreak = Math.max(next.bestStreak, next.currentStreak);
  } else {
    next.draws += 1;
  }
  return next;
}

export function AppStoreProvider({ children }: { children: ReactNode }): ReactElement {
  const [data, setData] = useState<AppStoreData>(() => ({
    hydrated: false,
    hydrationError: null,
    profile: null,
    stats: EMPTY_STATS,
    progress: EMPTY_PROGRESS,
    newlyUnlocked: [],
    customTopics: [],
    sessionResults: [],
  }));
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  const recordedRounds = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      readJson(STORAGE_KEYS.profile, isPlayerProfile),
      readJson(STORAGE_KEYS.stats, isPlayerStats),
      readJson(STORAGE_KEYS.progress, isPlayerProgress),
      readJson(STORAGE_KEYS.customTopics, isCustomTopicList),
    ])
      .then(([profile, stats, progress, customTopics]) => {
        if (cancelled) return;
        // Première ouverture de cette version : les points déjà gagnés comptent pour le déblocage.
        const initialProgress = progress ?? { ...EMPTY_PROGRESS, points: Math.max(0, stats?.totalPoints ?? 0) };
        setData((current) => ({
          ...current,
          hydrated: true,
          profile,
          stats: stats ?? EMPTY_STATS,
          progress: initialProgress,
          customTopics: customTopics ?? [],
        }));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setData((current) => ({
          ...current,
          hydrated: true,
          hydrationError: `Lecture des données locales impossible : ${errorMessage(error)}`,
        }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveNickname = useCallback(async (input: string): Promise<ActionResult> => {
    const error = validateNickname(input);
    if (error) return { ok: false, error };
    const nickname = sanitizeNickname(input);
    const current = dataRef.current.profile;
    const profile: PlayerProfile = current
      ? { ...current, nickname }
      : { playerId: randomId('player'), nickname, createdAt: Date.now() };
    try {
      await writeJson(STORAGE_KEYS.profile, profile);
      setData((d) => ({ ...d, profile }));
      return { ok: true };
    } catch (writeError) {
      return { ok: false, error: `Enregistrement du pseudo impossible : ${errorMessage(writeError)}` };
    }
  }, []);

  const saveCustomTopic = useCallback(async (topic: Topic): Promise<ActionResult> => {
    const next = [topic, ...dataRef.current.customTopics.filter((t) => t.id !== topic.id)].slice(
      0,
      MAX_CUSTOM_TOPICS,
    );
    try {
      await writeJson(STORAGE_KEYS.customTopics, next);
      setData((d) => ({ ...d, customTopics: next }));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: `Enregistrement du thème impossible : ${errorMessage(error)}` };
    }
  }, []);

  const deleteCustomTopic = useCallback(async (topicId: string): Promise<void> => {
    const next = dataRef.current.customTopics.filter((topic) => topic.id !== topicId);
    await writeJson(STORAGE_KEYS.customTopics, next);
    setData((d) => ({ ...d, customTopics: next }));
  }, []);

  const recordRoundResult = useCallback((result: RoundResult, selfId: string): void => {
    if (recordedRounds.current.has(result.roundId)) return;
    recordedRounds.current.add(result.roundId);
    const current = dataRef.current;
    const nextStats = applyRoundToStats(current.stats, result, selfId);
    const nextProgress = addPoints(current.progress, result.points[selfId] ?? 0);
    const unlocked = packsUnlockedBetween(current.progress.points, nextProgress.points);
    // Mise à jour immédiate de la référence : deux résultats rapprochés ne comptent pas deux fois la même base.
    dataRef.current = { ...current, stats: nextStats, progress: nextProgress };
    setData((d) => ({
      ...d,
      stats: nextStats,
      progress: nextProgress,
      newlyUnlocked: unlocked.length > 0 ? [...d.newlyUnlocked, ...unlocked] : d.newlyUnlocked,
      sessionResults: [...d.sessionResults, result],
    }));
    if (nextStats !== current.stats) {
      writeJson(STORAGE_KEYS.stats, nextStats).catch((error: unknown) => {
        console.warn('[stats] sauvegarde impossible :', errorMessage(error));
      });
    }
    if (nextProgress !== current.progress) {
      writeJson(STORAGE_KEYS.progress, nextProgress).catch((error: unknown) => {
        console.warn('[progression] sauvegarde impossible :', errorMessage(error));
      });
    }
  }, []);

  const clearNewlyUnlocked = useCallback(() => setData((d) => ({ ...d, newlyUnlocked: [] })), []);

  /** Remet les statistiques à zéro ; les collections débloquées restent acquises. */
  const resetStats = useCallback(async (): Promise<void> => {
    await writeJson(STORAGE_KEYS.stats, EMPTY_STATS);
    setData((d) => ({ ...d, stats: EMPTY_STATS }));
  }, []);

  const { points } = data.progress;
  const canUsePack = useCallback((packId: TopicPackId) => isPackUnlocked(packId, points), [points]);
  const canUseTopic = useCallback((topic: Pick<Topic, 'packId'>) => isOriginUnlocked(topic.packId, points), [points]);
  const packStatus = useCallback(
    (packId: TopicPackId): PackStatus => {
      const unlockAt = packUnlockAt(packId);
      return { unlocked: points >= unlockAt, unlockAt, missing: Math.max(0, unlockAt - points) };
    },
    [points],
  );

  const value = useMemo<AppStoreValue>(() => {
    const lastResult = data.sessionResults[data.sessionResults.length - 1];
    return {
      ...data,
      sessionStandings: lastResult ? lastResult.standings : [],
      nextUnlock: nextPackToUnlock(points),
      canUsePack,
      canUseTopic,
      packStatus,
      saveNickname,
      saveCustomTopic,
      deleteCustomTopic,
      recordRoundResult,
      clearNewlyUnlocked,
      resetStats,
    };
  }, [
    data,
    points,
    canUsePack,
    canUseTopic,
    packStatus,
    saveNickname,
    saveCustomTopic,
    deleteCustomTopic,
    recordRoundResult,
    clearNewlyUnlocked,
    resetStats,
  ]);

  return createElement(AppStoreContext.Provider, { value }, children);
}

export function useAppStore(): AppStoreValue {
  const value = useContext(AppStoreContext);
  if (!value) throw new Error('useAppStore doit être utilisé dans <AppStoreProvider>.');
  return value;
}
