import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import { AppState, Platform } from 'react-native';
import { roundOutcomeFor } from '../logic/gameRules';
import {
  triggerFailureHaptic,
  triggerNewWordHaptic,
  triggerRoundEndHaptic,
  triggerSuccessHaptic,
  type RoundEndOutcome,
} from '../services/hapticsService';
import { createRoomTransport, getRealtimeKind } from '../services/realtime';
import { RoomEngine, type IncomingAccusation, type RoomViewState } from '../services/roomEngine';
import { createRoomPersistence } from '../services/supabase';
import type {
  ActionResult,
  EscalationIntervalSec,
  ForbiddenWord,
  GameMode,
  GameVariant,
  GuessFeedback,
  PlacerDurationSec,
  PlacerGoal,
  PlacerMission,
  Player,
  RoomSettings,
  RoundResult,
  RoundState,
  TopicChoice,
} from '../types/game';
import { useAppStore } from './useAppStore';

/** Fenêtre pendant laquelle un résultat reçu est considéré comme "en direct" (haptique de fin). */
const LIVE_RESULT_WINDOW_MS = 15_000;

/**
 * Sur le web, les onglets d'un même navigateur partagent le profil (localStorage) : un suffixe propre
 * à chaque onglet leur donne une identité de joueur distincte. Sur mobile, l'identifiant reste stable
 * pour permettre de rejoindre à nouveau son salon après un redémarrage de l'application.
 */
const SESSION_ID_SUFFIX = Platform.OS === 'web' ? `-tab${Math.random().toString(36).slice(2, 8)}` : '';

export interface RoomContextValue extends RoomViewState {
  isActive: boolean;
  isHost: boolean;
  me: Player | null;
  players: Player[];
  round: RoundState | null;
  isParticipant: boolean;
  /** Autres participants de la manche en cours (ou autres joueurs du salon hors manche). */
  opponents: Player[];
  /** Mots interdits visibles (mode Interdits) ou mot à placer (mode « Mot à placer ») du joueur local. */
  myWords: ForbiddenWord[];
  /** Mode « Mot à placer » : compteur secret et statut « grillé » du joueur local. */
  myMission: PlacerMission | null;
  activeAccusation: IncomingAccusation | null;
  currentFeedback: GuessFeedback | null;
  lastResult: RoundResult | null;
  hostNow(): number;
  playerName(playerId: string | null): string;

  createRoom(): Promise<ActionResult>;
  joinRoom(code: string): Promise<ActionResult>;
  leaveRoom(): Promise<void>;
  resetIfInactive(): void;
  setVariant(variant: GameVariant): ActionResult;
  setMode(mode: GameMode): ActionResult;
  setEscalationInterval(seconds: EscalationIntervalSec): ActionResult;
  setPlacerGoal(goal: PlacerGoal): ActionResult;
  setPlacerDuration(seconds: PlacerDurationSec): ActionResult;
  setTopicChoice(choice: TopicChoice): ActionResult;
  addBot(): ActionResult;
  removePlayer(playerId: string): ActionResult;
  startRound(): ActionResult;
  /** Le joueur local déclare avoir prononcé un de ses mots interdits. */
  reportForbiddenWord(word: string | null): Promise<ActionResult>;
  /** Accuse un adversaire d'avoir prononcé un mot interdit (il confirme ou conteste). */
  accusePlayer(targetId: string, heardWord: string | null): Promise<ActionResult>;
  respondToAccusation(accept: boolean, word: string | null): Promise<ActionResult>;
  /** « J'ai deviné son mot ! » : point bonus d'observation si le mot est bien dans sa liste affichée. */
  declareGuess(targetId: string, word: string): Promise<ActionResult>;
  /** Mode « Mot à placer » : +1 quand le joueur a placé son mot, −1 pour corriger. */
  placeWord(delta: 1 | -1): Promise<ActionResult>;
  endRoundAsDraw(): ActionResult;
  returnToLobby(): ActionResult;
  dismissNotice(noticeId: string): void;
}

const RoomContext = createContext<RoomContextValue | null>(null);

function computeOutcome(result: RoundResult, selfId: string): RoundEndOutcome {
  const outcome = roundOutcomeFor(result, selfId);
  return outcome === 'lost' ? 'defeat' : outcome === 'won' ? 'victory' : 'draw';
}

export function RoomProvider({ children }: { children: ReactNode }): ReactElement {
  const app = useAppStore();
  const [engine] = useState(
    () =>
      new RoomEngine({
        createTransport: createRoomTransport,
        persistence: createRoomPersistence(),
        transportKind: getRealtimeKind(),
        onDiagnostic: (message) => {
          if (__DEV__) console.warn('[salon]', message);
        },
      }),
  );
  const state = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);
  const { canUseTopic, recordRoundResult, profile } = app;

  useEffect(() => {
    engine.setTopicGate((topic) => canUseTopic(topic));
  }, [engine, canUseTopic]);

  useEffect(() => () => engine.dispose(), [engine]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') engine.handleAppForeground();
    });
    return () => subscription.remove();
  }, [engine]);

  // ─── Données dérivées ─────────────────────────────────────────────────────────
  const room = state.room;
  const selfId = state.selfId;
  const players = useMemo(() => room?.players ?? [], [room]);
  const round = room?.phase === 'playing' ? room.round : null;
  const me = players.find((player) => player.id === selfId) ?? null;
  const isParticipant = round !== null && selfId !== null && round.participantIds.includes(selfId);
  const myWords = useMemo(
    () => (round && state.myHand && state.myHand.roundId === round.roundId ? state.myHand.words : []),
    [round, state.myHand],
  );
  const myMission =
    round && state.myHand && state.myHand.roundId === round.roundId ? state.myHand.mission : null;
  const opponents = useMemo(
    () =>
      round
        ? players.filter((player) => player.id !== selfId && round.participantIds.includes(player.id))
        : players.filter((player) => player.id !== selfId),
    [players, round, selfId],
  );
  const activeAccusation =
    state.incomingAccusation &&
    round?.pendingAccusation?.id === state.incomingAccusation.accusation.id &&
    round.pendingAccusation.targetId === selfId
      ? state.incomingAccusation
      : null;
  const currentFeedback =
    state.lastGuessFeedback && round?.roundId === state.lastGuessFeedback.roundId
      ? state.lastGuessFeedback
      : null;
  const lastResult = room?.lastResult ?? null;

  // ─── Haptique et statistiques pilotées par l'état ─────────────────────────────
  const wordTracker = useRef<{ roundId: string | null; count: number }>({ roundId: null, count: 0 });
  useEffect(() => {
    const roundId = round?.roundId ?? null;
    const tracker = wordTracker.current;
    if (roundId !== null && tracker.roundId === roundId && myWords.length > tracker.count) {
      triggerNewWordHaptic();
    }
    wordTracker.current = { roundId, count: myWords.length };
  }, [round?.roundId, myWords.length]);

  const { clockOffsetMs } = state;
  const handledResultId = useRef<string | null>(null);
  useEffect(() => {
    if (!lastResult || !selfId || handledResultId.current === lastResult.roundId) return;
    handledResultId.current = lastResult.roundId;
    recordRoundResult(lastResult, selfId);
    const isLive = Date.now() + clockOffsetMs - lastResult.endedAt < LIVE_RESULT_WINDOW_MS;
    if (isLive && lastResult.participantIds.includes(selfId)) {
      triggerRoundEndHaptic(computeOutcome(lastResult, selfId));
    }
  }, [lastResult, selfId, recordRoundResult, clockOffsetMs]);

  const handledFeedbackKey = useRef<string | null>(null);
  useEffect(() => {
    if (!currentFeedback) return;
    const key = `${currentFeedback.roundId}:${currentFeedback.word}:${currentFeedback.errorsLeft}:${currentFeedback.outcome}`;
    if (handledFeedbackKey.current === key) return;
    handledFeedbackKey.current = key;
    if (currentFeedback.outcome === 'correct') triggerSuccessHaptic();
    else if (currentFeedback.outcome === 'wrong') triggerFailureHaptic();
  }, [currentFeedback]);

  const accusationId = activeAccusation?.accusation.id ?? null;
  useEffect(() => {
    if (accusationId) triggerNewWordHaptic();
  }, [accusationId]);

  // ─── Actions ──────────────────────────────────────────────────────────────────
  const createRoom = useCallback(async (): Promise<ActionResult> => {
    if (!profile) return { ok: false, error: "Choisis d'abord un pseudo." };
    return engine.createRoom({ playerId: profile.playerId + SESSION_ID_SUFFIX, nickname: profile.nickname });
  }, [engine, profile]);

  const joinRoom = useCallback(
    async (code: string): Promise<ActionResult> => {
      if (!profile) return { ok: false, error: "Choisis d'abord un pseudo." };
      return engine.joinRoom(code, { playerId: profile.playerId + SESSION_ID_SUFFIX, nickname: profile.nickname });
    },
    [engine, profile],
  );

  const dismissNotice = useCallback((noticeId: string) => engine.dismissNotice(noticeId), [engine]);

  const updateSettings = useCallback(
    (patch: Partial<RoomSettings>): ActionResult => engine.updateSettings(patch),
    [engine],
  );

  const value = useMemo<RoomContextValue>(
    () => ({
      ...state,
      isActive: state.status === 'connecting' || state.status === 'connected' || state.status === 'reconnecting',
      isHost: state.role === 'host',
      me,
      players,
      round,
      isParticipant,
      opponents,
      myWords,
      myMission,
      activeAccusation,
      currentFeedback,
      lastResult,
      hostNow: () => Date.now() + state.clockOffsetMs,
      playerName: (playerId) => {
        if (!playerId) return '—';
        return (
          players.find((player) => player.id === playerId)?.nickname ??
          lastResult?.hands.find((hand) => hand.playerId === playerId)?.nickname ??
          room?.standings.find((standing) => standing.playerId === playerId)?.nickname ??
          'Joueur parti'
        );
      },
      createRoom,
      joinRoom,
      leaveRoom: () => engine.leaveRoom(),
      resetIfInactive: () => engine.resetIfInactive(),
      setVariant: (variant) => updateSettings({ variant }),
      setMode: (mode) => updateSettings({ mode }),
      setEscalationInterval: (seconds) => updateSettings({ escalationIntervalSec: seconds }),
      setPlacerGoal: (placerGoal) => updateSettings({ placerGoal }),
      setPlacerDuration: (placerDurationSec) => updateSettings({ placerDurationSec }),
      setTopicChoice: (topicChoice) => updateSettings({ topicChoice }),
      addBot: () => engine.addBot(),
      removePlayer: (playerId) => engine.removePlayer(playerId),
      startRound: () => engine.startRound(),
      reportForbiddenWord: (word) =>
        engine.submitAction((roundId) => ({ type: 'report_self', roundId, word })),
      accusePlayer: (targetId, heardWord) =>
        engine.submitAction((roundId) => ({ type: 'accuse', roundId, targetId, word: heardWord })),
      respondToAccusation: (accept, word) => {
        const accusation = state.incomingAccusation?.accusation;
        if (!accusation) return Promise.resolve({ ok: false, error: 'Aucune accusation en attente.' });
        return engine.submitAction((roundId) => ({
          type: 'accusation_response',
          roundId,
          accusationId: accusation.id,
          accept,
          word,
        }));
      },
      declareGuess: (targetId, word) =>
        engine.submitAction((roundId) => ({ type: 'guess', roundId, targetId, word })),
      placeWord: (delta) => engine.submitAction((roundId) => ({ type: 'place', roundId, delta })),
      endRoundAsDraw: () => engine.endRoundAsHost(),
      returnToLobby: () => engine.returnToLobby(),
      dismissNotice,
    }),
    [
      state,
      me,
      players,
      round,
      isParticipant,
      opponents,
      myWords,
      myMission,
      activeAccusation,
      currentFeedback,
      lastResult,
      room,
      createRoom,
      joinRoom,
      updateSettings,
      dismissNotice,
      engine,
    ],
  );

  return createElement(RoomContext.Provider, { value }, children);
}

export function useLesInterditsRoom(): RoomContextValue {
  const value = useContext(RoomContext);
  if (!value) throw new Error('useLesInterditsRoom doit être utilisé dans <RoomProvider>.');
  return value;
}
