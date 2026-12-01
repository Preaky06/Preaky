import { GAME_RULES } from '../constants/game';
import { PLACER_WORDS } from '../data/placerWords';
import { getTopicById, TOPICS } from '../data/topics';
import {
  computeNextWordAt,
  computePlacerPoints,
  computeRevealedCount,
  computeRoundEndsAt,
  computeRoundPoints,
  dealForbiddenWords,
  dealPlacerWords,
  generateRoomCode,
  interditsOutcomes,
  isPlacerMissionSuccess,
  normalizeRoomCode,
  pickOne,
  placerOutcomes,
  randomId,
  sanitizeNickname,
  toPublicTopic,
  updateStandings,
  wordsMatch,
} from '../logic/gameRules';
import type {
  ActionResult,
  EscalationIntervalSec,
  GameVariant,
  GuessFeedback,
  GuessOutcome,
  NoticeTone,
  PendingAccusation,
  PlacerGoal,
  PlacerMission,
  Player,
  PlayerStanding,
  PrivateHand,
  PublicRoomSettings,
  PublicRoomState,
  RevealedHand,
  RoomNotice,
  RoomPhase,
  RoomSettings,
  RoundEndReason,
  RoundResult,
  RoundState,
  Topic,
} from '../types/game';
import {
  PROTOCOL_VERSION,
  type ClientAction,
  type PresenceMember,
  type WireEnvelope,
  type WireMessage,
} from '../types/protocol';
import type { RoomTransport, RoomTransportFactory, TransportKind, TransportStatus } from './realtime';
import type { PersistOutcome, RoomPersistence } from './supabase';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error' | 'closed';
export type RoomRole = 'host' | 'guest';

export interface IncomingAccusation {
  accusation: PendingAccusation;
  claimedWord: string | null;
}

export interface RoomViewState {
  status: ConnectionStatus;
  role: RoomRole | null;
  transportKind: TransportKind;
  code: string | null;
  selfId: string | null;
  error: string | null;
  closedReason: string | null;
  room: PublicRoomState | null;
  /** Réglages complets (avec le sujet personnalisé) : uniquement côté hôte. */
  hostSettings: RoomSettings | null;
  myHand: PrivateHand | null;
  incomingAccusation: IncomingAccusation | null;
  lastGuessFeedback: GuessFeedback | null;
  notices: RoomNotice[];
  hostOnline: boolean;
  /** hostNow - Date.now() local, pour aligner les comptes à rebours sur l'horloge de l'hôte. */
  clockOffsetMs: number;
  persistenceWarning: string | null;
}

export interface RoomIdentity {
  playerId: string;
  nickname: string;
}

export type TopicGate = (topic: Topic) => boolean;

export interface RoomEngineDeps {
  createTransport: RoomTransportFactory;
  persistence: RoomPersistence;
  transportKind: TransportKind;
  /** Journal de diagnostic (erreurs réseau non bloquantes). */
  onDiagnostic?: (message: string) => void;
}

const PRESENCE_SETTLE_MS = 900;
const JOIN_TIMEOUT_MS = 8_000;
const HELLO_RETRY_MS = 2_000;
const HOST_LOST_TIMEOUT_MS = 45_000;
const HOST_TICK_MS = 250;
const HOST_HEARTBEAT_MS = 4_000;
const BOT_TICK_MS = 1_000;
const MAX_NOTICES = 6;
const MAX_CREATE_ATTEMPTS = 5;
const ACCUSATION_COOLDOWN_MS = 10_000;
/** Délai avant qu'un invité redemande sa liste si elle est en retard sur l'état public. */
const HAND_RESYNC_DELAY_MS = 1_500;

const BOT_NAMES = ['Camille', 'Hugo', 'Inès', 'Malik', 'Zoé', 'Léon'];
/** Probabilité par seconde et par mot actif qu'un joueur simulé craque. */
const BOT_SLIP_PER_WORD_PER_SEC = 0.006;
const BOT_GUESS_PER_SEC = 0.02;
/** Part de devinettes justes : simule un observateur attentif. */
const BOT_GUESS_ACCURACY = 0.3;
const BOT_ACCEPT_ACCUSATION = 0.5;
/** Mode « Mot à placer » : probabilité par seconde qu'un joueur simulé place son mot ou grille quelqu'un. */
const BOT_PLACE_PER_SEC = 0.04;
const BOT_PLACER_GUESS_PER_SEC = 0.012;

const LOCAL_JOIN_HINT =
  "Salon introuvable. En mode local (Supabase non configuré), on ne peut rejoindre qu'un salon ouvert dans un autre onglet du même navigateur. Configure Supabase pour jouer entre téléphones.";

interface HostPendingAccusation extends PendingAccusation {
  claimedWord: string | null;
  botRespondAt: number | null;
}

interface HostRound {
  id: string;
  number: number;
  topic: Topic;
  participantIds: string[];
  starterId: string;
  startedAt: number;
  intervalSec: EscalationIntervalSec;
  intervalMs: number;
  maxWords: number;
  endsAt: number;
  hands: Map<string, string[]>;
  revealedCount: number;
  /** Pour chaque joueur ciblé : liste des découvreurs, par index de mot. */
  foundBy: Map<string, string[][]>;
  wordsFoundBy: Map<string, number>;
  guessErrorsLeft: Map<string, number>;
  pending: HostPendingAccusation | null;
  accusationCooldownUntil: Map<string, number>;
  lowPlayersSince: number | null;
  variant: GameVariant;
  /** Mode « Mot à placer » : objectif, compteurs secrets et nombre de joueurs grillés par chacun. */
  placerGoal: PlacerGoal | null;
  missions: Map<string, PlacerMission>;
  catchesBy: Map<string, number>;
}

interface HostRuntime {
  roomDbId: string | null;
  settings: RoomSettings;
  players: Map<string, Player>;
  disconnectedSince: Map<string, number>;
  phase: RoomPhase;
  round: HostRound | null;
  lastResult: RoundResult | null;
  standings: PlayerStanding[];
  version: number;
  roundCounter: number;
  playedTopicIds: Set<string>;
  tickTimer: ReturnType<typeof setInterval> | null;
  lastPublishAt: number;
  lastBotTickAt: number;
}

interface JoinWaiter {
  resolve(result: ActionResult): void;
  retry: ReturnType<typeof setInterval>;
  timeout: ReturnType<typeof setTimeout>;
}

const OK: ActionResult = { ok: true };

function fail(error: string): ActionResult {
  return { ok: false, error };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createInitialState(transportKind: TransportKind): RoomViewState {
  return {
    status: 'idle',
    role: null,
    transportKind,
    code: null,
    selfId: null,
    error: null,
    closedReason: null,
    room: null,
    hostSettings: null,
    myHand: null,
    incomingAccusation: null,
    lastGuessFeedback: null,
    notices: [],
    hostOnline: true,
    clockOffsetMs: 0,
    persistenceWarning: null,
  };
}

function toPublicSettings(settings: RoomSettings): PublicRoomSettings {
  const choice = settings.topicChoice;
  const common = {
    variant: settings.variant,
    mode: settings.mode,
    escalationIntervalSec: settings.escalationIntervalSec,
    placerGoal: settings.placerGoal,
    placerDurationSec: settings.placerDurationSec,
  };
  if (choice.kind === 'random') return { ...common, topicChoice: choice };
  const topic = choice.kind === 'fixed' ? getTopicById(choice.topicId) : choice.topic;
  return {
    ...common,
    topicChoice: {
      kind: choice.kind,
      title: topic?.title ?? 'Sujet introuvable',
      difficulty: topic?.difficulty ?? 'moyen',
    },
  };
}

/**
 * Moteur d'un salon "Les Interdits", indépendant de React.
 * L'appareil hôte fait autorité : distribution asymétrique des mots, escalade temporelle,
 * arbitrage des accusations et des devinettes, calcul des scores. Les invités reçoivent l'état
 * public et uniquement leur propre liste de mots.
 */
export class RoomEngine {
  private state: RoomViewState;
  private readonly listeners = new Set<() => void>();
  private transport: RoomTransport | null = null;
  private sessionToken = 0;
  private identity: RoomIdentity | null = null;
  private topicGate: TopicGate = () => false;
  private host: HostRuntime | null = null;
  private presence: PresenceMember[] = [];
  private joinWaiter: JoinWaiter | null = null;
  private hostLostTimer: ReturnType<typeof setTimeout> | null = null;
  private handResyncTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: RoomEngineDeps) {
    this.state = createInitialState(deps.transportKind);
  }

  // ─── Abonnement React (useSyncExternalStore) ───────────────────────────────────

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): RoomViewState => this.state;

  setTopicGate(gate: TopicGate): void {
    this.topicGate = gate;
  }

  private setState(patch: Partial<RoomViewState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  private isActive(): boolean {
    const { status } = this.state;
    return status === 'connecting' || status === 'connected' || status === 'reconnecting';
  }

  // ─── Cycle de vie ──────────────────────────────────────────────────────────────

  async createRoom(identity: RoomIdentity): Promise<ActionResult> {
    if (this.isActive()) return fail("Tu es déjà dans un salon : quitte-le avant d'en créer un autre.");
    const token = this.beginSession(identity, 'host');
    const settings: RoomSettings = {
      variant: GAME_RULES.defaultVariant,
      mode: 'duel_1v1',
      escalationIntervalSec: GAME_RULES.defaultEscalationIntervalSec,
      placerGoal: GAME_RULES.defaultPlacerGoal,
      placerDurationSec: GAME_RULES.defaultPlacerDurationSec,
      topicChoice: { kind: 'random' },
    };

    for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt += 1) {
      const code = generateRoomCode();
      const registration = await this.deps.persistence.registerRoom({
        code,
        hostPlayerId: identity.playerId,
        hostNickname: identity.nickname,
        mode: settings.mode,
        escalationIntervalSec: settings.escalationIntervalSec,
        maxWordsPerPlayer: GAME_RULES.maxWordsPerPlayer,
      });
      if (token !== this.sessionToken) return fail('Création du salon annulée.');
      if (!registration.ok && registration.conflict) continue;
      const roomDbId = registration.ok ? registration.roomDbId : null;
      const persistenceWarning = registration.ok ? null : registration.message;

      this.setState({ code });
      const opened = await this.openTransport(code, identity, true, token);
      if (token !== this.sessionToken) return fail('Création du salon annulée.');
      if (!opened.ok) {
        if (roomDbId) void this.deps.persistence.closeRoom(roomDbId);
        return this.failSession(token, opened.error);
      }

      await wait(PRESENCE_SETTLE_MS);
      if (token !== this.sessionToken) return fail('Création du salon annulée.');
      const collision = this.presence.some(
        (member) => member.isHost && member.playerId !== identity.playerId,
      );
      if (collision) {
        await this.closeTransport();
        if (roomDbId) void this.deps.persistence.closeRoom(roomDbId);
        continue;
      }

      const now = Date.now();
      this.host = {
        roomDbId,
        settings,
        players: new Map([
          [
            identity.playerId,
            {
              id: identity.playerId,
              nickname: identity.nickname,
              isHost: true,
              isBot: false,
              connected: true,
              joinedAt: now,
            },
          ],
        ]),
        disconnectedSince: new Map(),
        phase: 'lobby',
        round: null,
        lastResult: null,
        standings: [],
        version: 0,
        roundCounter: 0,
        playedTopicIds: new Set(),
        tickTimer: setInterval(this.hostTick, HOST_TICK_MS),
        lastPublishAt: 0,
        lastBotTickAt: 0,
      };
      this.setState({
        status: 'connected',
        hostSettings: settings,
        hostOnline: true,
        persistenceWarning,
      });
      this.hostApplyPresence(this.presence);
      this.publishState();
      this.persistPlayers();
      return OK;
    }
    return this.failSession(token, 'Impossible de trouver un code de salon libre. Réessaie dans un instant.');
  }

  async joinRoom(rawCode: string, identity: RoomIdentity): Promise<ActionResult> {
    if (this.isActive()) return fail('Tu es déjà dans un salon.');
    const code = normalizeRoomCode(rawCode);
    if (!code) return fail('Code invalide. Format attendu : MR-XXX (3 caractères après MR-).');
    const token = this.beginSession(identity, 'guest');
    this.setState({ code });
    const opened = await this.openTransport(code, identity, false, token);
    if (token !== this.sessionToken) return fail('Connexion annulée.');
    if (!opened.ok) return this.failSession(token, opened.error);

    return new Promise<ActionResult>((resolve) => {
      const sayHello = () => {
        void this.send({ type: 'hello', nickname: identity.nickname });
      };
      sayHello();
      this.joinWaiter = {
        resolve,
        retry: setInterval(sayHello, HELLO_RETRY_MS),
        timeout: setTimeout(() => {
          this.settleJoin(
            fail(
              this.deps.transportKind === 'local'
                ? LOCAL_JOIN_HINT
                : "Salon introuvable. Vérifie le code et que l'hôte a bien l'application ouverte.",
            ),
          );
        }, JOIN_TIMEOUT_MS),
      };
    });
  }

  async leaveRoom(): Promise<void> {
    const host = this.host;
    if (host) {
      await this.send({ type: 'room_closed', reason: "L'hôte a fermé le salon." });
      if (host.roomDbId) void this.deps.persistence.closeRoom(host.roomDbId);
    } else if (this.state.role === 'guest' && this.state.status === 'connected') {
      await this.send({ type: 'leave' });
    }
    this.sessionToken += 1;
    await this.teardown();
    this.state = createInitialState(this.deps.transportKind);
    this.listeners.forEach((listener) => listener());
  }

  /** Remet le moteur au repos après une erreur ou une fermeture déjà affichée. */
  resetIfInactive(): void {
    if (this.isActive() || this.state.status === 'idle') return;
    this.state = createInitialState(this.deps.transportKind);
    this.listeners.forEach((listener) => listener());
  }

  dispose(): void {
    void this.leaveRoom();
    this.listeners.clear();
  }

  /** Au retour au premier plan : resynchronisation complète. */
  handleAppForeground(): void {
    if (this.state.status !== 'connected' && this.state.status !== 'reconnecting') return;
    if (this.host) {
      this.hostTick();
      this.publishState();
      this.sendAllHands();
    } else if (this.identity) {
      void this.send({ type: 'hello', nickname: this.identity.nickname });
    }
  }

  private beginSession(identity: RoomIdentity, role: RoomRole): number {
    this.sessionToken += 1;
    this.identity = identity;
    this.state = {
      ...createInitialState(this.deps.transportKind),
      status: 'connecting',
      role,
      selfId: identity.playerId,
    };
    this.listeners.forEach((listener) => listener());
    return this.sessionToken;
  }

  private async openTransport(
    code: string,
    identity: RoomIdentity,
    isHost: boolean,
    token: number,
  ): Promise<ActionResult> {
    const transport = this.deps.createTransport({
      roomCode: code,
      self: { playerId: identity.playerId, nickname: identity.nickname, isHost, onlineAt: Date.now() },
      handlers: {
        onMessage: (envelope) => {
          if (token === this.sessionToken) this.handleEnvelope(envelope);
        },
        onPresence: (members) => {
          if (token === this.sessionToken) this.handlePresence(members);
        },
        onStatus: (status, detail) => {
          if (token === this.sessionToken) this.handleTransportStatus(status, detail);
        },
      },
    });
    this.transport = transport;
    try {
      await transport.connect();
      return OK;
    } catch (error) {
      if (this.transport === transport) this.transport = null;
      return fail(errorMessage(error));
    }
  }

  private async closeTransport(): Promise<void> {
    const transport = this.transport;
    this.transport = null;
    this.presence = [];
    if (!transport) return;
    try {
      await transport.close();
    } catch (error) {
      this.deps.onDiagnostic?.(`fermeture du transport : ${errorMessage(error)}`);
    }
  }

  private async teardown(): Promise<void> {
    if (this.joinWaiter) {
      const waiter = this.joinWaiter;
      this.joinWaiter = null;
      clearInterval(waiter.retry);
      clearTimeout(waiter.timeout);
      waiter.resolve(fail('Connexion annulée.'));
    }
    if (this.hostLostTimer) {
      clearTimeout(this.hostLostTimer);
      this.hostLostTimer = null;
    }
    if (this.handResyncTimer) {
      clearTimeout(this.handResyncTimer);
      this.handResyncTimer = null;
    }
    if (this.host?.tickTimer) clearInterval(this.host.tickTimer);
    this.host = null;
    await this.closeTransport();
  }

  private async failSession(token: number, error: string): Promise<ActionResult> {
    if (token !== this.sessionToken) return fail(error);
    this.sessionToken += 1;
    await this.teardown();
    this.setState({ ...createInitialState(this.deps.transportKind), status: 'error', error });
    return fail(error);
  }

  private closeWithReason(reason: string): void {
    this.sessionToken += 1;
    void this.teardown();
    this.setState({
      status: 'closed',
      closedReason: reason,
      room: null,
      hostSettings: null,
      myHand: null,
      incomingAccusation: null,
    });
  }

  private settleJoin(result: ActionResult): void {
    const waiter = this.joinWaiter;
    if (!waiter) return;
    this.joinWaiter = null;
    clearInterval(waiter.retry);
    clearTimeout(waiter.timeout);
    if (result.ok) {
      waiter.resolve(result);
      return;
    }
    void this.failSession(this.sessionToken, result.error).then(() => waiter.resolve(result));
  }

  // ─── Réception réseau ──────────────────────────────────────────────────────────

  private handleEnvelope(envelope: WireEnvelope): void {
    const { code, selfId } = this.state;
    if (!code || envelope.room !== code || envelope.from === selfId) return;
    if (this.host) this.handleHostInbound(envelope);
    else this.handleGuestInbound(envelope);
  }

  private handleHostInbound({ from, msg }: WireEnvelope): void {
    switch (msg.type) {
      case 'hello':
        this.onHello(from, msg.nickname);
        return;
      case 'leave':
        this.onGuestLeave(from);
        return;
      case 'action': {
        const result = this.processAction(from, msg.action);
        if (!result.ok) this.sendNotice(from, 'warning', result.error);
        return;
      }
      default:
        return;
    }
  }

  private handleGuestInbound({ from, msg }: WireEnvelope): void {
    const { selfId } = this.state;
    const hostId = this.state.room?.hostId ?? null;
    if (msg.type === 'room_state') {
      if (msg.state.hostId !== from || (hostId !== null && hostId !== from)) return;
      this.applyRoomState(msg.state);
      return;
    }
    if (msg.type === 'join_rejected') {
      if (msg.to !== selfId) return;
      const reason =
        msg.reason === 'room_full'
          ? 'Salon complet (6 joueurs maximum).'
          : "L'hôte t'a retiré du salon.";
      if (this.joinWaiter) this.settleJoin(fail(reason));
      else this.closeWithReason(reason);
      return;
    }
    if (hostId === null || from !== hostId) return;
    switch (msg.type) {
      case 'private_hand':
        if (msg.to === selfId && msg.hand.playerId === selfId) this.setState({ myHand: msg.hand });
        return;
      case 'accusation_prompt':
        if (msg.to === selfId) {
          this.setState({ incomingAccusation: { accusation: msg.accusation, claimedWord: msg.claimedWord } });
        }
        return;
      case 'guess_feedback':
        if (msg.to === selfId) this.setState({ lastGuessFeedback: msg.feedback });
        return;
      case 'notice':
        if (msg.to === null || msg.to === selfId) this.pushNotice(msg.tone, msg.message);
        return;
      case 'room_closed':
        this.closeWithReason(msg.reason);
        return;
      default:
        return;
    }
  }

  private applyRoomState(state: PublicRoomState): void {
    const current = this.state.room;
    if (current && state.version <= current.version) return;
    this.setState({ room: state, clockOffsetMs: state.hostNow - Date.now() });
    if (this.joinWaiter) {
      this.setState({ status: 'connected' });
      this.settleJoin(OK);
    }
    this.evaluateHostPresence();
    this.scheduleHandResync();
  }

  private isHandStale(): boolean {
    const { room, myHand, selfId } = this.state;
    const round = room?.phase === 'playing' ? room.round : null;
    if (!round || !selfId || !round.participantIds.includes(selfId)) return false;
    return !myHand || myHand.roundId !== round.roundId || myHand.words.length < round.revealedCount;
  }

  /**
   * Les messages Broadcast ne sont pas garantis (limitation de débit, réseau mobile) : si la liste privée
   * n'a pas rattrapé l'état public après un court délai, l'invité la redemande à l'hôte.
   */
  private scheduleHandResync(): void {
    if (this.handResyncTimer || !this.isHandStale()) return;
    this.handResyncTimer = setTimeout(() => {
      this.handResyncTimer = null;
      if (this.isHandStale() && this.identity) {
        void this.send({ type: 'hello', nickname: this.identity.nickname });
      }
    }, HAND_RESYNC_DELAY_MS);
  }

  private handlePresence(members: PresenceMember[]): void {
    this.presence = members;
    if (this.host) this.hostApplyPresence(members);
    else this.evaluateHostPresence();
  }

  private evaluateHostPresence(): void {
    const room = this.state.room;
    if (!room || this.host) return;
    const hostPresent = this.presence.some((member) => member.playerId === room.hostId);
    if (hostPresent) {
      if (this.hostLostTimer) {
        clearTimeout(this.hostLostTimer);
        this.hostLostTimer = null;
      }
      if (!this.state.hostOnline) this.setState({ hostOnline: true });
      return;
    }
    if (this.state.hostOnline) this.setState({ hostOnline: false });
    if (!this.hostLostTimer) {
      this.hostLostTimer = setTimeout(() => {
        this.hostLostTimer = null;
        this.closeWithReason("Connexion perdue avec l'hôte : le salon est fermé.");
      }, HOST_LOST_TIMEOUT_MS);
    }
  }

  private handleTransportStatus(status: TransportStatus, detail: string | null): void {
    if (status === 'closed') {
      this.closeWithReason(`Connexion temps réel interrompue${detail ? ` (${detail})` : ''}.`);
      return;
    }
    if (status === 'reconnecting') {
      if (this.state.status === 'connected') this.setState({ status: 'reconnecting' });
      return;
    }
    if (this.state.status === 'reconnecting') this.setState({ status: 'connected' });
    if (this.host) {
      this.publishState();
      this.sendAllHands();
    } else if (this.identity) {
      void this.send({ type: 'hello', nickname: this.identity.nickname });
    }
  }

  // ─── Envoi ─────────────────────────────────────────────────────────────────────

  private async send(msg: WireMessage): Promise<boolean> {
    const { code, selfId } = this.state;
    const transport = this.transport;
    if (!transport || !code || !selfId) return false;
    try {
      await transport.send({ v: PROTOCOL_VERSION, room: code, from: selfId, sentAt: Date.now(), msg });
      return true;
    } catch (error) {
      this.deps.onDiagnostic?.(`envoi échoué (${msg.type}) : ${errorMessage(error)}`);
      return false;
    }
  }

  private pushNotice(tone: NoticeTone, message: string): void {
    const notice: RoomNotice = { id: randomId('notice'), tone, message, createdAt: Date.now() };
    this.setState({ notices: [...this.state.notices, notice].slice(-MAX_NOTICES) });
  }

  dismissNotice(id: string): void {
    this.setState({ notices: this.state.notices.filter((notice) => notice.id !== id) });
  }

  // ─── Hôte : diffusion ──────────────────────────────────────────────────────────

  /** Remet un message à un joueur : appliqué localement pour l'hôte, ignoré pour les joueurs simulés. */
  private deliver(to: string, msg: WireMessage): void {
    if (to === this.state.selfId) {
      this.applyLocalMessage(msg);
      return;
    }
    if (this.host?.players.get(to)?.isBot) return;
    void this.send(msg);
  }

  private applyLocalMessage(msg: WireMessage): void {
    switch (msg.type) {
      case 'private_hand':
        this.setState({ myHand: msg.hand });
        return;
      case 'accusation_prompt':
        this.setState({ incomingAccusation: { accusation: msg.accusation, claimedWord: msg.claimedWord } });
        return;
      case 'guess_feedback':
        this.setState({ lastGuessFeedback: msg.feedback });
        return;
      case 'notice':
        this.pushNotice(msg.tone, msg.message);
        return;
      default:
        return;
    }
  }

  private sendNotice(to: string, tone: NoticeTone, message: string): void {
    this.deliver(to, { type: 'notice', to, tone, message });
  }

  private broadcastNotice(tone: NoticeTone, message: string): void {
    this.pushNotice(tone, message);
    void this.send({ type: 'notice', to: null, tone, message });
  }

  private nicknameOf(playerId: string): string {
    return this.host?.players.get(playerId)?.nickname ?? 'Un joueur';
  }

  private publishState(): void {
    const host = this.host;
    const { code, selfId } = this.state;
    if (!host || !code || !selfId) return;
    host.version += 1;
    host.lastPublishAt = Date.now();
    const state: PublicRoomState = {
      code,
      hostId: selfId,
      version: host.version,
      hostNow: Date.now(),
      phase: host.phase,
      settings: toPublicSettings(host.settings),
      players: [...host.players.values()]
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map((player) => ({ ...player })),
      round: host.round ? this.buildRoundState(host.round) : null,
      lastResult: host.lastResult,
      standings: host.standings,
    };
    this.setState({ room: state, clockOffsetMs: 0, hostSettings: host.settings });
    void this.send({ type: 'room_state', state });
  }

  private buildRoundState(round: HostRound): RoundState {
    const foundCounts: Record<string, number> = {};
    for (const [targetId, perWord] of round.foundBy) {
      foundCounts[targetId] = perWord.filter((finders) => finders.length > 0).length;
    }
    return {
      roundId: round.id,
      roundNumber: round.number,
      topic: toPublicTopic(round.topic),
      participantIds: [...round.participantIds],
      starterId: round.starterId,
      startedAt: round.startedAt,
      intervalSec: round.intervalSec,
      maxWords: round.maxWords,
      revealedCount: round.revealedCount,
      nextWordAt: computeNextWordAt(round.startedAt, round.revealedCount, round.intervalMs, round.maxWords),
      endsAt: round.endsAt,
      guessErrorsLeft: Object.fromEntries(round.guessErrorsLeft),
      foundCounts,
      pendingAccusation: round.pending
        ? {
            id: round.pending.id,
            accuserId: round.pending.accuserId,
            targetId: round.pending.targetId,
            createdAt: round.pending.createdAt,
            expiresAt: round.pending.expiresAt,
          }
        : null,
      variant: round.variant,
      placer:
        round.variant === 'mot_a_placer' && round.placerGoal
          ? {
              goal: round.placerGoal,
              caughtBy: Object.fromEntries(
                [...round.missions].flatMap(([playerId, mission]) =>
                  mission.caughtBy ? [[playerId, mission.caughtBy]] : [],
                ),
              ),
            }
          : null,
    };
  }

  private buildHand(round: HostRound, playerId: string): PrivateHand {
    const words = round.hands.get(playerId) ?? [];
    const found = round.foundBy.get(playerId) ?? [];
    return {
      roundId: round.id,
      playerId,
      words: words.slice(0, round.revealedCount).map((word, index) => ({
        word,
        index,
        revealedAt: round.startedAt + index * round.intervalMs,
        foundBy: [...(found[index] ?? [])],
      })),
      mission: round.missions.get(playerId) ?? null,
    };
  }

  private sendHandTo(playerId: string): void {
    const round = this.host?.round;
    if (!round || !round.participantIds.includes(playerId)) return;
    this.deliver(playerId, { type: 'private_hand', to: playerId, hand: this.buildHand(round, playerId) });
  }

  private sendAllHands(): void {
    const round = this.host?.round;
    if (!round) return;
    round.participantIds.forEach((id) => this.sendHandTo(id));
  }

  private resendAccusationPrompt(playerId: string): void {
    const pending = this.host?.round?.pending;
    if (!pending || pending.targetId !== playerId) return;
    this.deliver(playerId, {
      type: 'accusation_prompt',
      to: playerId,
      accusation: {
        id: pending.id,
        accuserId: pending.accuserId,
        targetId: pending.targetId,
        createdAt: pending.createdAt,
        expiresAt: pending.expiresAt,
      },
      claimedWord: pending.claimedWord,
    });
  }

  private persist(task: (roomDbId: string) => Promise<PersistOutcome>): void {
    const roomDbId = this.host?.roomDbId;
    if (!roomDbId) return;
    task(roomDbId)
      .then((outcome) => {
        if (!outcome.ok) this.setState({ persistenceWarning: outcome.message });
      })
      .catch((error: unknown) => this.setState({ persistenceWarning: errorMessage(error) }));
  }

  private persistPlayers(): void {
    const host = this.host;
    if (!host) return;
    const players = [...host.players.values()];
    const standings = host.standings;
    this.persist((roomDbId) => this.deps.persistence.syncPlayers(roomDbId, players, standings));
  }

  // ─── Hôte : joueurs ────────────────────────────────────────────────────────────

  private uniqueNickname(nickname: string, playerId: string): string {
    const host = this.host;
    if (!host) return nickname;
    const taken = new Set(
      [...host.players.values()]
        .filter((player) => player.id !== playerId)
        .map((player) => player.nickname.toLowerCase()),
    );
    if (!taken.has(nickname.toLowerCase())) return nickname;
    for (let suffix = 2; suffix < 10; suffix += 1) {
      const candidate = `${nickname} ${suffix}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
    return `${nickname} ${playerId.slice(-3)}`;
  }

  private admitPlayer(playerId: string, rawNickname: string): boolean {
    const host = this.host;
    if (!host) return false;
    if (host.players.size >= GAME_RULES.maxPlayersInRoom) {
      void this.send({ type: 'join_rejected', to: playerId, reason: 'room_full' });
      return false;
    }
    const nickname = this.uniqueNickname(sanitizeNickname(rawNickname) || 'Joueur', playerId);
    host.players.set(playerId, {
      id: playerId,
      nickname,
      isHost: false,
      isBot: false,
      connected: true,
      joinedAt: Date.now(),
    });
    host.disconnectedSince.delete(playerId);
    this.broadcastNotice('info', `${nickname} a rejoint le salon.`);
    if (host.phase === 'playing') {
      this.sendNotice(playerId, 'info', 'Une manche est en cours : tu joueras à la suivante.');
    }
    return true;
  }

  private onHello(playerId: string, nickname: string): void {
    const host = this.host;
    if (!host) return;
    const existing = host.players.get(playerId);
    if (!existing) {
      if (!this.admitPlayer(playerId, nickname)) return;
    } else if (!existing.connected) {
      host.players.set(playerId, { ...existing, connected: true });
      host.disconnectedSince.delete(playerId);
    }
    this.publishState();
    this.sendHandTo(playerId);
    this.resendAccusationPrompt(playerId);
    this.persistPlayers();
  }

  private onGuestLeave(playerId: string): void {
    const host = this.host;
    const player = host?.players.get(playerId);
    if (!host || !player) return;
    const inActiveRound = host.phase === 'playing' && host.round?.participantIds.includes(playerId);
    if (inActiveRound) {
      host.players.set(playerId, { ...player, connected: false });
      host.disconnectedSince.set(playerId, Date.now());
    } else {
      host.players.delete(playerId);
      host.disconnectedSince.delete(playerId);
    }
    this.broadcastNotice('warning', `${player.nickname} a quitté le salon.`);
    this.publishState();
    this.persistPlayers();
  }

  private hostApplyPresence(members: PresenceMember[]): void {
    const host = this.host;
    const selfId = this.state.selfId;
    if (!host || !selfId) return;
    const now = Date.now();
    const online = new Set(members.map((member) => member.playerId));
    let changed = false;
    for (const member of members) {
      if (member.playerId === selfId || member.isHost || host.players.has(member.playerId)) continue;
      if (this.admitPlayer(member.playerId, member.nickname)) changed = true;
    }
    for (const player of [...host.players.values()]) {
      if (player.isBot || player.isHost) continue;
      const isOnline = online.has(player.id);
      if (isOnline === player.connected) continue;
      host.players.set(player.id, { ...player, connected: isOnline });
      if (isOnline) host.disconnectedSince.delete(player.id);
      else host.disconnectedSince.set(player.id, now);
      this.broadcastNotice(
        isOnline ? 'success' : 'warning',
        isOnline ? `${player.nickname} est de retour.` : `${player.nickname} s'est déconnecté.`,
      );
      changed = true;
    }
    if (changed) {
      this.publishState();
      this.persistPlayers();
    }
  }

  // ─── Hôte : réglages et salon ──────────────────────────────────────────────────

  updateSettings(patch: Partial<RoomSettings>): ActionResult {
    const host = this.host;
    if (!host) return fail("Seul l'hôte peut modifier les réglages.");
    if (host.phase === 'playing') return fail('Impossible de modifier les réglages pendant une manche.');
    const choice = patch.topicChoice;
    if (choice?.kind === 'fixed') {
      const topic = getTopicById(choice.topicId);
      if (!topic) return fail('Sujet introuvable.');
      if (!this.topicGate(topic)) return fail('Ce sujet appartient à un pack que tu ne possèdes pas.');
    }
    if (choice?.kind === 'custom' && !this.topicGate(choice.topic)) {
      return fail('Les sujets personnalisés nécessitent le Pass Hôte VIP actif.');
    }
    host.settings = { ...host.settings, ...patch };
    this.publishState();
    if (patch.mode !== undefined || patch.escalationIntervalSec !== undefined) {
      const { mode, escalationIntervalSec } = host.settings;
      this.persist((roomDbId) =>
        this.deps.persistence.updateRoom(roomDbId, { mode, escalation_interval_sec: escalationIntervalSec }),
      );
    }
    return OK;
  }

  addBot(): ActionResult {
    const host = this.host;
    if (!host) return fail("Seul l'hôte peut ajouter un joueur simulé.");
    if (host.phase === 'playing') return fail('Attends la fin de la manche pour ajouter un joueur.');
    if (host.players.size >= GAME_RULES.maxPlayersInRoom) return fail('Salon complet (6 joueurs maximum).');
    const used = new Set([...host.players.values()].map((player) => player.nickname));
    const name = BOT_NAMES.find((candidate) => !used.has(candidate)) ?? `Bot ${host.players.size + 1}`;
    const id = randomId('bot');
    host.players.set(id, { id, nickname: name, isHost: false, isBot: true, connected: true, joinedAt: Date.now() });
    this.broadcastNotice('info', `${name} (joueur simulé) a rejoint le salon.`);
    this.publishState();
    this.persistPlayers();
    return OK;
  }

  removePlayer(playerId: string): ActionResult {
    const host = this.host;
    if (!host) return fail("Seul l'hôte peut retirer un joueur.");
    if (host.phase === 'playing') return fail('Attends la fin de la manche pour retirer un joueur.');
    if (playerId === this.state.selfId) return fail('Utilise « Fermer le salon » pour partir.');
    const player = host.players.get(playerId);
    if (!player) return fail('Joueur introuvable.');
    if (!player.isBot) void this.send({ type: 'join_rejected', to: playerId, reason: 'kicked' });
    host.players.delete(playerId);
    host.disconnectedSince.delete(playerId);
    this.broadcastNotice('info', `${player.nickname} a été retiré du salon.`);
    this.publishState();
    return OK;
  }

  returnToLobby(): ActionResult {
    const host = this.host;
    if (!host) return fail("Seul l'hôte peut ramener le groupe au salon.");
    if (host.phase !== 'round_over') return fail('Aucune manche terminée.');
    host.phase = 'lobby';
    this.publishState();
    this.persist((roomDbId) => this.deps.persistence.updateRoom(roomDbId, { status: 'lobby' }));
    return OK;
  }

  // ─── Hôte : manche ─────────────────────────────────────────────────────────────

  private resolveTopic(host: HostRuntime): { ok: true; topic: Topic } | { ok: false; error: string } {
    const choice = host.settings.topicChoice;
    if (choice.kind === 'fixed') {
      const topic = getTopicById(choice.topicId);
      if (!topic) return { ok: false, error: 'Sujet introuvable.' };
      if (!this.topicGate(topic)) {
        return {
          ok: false,
          error: 'Ce sujet appartient à un pack verrouillé. Débloque-le dans la Boutique ou choisis un autre sujet.',
        };
      }
      return { ok: true, topic };
    }
    if (choice.kind === 'custom') {
      return this.topicGate(choice.topic)
        ? { ok: true, topic: choice.topic }
        : { ok: false, error: 'Les sujets personnalisés nécessitent le Pass Hôte VIP actif.' };
    }
    const unlocked = TOPICS.filter((topic) => this.topicGate(topic));
    if (unlocked.length === 0) return { ok: false, error: 'Aucun sujet débloqué.' };
    let candidates = unlocked.filter((topic) => !host.playedTopicIds.has(topic.id));
    if (candidates.length === 0) {
      host.playedTopicIds.clear();
      candidates = unlocked;
    }
    const topic = pickOne(candidates, Math.random);
    return topic ? { ok: true, topic } : { ok: false, error: 'Aucun sujet disponible.' };
  }

  startRound(): ActionResult {
    const host = this.host;
    const selfId = this.state.selfId;
    if (!host || !selfId) return fail("Seul l'hôte peut lancer une manche.");
    if (host.phase === 'playing') return fail('Une manche est déjà en cours.');
    const { mode, escalationIntervalSec, variant, placerGoal, placerDurationSec } = host.settings;
    const participants = [...host.players.values()]
      .filter((player) => player.connected)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    const min = GAME_RULES.minPlayersByMode[mode];
    const max = GAME_RULES.maxPlayersByMode[mode];
    if (participants.length < min) {
      return fail(
        mode === 'duel_1v1'
          ? 'Le duel se joue à 2 : attends ton adversaire (ou ajoute un joueur simulé).'
          : 'Le mode Groupe nécessite au moins 3 joueurs connectés.',
      );
    }
    if (participants.length > max) {
      return fail('Trop de joueurs pour un duel : passe en mode Groupe (rotation) ou retire un joueur.');
    }
    const resolved = this.resolveTopic(host);
    if (!resolved.ok) return resolved;
    const { topic } = resolved;
    const ids = participants.map((player) => player.id);
    const placer = variant === 'mot_a_placer';
    let hands: Record<string, string[]>;
    try {
      hands = placer
        ? Object.fromEntries(
            Object.entries(dealPlacerWords(ids, Math.random, topic.wordPool)).map(([id, word]) => [id, [word]]),
          )
        : dealForbiddenWords(topic.wordPool, ids, GAME_RULES.maxWordsPerPlayer, Math.random);
    } catch (error) {
      return fail(errorMessage(error));
    }

    host.roundCounter += 1;
    const now = Date.now();
    // En mode « Mot à placer », un seul mot par joueur et un chrono fixe, sans escalade.
    const intervalMs = placer ? placerDurationSec * 1000 : escalationIntervalSec * 1000;
    const maxWords = placer ? 1 : GAME_RULES.maxWordsPerPlayer;
    const endsAt = placer ? now + placerDurationSec * 1000 : computeRoundEndsAt(now, intervalMs, maxWords);
    const starterId = ids[(host.roundCounter - 1) % ids.length] ?? selfId;
    host.round = {
      id: randomId('round'),
      number: host.roundCounter,
      topic,
      participantIds: ids,
      starterId,
      startedAt: now,
      intervalSec: escalationIntervalSec,
      intervalMs,
      maxWords,
      endsAt,
      hands: new Map(Object.entries(hands)),
      revealedCount: 1,
      foundBy: new Map(ids.map((id) => [id, Array.from({ length: maxWords }, () => [])])),
      wordsFoundBy: new Map(),
      guessErrorsLeft: new Map(ids.map((id) => [id, GAME_RULES.guessErrorsPerRound])),
      pending: null,
      accusationCooldownUntil: new Map(),
      lowPlayersSince: null,
      variant,
      placerGoal: placer ? placerGoal : null,
      missions: placer ? new Map(ids.map((id) => [id, { count: 0, caughtBy: null }])) : new Map(),
      catchesBy: new Map(),
    };
    host.phase = 'playing';
    host.playedTopicIds.add(topic.id);
    host.lastBotTickAt = now;
    this.setState({ incomingAccusation: null, lastGuessFeedback: null });
    this.publishState();
    this.sendAllHands();
    this.broadcastNotice(
      'info',
      `Manche ${host.roundCounter} : « ${topic.title} ». ${this.nicknameOf(starterId)} lance la conversation !${
        placer ? ' Placez vos mots discrètement.' : ''
      }`,
    );
    this.persist((roomDbId) => this.deps.persistence.updateRoom(roomDbId, { status: 'playing' }));
    return OK;
  }

  endRoundAsHost(): ActionResult {
    const host = this.host;
    if (!host || host.phase !== 'playing' || !host.round) return fail('Aucune manche en cours.');
    this.endRound('host_ended', null, null, this.state.selfId);
    return OK;
  }

  private hostTick = (): void => {
    const host = this.host;
    if (!host) return;
    const now = Date.now();
    let changed = false;

    if (host.phase === 'playing' && host.round) {
      const round = host.round;
      if (round.variant === 'interdits') {
        const revealed = computeRevealedCount(round.startedAt, now, round.intervalMs, round.maxWords);
        if (revealed > round.revealedCount) {
          round.revealedCount = revealed;
          this.publishState();
          this.sendAllHands();
        }
      }
      if (now >= round.endsAt) {
        this.endRound(round.variant === 'interdits' ? 'sudden_death' : 'time_up', null, null, null);
        return;
      }
      if (round.pending && now >= round.pending.expiresAt) {
        const { accuserId, targetId } = round.pending;
        round.pending = null;
        this.sendNotice(
          accuserId,
          'warning',
          `${this.nicknameOf(targetId)} n'a pas répondu : accusation annulée. L'hôte peut terminer la manche si besoin.`,
        );
        changed = true;
      }
      const connected = round.participantIds.filter((id) => host.players.get(id)?.connected).length;
      if (connected < 2) {
        round.lowPlayersSince ??= now;
        if (now - round.lowPlayersSince >= GAME_RULES.abandonGraceMs) {
          this.endRound('abandoned', null, null, null);
          return;
        }
      } else {
        round.lowPlayersSince = null;
      }
      if (now - host.lastBotTickAt >= BOT_TICK_MS) {
        host.lastBotTickAt = now;
        this.runBots();
        if (this.host?.phase !== 'playing') return;
      }
    } else {
      for (const [playerId, since] of [...host.disconnectedSince]) {
        if (now - since < GAME_RULES.lobbyPruneMs) continue;
        const player = host.players.get(playerId);
        host.players.delete(playerId);
        host.disconnectedSince.delete(playerId);
        if (player) this.broadcastNotice('info', `${player.nickname} a été retiré (déconnecté).`);
        changed = true;
      }
    }
    if (changed || now - host.lastPublishAt >= HOST_HEARTBEAT_MS) this.publishState();
  };

  private findRevealedWord(round: HostRound, playerId: string, candidate: string): { word: string; index: number } | null {
    const words = (round.hands.get(playerId) ?? []).slice(0, round.revealedCount);
    const index = words.findIndex((word) => wordsMatch(candidate, word));
    const word = words[index];
    return index >= 0 && word !== undefined ? { word, index } : null;
  }

  /** Point d'entrée unique des actions de jeu (hôte, invités, joueurs simulés). */
  processAction(fromId: string, action: ClientAction): ActionResult {
    const host = this.host;
    if (!host) return fail("Action réservée à l'hôte.");
    const round = host.round;
    if (host.phase !== 'playing' || !round || round.id !== action.roundId) {
      return fail('Cette manche est terminée.');
    }
    if (!round.participantIds.includes(fromId)) return fail('Tu ne participes pas à cette manche.');
    const interditsOnly = action.type === 'report_self' || action.type === 'accuse' || action.type === 'accusation_response';
    if (interditsOnly && round.variant !== 'interdits') return fail('Action réservée au mode Interdits.');
    switch (action.type) {
      case 'report_self': {
        const match = action.word ? this.findRevealedWord(round, fromId, action.word) : null;
        this.endRound('self_report', fromId, match?.word ?? null, fromId);
        return OK;
      }
      case 'accuse':
        return this.handleAccusation(round, fromId, action.targetId, action.word);
      case 'accusation_response':
        return this.handleAccusationResponse(round, fromId, action.accusationId, action.accept, action.word);
      case 'guess':
        return this.handleGuess(round, fromId, action.targetId, action.word);
      case 'place':
        return this.handlePlace(round, fromId, action.delta);
    }
  }

  /** « +1 / −1 » du mode « Mot à placer » : compteur privé, jamais diffusé dans l'état public. */
  private handlePlace(round: HostRound, playerId: string, delta: 1 | -1): ActionResult {
    if (round.variant !== 'mot_a_placer') return fail('Action réservée au mode « Mot à placer ».');
    const mission = round.missions.get(playerId);
    if (!mission) return fail('Aucune mission pour ce joueur.');
    if (mission.caughtBy) return fail('Tu es grillé : ta mission est terminée.');
    const count = Math.min(GAME_RULES.placerMaxCount, Math.max(0, mission.count + delta));
    round.missions.set(playerId, { ...mission, count });
    this.sendHandTo(playerId);
    return OK;
  }

  /** Devinette du mode « Mot à placer » : un mot juste grille le joueur ciblé. */
  private handlePlacerGuess(
    round: HostRound,
    guesserId: string,
    targetId: string,
    cleaned: string,
    errorsLeft: number,
  ): ActionResult {
    const mission = round.missions.get(targetId);
    const targetWord = round.hands.get(targetId)?.[0];
    if (!mission || targetWord === undefined) return fail('Ce joueur ne joue pas de mot à placer.');
    let outcome: GuessOutcome;
    let remaining = errorsLeft;
    if (mission.caughtBy) {
      outcome = 'already_found';
    } else if (wordsMatch(cleaned, targetWord)) {
      round.missions.set(targetId, { ...mission, caughtBy: guesserId });
      round.catchesBy.set(guesserId, (round.catchesBy.get(guesserId) ?? 0) + 1);
      outcome = 'correct';
    } else {
      remaining = errorsLeft - 1;
      round.guessErrorsLeft.set(guesserId, remaining);
      outcome = 'wrong';
    }
    const feedback: GuessFeedback = {
      roundId: round.id,
      targetId,
      word: outcome === 'wrong' ? cleaned : targetWord,
      outcome,
      errorsLeft: remaining,
    };
    this.deliver(guesserId, { type: 'guess_feedback', to: guesserId, feedback });
    this.publishState();
    if (outcome === 'correct') {
      this.sendHandTo(targetId);
      this.broadcastNotice(
        'warning',
        `🚨 ${this.nicknameOf(guesserId)} a grillé ${this.nicknameOf(targetId)} ! Son mot était « ${targetWord} ». (+${GAME_RULES.pointsPlacerCatch})`,
      );
      const everyoneCaught = round.participantIds.every((id) => round.missions.get(id)?.caughtBy);
      if (everyoneCaught) this.endRound('all_caught', null, null, null);
    }
    return OK;
  }

  private handleAccusation(round: HostRound, accuserId: string, targetId: string, word: string | null): ActionResult {
    if (targetId === accuserId) {
      return fail("Tu ne peux pas t'accuser toi-même : utilise « J'ai dit un mot interdit ».");
    }
    if (!round.participantIds.includes(targetId)) return fail('Ce joueur ne participe pas à la manche.');
    if (round.pending) return fail("Une accusation est déjà en cours d'arbitrage.");
    const now = Date.now();
    const cooldownUntil = round.accusationCooldownUntil.get(accuserId) ?? 0;
    if (cooldownUntil > now) {
      return fail(`Accusation contestée récemment : attends ${Math.ceil((cooldownUntil - now) / 1000)} s.`);
    }
    const claimedWord = word?.trim() ? word.trim() : null;
    const target = this.host?.players.get(targetId);
    round.pending = {
      id: randomId('acc'),
      accuserId,
      targetId,
      createdAt: now,
      expiresAt: now + GAME_RULES.accusationTimeoutMs,
      claimedWord,
      botRespondAt: target?.isBot ? now + 1_500 + Math.random() * 1_500 : null,
    };
    this.publishState();
    this.resendAccusationPrompt(targetId);
    this.broadcastNotice(
      'warning',
      `⚖️ ${this.nicknameOf(accuserId)} accuse ${this.nicknameOf(targetId)} d'avoir dit un mot interdit !`,
    );
    return OK;
  }

  private handleAccusationResponse(
    round: HostRound,
    fromId: string,
    accusationId: string,
    accept: boolean,
    word: string | null,
  ): ActionResult {
    const pending = round.pending;
    if (!pending || pending.id !== accusationId) return fail("Cette accusation n'est plus d'actualité.");
    if (pending.targetId !== fromId) return fail('Seul le joueur accusé peut répondre.');
    if (accept) {
      const match = word ? this.findRevealedWord(round, fromId, word) : null;
      this.endRound('accusation_confirmed', fromId, match?.word ?? null, pending.accuserId);
      return OK;
    }
    round.pending = null;
    round.accusationCooldownUntil.set(pending.accuserId, Date.now() + ACCUSATION_COOLDOWN_MS);
    this.publishState();
    this.broadcastNotice(
      'info',
      `${this.nicknameOf(fromId)} conteste l'accusation de ${this.nicknameOf(pending.accuserId)}. La manche continue !`,
    );
    return OK;
  }

  private handleGuess(round: HostRound, guesserId: string, targetId: string, word: string): ActionResult {
    if (targetId === guesserId) return fail('Devine les mots des autres, pas les tiens !');
    if (!round.participantIds.includes(targetId)) return fail('Ce joueur ne participe pas à la manche.');
    const cleaned = word.trim();
    if (cleaned.length === 0) return fail('Écris le mot que tu penses avoir deviné.');
    const errorsLeft = round.guessErrorsLeft.get(guesserId) ?? 0;
    if (errorsLeft <= 0) return fail("Tu n'as plus droit à l'erreur sur cette manche.");
    if (round.variant === 'mot_a_placer') return this.handlePlacerGuess(round, guesserId, targetId, cleaned, errorsLeft);

    const match = this.findRevealedWord(round, targetId, cleaned);
    let outcome: GuessOutcome;
    let remaining = errorsLeft;
    if (match) {
      const finders = round.foundBy.get(targetId)?.[match.index];
      if (finders?.includes(guesserId)) {
        outcome = 'already_found';
      } else {
        finders?.push(guesserId);
        round.wordsFoundBy.set(guesserId, (round.wordsFoundBy.get(guesserId) ?? 0) + 1);
        outcome = 'correct';
      }
    } else {
      remaining = errorsLeft - 1;
      round.guessErrorsLeft.set(guesserId, remaining);
      outcome = 'wrong';
    }
    const feedback: GuessFeedback = {
      roundId: round.id,
      targetId,
      word: match?.word ?? cleaned,
      outcome,
      errorsLeft: remaining,
    };
    this.deliver(guesserId, { type: 'guess_feedback', to: guesserId, feedback });
    this.publishState();
    if (outcome === 'correct') {
      this.sendHandTo(targetId);
      this.broadcastNotice(
        'success',
        `🔍 ${this.nicknameOf(guesserId)} a percé à jour un mot de ${this.nicknameOf(targetId)} ! (+1)`,
      );
    }
    return OK;
  }

  private endRound(
    reason: RoundEndReason,
    loserId: string | null,
    triggerWord: string | null,
    reportedById: string | null,
  ): void {
    const host = this.host;
    const round = host?.round;
    if (!host || !round) return;
    const now = Date.now();
    const placerGoal = round.variant === 'mot_a_placer' ? round.placerGoal : null;
    const missions = Object.fromEntries(round.missions);
    // Mode « Mot à placer » : les joueurs grillés comptent comme « mots percés » au classement.
    const wordsFound = placerGoal ? Object.fromEntries(round.catchesBy) : Object.fromEntries(round.wordsFoundBy);
    const points = placerGoal
      ? computePlacerPoints(round.participantIds, placerGoal, missions, wordsFound)
      : computeRoundPoints(round.participantIds, reason, loserId, wordsFound);
    const outcomes = placerGoal
      ? placerOutcomes(round.participantIds, placerGoal, missions)
      : interditsOutcomes(round.participantIds, reason, loserId);
    const standings = updateStandings(
      host.standings,
      [...host.players.values()],
      round.participantIds,
      points,
      outcomes,
      wordsFound,
    );
    const hands: RevealedHand[] = round.participantIds.map((playerId) => {
      const found = round.foundBy.get(playerId) ?? [];
      const mission = missions[playerId];
      return {
        playerId,
        nickname: this.nicknameOf(playerId),
        words: (round.hands.get(playerId) ?? []).slice(0, round.revealedCount).map((word, index) => ({
          word,
          foundBy: mission ? (mission.caughtBy ? [mission.caughtBy] : []) : [...(found[index] ?? [])],
        })),
        mission: placerGoal && mission ? { ...mission, success: isPlacerMissionSuccess(placerGoal, mission) } : null,
      };
    });
    const result: RoundResult = {
      roundId: round.id,
      roundNumber: round.number,
      topic: toPublicTopic(round.topic),
      startedAt: round.startedAt,
      endedAt: now,
      durationMs: now - round.startedAt,
      endReason: reason,
      variant: round.variant,
      placerGoal,
      loserId,
      triggerWord,
      reportedById,
      revealedCount: round.revealedCount,
      participantIds: [...round.participantIds],
      hands,
      points,
      standings,
    };
    host.round = null;
    host.phase = 'round_over';
    host.lastResult = result;
    host.standings = standings;
    this.setState({ incomingAccusation: null });
    this.publishState();
    this.persist((roomDbId) => this.deps.persistence.recordRound(roomDbId, result));
    this.persist((roomDbId) => this.deps.persistence.updateRoom(roomDbId, { status: 'round_over' }));
    this.persistPlayers();
  }

  // ─── Joueurs simulés ───────────────────────────────────────────────────────────

  private runBots(): void {
    const host = this.host;
    const round = host?.round;
    if (!host || !round) return;
    const now = Date.now();
    for (const botId of round.participantIds) {
      if (!host.players.get(botId)?.isBot) continue;
      if (host.round !== round) return;
      if (round.variant === 'mot_a_placer') {
        this.runPlacerBot(round, botId);
        continue;
      }
      const revealed = (round.hands.get(botId) ?? []).slice(0, round.revealedCount);

      const pending = round.pending;
      if (pending && pending.targetId === botId && pending.botRespondAt !== null) {
        if (now < pending.botRespondAt) continue;
        const claimed = pending.claimedWord ? this.findRevealedWord(round, botId, pending.claimedWord) : null;
        this.processAction(botId, {
          type: 'accusation_response',
          roundId: round.id,
          accusationId: pending.id,
          accept: Math.random() < BOT_ACCEPT_ACCUSATION,
          word: claimed?.word ?? pickOne(revealed, Math.random) ?? null,
        });
        continue;
      }

      if (Math.random() < BOT_SLIP_PER_WORD_PER_SEC * round.revealedCount) {
        this.processAction(botId, {
          type: 'report_self',
          roundId: round.id,
          word: pickOne(revealed, Math.random) ?? null,
        });
        return;
      }

      const errorsLeft = round.guessErrorsLeft.get(botId) ?? 0;
      if (errorsLeft > 0 && Math.random() < BOT_GUESS_PER_SEC) {
        const targetId = pickOne(
          round.participantIds.filter((id) => id !== botId),
          Math.random,
        );
        if (!targetId) continue;
        const targetWords = (round.hands.get(targetId) ?? []).slice(0, round.revealedCount);
        const ownWords = round.hands.get(botId) ?? [];
        const word =
          Math.random() < BOT_GUESS_ACCURACY
            ? pickOne(targetWords, Math.random)
            : pickOne(
                round.topic.wordPool.filter((candidate) => !ownWords.includes(candidate)),
                Math.random,
              );
        if (word) this.processAction(botId, { type: 'guess', roundId: round.id, targetId, word });
      }
    }
  }

  /** Joueur simulé en mode « Mot à placer » : place son mot de temps en temps et tente de griller les autres. */
  private runPlacerBot(round: HostRound, botId: string): void {
    const mission = round.missions.get(botId);
    const goal = round.placerGoal;
    if (mission && !mission.caughtBy && goal) {
      const wantsMore = goal.kind === 'max' || mission.count < goal.times;
      if (wantsMore && Math.random() < BOT_PLACE_PER_SEC) {
        this.processAction(botId, { type: 'place', roundId: round.id, delta: 1 });
      }
    }
    const errorsLeft = round.guessErrorsLeft.get(botId) ?? 0;
    if (errorsLeft <= 0 || Math.random() >= BOT_PLACER_GUESS_PER_SEC) return;
    const targetId = pickOne(
      round.participantIds.filter((id) => id !== botId && !round.missions.get(id)?.caughtBy),
      Math.random,
    );
    if (!targetId) return;
    const ownWord = round.hands.get(botId)?.[0];
    const word =
      Math.random() < BOT_GUESS_ACCURACY
        ? round.hands.get(targetId)?.[0]
        : pickOne(
            PLACER_WORDS.filter((candidate) => candidate !== ownWord),
            Math.random,
          );
    if (word) this.processAction(botId, { type: 'guess', roundId: round.id, targetId, word });
  }

  // ─── Actions du joueur local (hôte ou invité) ─────────────────────────────────

  async submitAction(build: (roundId: string) => ClientAction): Promise<ActionResult> {
    const roundId = this.state.room?.round?.roundId;
    const selfId = this.state.selfId;
    if (!roundId || !selfId) return fail('Aucune manche en cours.');
    const action = build(roundId);
    if (this.host) return this.processAction(selfId, action);
    if (this.state.status !== 'connected') return fail("Connexion à l'hôte en cours de rétablissement.");
    const sent = await this.send({ type: 'action', action });
    return sent ? OK : fail('Action non transmise : vérifie ta connexion et réessaie.');
  }
}
