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
  triggerAlertHaptic,
  triggerFailureHaptic,
  triggerRoundEndHaptic,
  triggerSuccessHaptic,
  type RoundEndOutcome,
} from '../services/hapticsService';
import { createRoomTransport, getRealtimeKind } from '../services/realtime';
import { RoomEngine, type RoomViewState } from '../services/roomEngine';
import { createRoomPersistence } from '../services/supabase';
import type {
  ActionResult,
  GameMode,
  GuessFeedback,
  PlacerGoal,
  PlacerMission,
  Player,
  RoomSettings,
  RoundDurationSec,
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
  /** Mot secret du joueur local pour la manche en cours. */
  myWord: string | null;
  /** Compteur secret et statut « grillé » du joueur local. */
  myMission: PlacerMission | null;
  currentFeedback: GuessFeedback | null;
  lastResult: RoundResult | null;
  hostNow(): number;
  playerName(playerId: string | null): string;

  createRoom(): Promise<ActionResult>;
  joinRoom(code: string): Promise<ActionResult>;
  leaveRoom(): Promise<void>;
  resetIfInactive(): void;
  setMode(mode: GameMode): ActionResult;
  setGoal(goal: PlacerGoal): ActionResult;
  setDuration(seconds: RoundDurationSec): ActionResult;
  setTopicChoice(choice: TopicChoice): ActionResult;
  addBot(): ActionResult;
  removePlayer(playerId: string): ActionResult;
  startRound(): ActionResult;
  /** « Je l'ai grillé ! » : deviner le mot d'un adversaire le grille et rapporte des points. */
  declareGuess(targetId: string, word: string): Promise<ActionResult>;
  /** +1 quand le joueur a placé son mot, −1 pour corriger. */
  placeWord(delta: 1 | -1): Promise<ActionResult>;
  /** L'hôte arrête la manche : les missions sont comptées telles quelles. */
  endRoundNow(): ActionResult;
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
  const myHand = round && state.myHand && state.myHand.roundId === round.roundId ? state.myHand : null;
  const myWord = myHand?.word ?? null;
  const myCount = myHand?.count ?? null;
  const myCaughtBy = myHand?.caughtBy ?? null;
  const myMission = useMemo<PlacerMission | null>(
    () => (myCount === null ? null : { count: myCount, caughtBy: myCaughtBy }),
    [myCount, myCaughtBy],
  );
  const opponents = useMemo(
    () =>
      round
        ? players.filter((player) => player.id !== selfId && round.participantIds.includes(player.id))
        : players.filter((player) => player.id !== selfId),
    [players, round, selfId],
  );
  const currentFeedback =
    state.lastGuessFeedback && round?.roundId === state.lastGuessFeedback.roundId
      ? state.lastGuessFeedback
      : null;
  const lastResult = room?.lastResult ?? null;

  // ─── Haptique et statistiques pilotées par l'état ─────────────────────────────
  // Vibration à la réception du mot secret, puis si le joueur se fait griller.
  const wordRoundId = myWord !== null ? (round?.roundId ?? null) : null;
  useEffect(() => {
    if (wordRoundId) triggerAlertHaptic();
  }, [wordRoundId]);
  const caughtKey = myCaughtBy && round ? `${round.roundId}:${myCaughtBy}` : null;
  useEffect(() => {
    if (caughtKey) triggerFailureHaptic();
  }, [caughtKey]);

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
      myWord,
      myMission,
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
      setMode: (mode) => updateSettings({ mode }),
      setGoal: (goal) => updateSettings({ goal }),
      setDuration: (durationSec) => updateSettings({ durationSec }),
      setTopicChoice: (topicChoice) => updateSettings({ topicChoice }),
      addBot: () => engine.addBot(),
      removePlayer: (playerId) => engine.removePlayer(playerId),
      startRound: () => engine.startRound(),
      declareGuess: (targetId, word) =>
        engine.submitAction((roundId) => ({ type: 'guess', roundId, targetId, word })),
      placeWord: (delta) => engine.submitAction((roundId) => ({ type: 'place', roundId, delta })),
      endRoundNow: () => engine.endRoundAsHost(),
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
      myWord,
      myMission,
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
