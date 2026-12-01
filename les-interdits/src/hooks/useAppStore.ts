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
import { triggerFailureHaptic, triggerSuccessHaptic } from '../services/hapticsService';
import {
  EMPTY_STATS,
  isCustomTopicList,
  isPlayerProfile,
  isPlayerStats,
  readJson,
  STORAGE_KEYS,
  writeJson,
} from '../services/storage';
import * as storeService from '../services/storeService';
import type {
  ActionResult,
  PlayerProfile,
  PlayerStanding,
  PlayerStats,
  RoundResult,
  Topic,
  TopicPackId,
} from '../types/game';
import type {
  PackOwnership,
  StoreEntitlements,
  StoreMessage,
  StoreOperationKind,
  StoreState,
  SubscriptionPlanId,
} from '../types/store';

const MAX_CUSTOM_TOPICS = 20;

interface AppStoreData {
  hydrated: boolean;
  hydrationError: string | null;
  profile: PlayerProfile | null;
  store: StoreState;
  stats: PlayerStats;
  customTopics: Topic[];
  /** Manches vues pendant cette session d'application (classement de session). */
  sessionResults: RoundResult[];
  storeBusy: StoreOperationKind | null;
  storeMessage: StoreMessage | null;
}

export interface AppStoreValue extends AppStoreData {
  entitlements: StoreEntitlements;
  sessionStandings: PlayerStanding[];
  canUsePack(packId: TopicPackId): boolean;
  canUseTopic(topic: Pick<Topic, 'packId'>): boolean;
  packOwnership(packId: TopicPackId): PackOwnership;
  saveNickname(nickname: string): Promise<ActionResult>;
  purchasePack(packId: TopicPackId): Promise<ActionResult>;
  activateSubscription(planId: SubscriptionPlanId): Promise<ActionResult>;
  restorePurchases(): Promise<ActionResult>;
  resetSandbox(): Promise<ActionResult>;
  expireSubscription(): Promise<ActionResult>;
  saveCustomTopic(topic: Topic): Promise<ActionResult>;
  deleteCustomTopic(topicId: string): Promise<void>;
  recordRoundResult(result: RoundResult, selfId: string): void;
  resetStats(): Promise<void>;
  clearStoreMessage(): void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function applyRoundToStats(stats: PlayerStats, result: RoundResult, selfId: string): PlayerStats {
  if (!result.participantIds.includes(selfId)) return stats;
  // Champs historiques (voir PlayerStats) : wordsFound = joueurs grillés, roundsSurvived = missions réussies.
  const catches = result.hands.filter((hand) => hand.caughtBy === selfId).length;
  const next: PlayerStats = {
    ...stats,
    roundsPlayed: stats.roundsPlayed + 1,
    wordsFound: stats.wordsFound + catches,
    totalPoints: stats.totalPoints + (result.points[selfId]?.total ?? 0),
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
    store: storeService.createEmptyStoreState(),
    stats: EMPTY_STATS,
    customTopics: [],
    sessionResults: [],
    storeBusy: null,
    storeMessage: null,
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
      storeService.loadStoreState(),
      readJson(STORAGE_KEYS.customTopics, isCustomTopicList),
    ])
      .then(([profile, stats, store, customTopics]) => {
        if (cancelled) return;
        setData((current) => ({
          ...current,
          hydrated: true,
          profile,
          stats: stats ?? EMPTY_STATS,
          store,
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

  const runStoreOperation = useCallback(
    async (
      kind: StoreOperationKind,
      operation: () => Promise<StoreState>,
      describeSuccess: (state: StoreState) => string,
    ): Promise<ActionResult> => {
      if (dataRef.current.storeBusy) return { ok: false, error: 'Une opération est déjà en cours.' };
      setData((d) => ({ ...d, storeBusy: kind, storeMessage: null }));
      try {
        const next = await operation();
        setData((d) => ({
          ...d,
          store: next,
          storeBusy: null,
          storeMessage: { tone: 'success', text: describeSuccess(next) },
        }));
        triggerSuccessHaptic();
        return { ok: true };
      } catch (error) {
        const message = errorMessage(error);
        setData((d) => ({ ...d, storeBusy: null, storeMessage: { tone: 'danger', text: message } }));
        triggerFailureHaptic();
        return { ok: false, error: message };
      }
    },
    [],
  );

  const purchasePack = useCallback(
    (packId: TopicPackId) =>
      runStoreOperation('purchase_pack', () => storeService.purchasePack(packId), () => 'Pack débloqué !'),
    [runStoreOperation],
  );

  const activateSubscription = useCallback(
    (planId: SubscriptionPlanId) =>
      runStoreOperation(
        'subscribe',
        () => storeService.activateSubscription(planId),
        (state) =>
          `Pass Hôte VIP actif jusqu'au ${new Date(state.subscription?.expiresAt ?? Date.now()).toLocaleDateString('fr-FR')}.`,
      ),
    [runStoreOperation],
  );

  const restorePurchases = useCallback(
    () =>
      runStoreOperation(
        'restore',
        () => storeService.restorePurchases(),
        (state) =>
          `Achats restaurés : ${state.ownedPackIds.length} pack(s) payant(s), Pass VIP ${
            storeService.isSubscriptionActive(state) ? 'actif' : 'inactif'
          }.`,
      ),
    [runStoreOperation],
  );

  const resetSandbox = useCallback(
    () =>
      runStoreOperation(
        'reset',
        () => storeService.resetSandboxEntitlements(),
        () => 'Achats réinitialisés : seul le pack gratuit reste disponible.',
      ),
    [runStoreOperation],
  );

  const expireSubscription = useCallback(
    () =>
      runStoreOperation(
        'expire_vip',
        () => storeService.expireSandboxSubscription(),
        () => 'Abonnement expiré (simulation).',
      ),
    [runStoreOperation],
  );

  const saveCustomTopic = useCallback(async (topic: Topic): Promise<ActionResult> => {
    if (!storeService.canUseCustomTopic(dataRef.current.store)) {
      return { ok: false, error: 'Le Générateur de Sujets Personnalisés nécessite le Pass Hôte VIP.' };
    }
    const next = [topic, ...dataRef.current.customTopics.filter((t) => t.id !== topic.id)].slice(
      0,
      MAX_CUSTOM_TOPICS,
    );
    try {
      await writeJson(STORAGE_KEYS.customTopics, next);
      setData((d) => ({ ...d, customTopics: next }));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: `Enregistrement du sujet impossible : ${errorMessage(error)}` };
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
    const nextStats = applyRoundToStats(dataRef.current.stats, result, selfId);
    setData((d) => ({ ...d, stats: nextStats, sessionResults: [...d.sessionResults, result] }));
    if (nextStats !== dataRef.current.stats) {
      writeJson(STORAGE_KEYS.stats, nextStats).catch((error: unknown) => {
        console.warn('[stats] sauvegarde impossible :', errorMessage(error));
      });
    }
  }, []);

  const resetStats = useCallback(async (): Promise<void> => {
    await writeJson(STORAGE_KEYS.stats, EMPTY_STATS);
    setData((d) => ({ ...d, stats: EMPTY_STATS }));
  }, []);

  const clearStoreMessage = useCallback(() => setData((d) => ({ ...d, storeMessage: null })), []);

  const { store } = data;
  const canUsePack = useCallback((packId: TopicPackId) => storeService.canUsePack(store, packId), [store]);
  const canUseTopic = useCallback(
    (topic: Pick<Topic, 'packId'>) => storeService.canUseTopic(store, topic),
    [store],
  );
  const packOwnership = useCallback(
    (packId: TopicPackId) => storeService.getPackOwnership(store, packId),
    [store],
  );

  const value = useMemo<AppStoreValue>(() => {
    const lastResult = data.sessionResults[data.sessionResults.length - 1];
    return {
      ...data,
      entitlements: storeService.getEntitlements(data.store),
      sessionStandings: lastResult ? lastResult.standings : [],
      canUsePack,
      canUseTopic,
      packOwnership,
      saveNickname,
      purchasePack,
      activateSubscription,
      restorePurchases,
      resetSandbox,
      expireSubscription,
      saveCustomTopic,
      deleteCustomTopic,
      recordRoundResult,
      resetStats,
      clearStoreMessage,
    };
  }, [
    data,
    canUsePack,
    canUseTopic,
    packOwnership,
    saveNickname,
    purchasePack,
    activateSubscription,
    restorePurchases,
    resetSandbox,
    expireSubscription,
    saveCustomTopic,
    deleteCustomTopic,
    recordRoundResult,
    resetStats,
    clearStoreMessage,
  ]);

  return createElement(AppStoreContext.Provider, { value }, children);
}

export function useAppStore(): AppStoreValue {
  const value = useContext(AppStoreContext);
  if (!value) throw new Error('useAppStore doit être utilisé dans <AppStoreProvider>.');
  return value;
}
