import { GAME_RULES } from '../constants/game';
import { getTopicById, TOPICS } from '../data/topics';
import {
  computeRoundPoints,
  generateRoomCode,
  normalizeRoomCode,
  pickOne,
  pickRoundWord,
  randomId,
  sanitizeNickname,
  toPublicTopic,
  updateStandings,
  wordKey,
  wordsMatch,
} from '../logic/gameRules';
import type {
  ActionResult,
  GuessEntry,
  NoticeTone,
  Player,
  PlayerStanding,
  PrivateHand,
  PublicRoomSettings,
  PublicRoomState,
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
  /** Mot de la manche, reçu uniquement quand on est l'orateur. */
  myHand: PrivateHand | null;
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
/** Délai avant qu'un invité redemande sa liste si elle est en retard sur l'état public. */
const HAND_RESYNC_DELAY_MS = 1_500;

const BOT_NAMES = ['Camille', 'Hugo', 'Inès', 'Malik', 'Zoé', 'Léon'];
/** Probabilité par seconde qu'un joueur simulé propose un mot. */
const BOT_GUESS_PER_SEC = 0.25;
/** Chance qu'une proposition simulée soit juste, croissante avec le temps écoulé (indices accumulés). */
const BOT_ACCURACY_START = 0.05;
const BOT_ACCURACY_END = 0.6;

const LOCAL_JOIN_HINT =
  "Salon introuvable. En mode local (Supabase non configuré), on ne peut rejoindre qu'un salon ouvert dans un autre onglet du même navigateur. Configure Supabase pour jouer entre téléphones.";

interface HostRound {
  id: string;
  number: number;
  topic: Topic;
  participantIds: string[];
  giverId: string;
  /** Mot à faire deviner : connu de l'hôte et envoyé au seul orateur. */
  word: string;
  startedAt: number;
  endsAt: number;
  guesses: GuessEntry[];
  lastGuessAt: Map<string, number>;
  lowPlayersSince: number | null;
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
  /** Mots déjà joués dans ce salon (forme normalisée), pour ne pas les resservir. */
  playedWords: Set<string>;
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
    notices: [],
    hostOnline: true,
    clockOffsetMs: 0,
    persistenceWarning: null,
  };
}

function toPublicSettings(settings: RoomSettings): PublicRoomSettings {
  const choice = settings.topicChoice;
  const common = { mode: settings.mode, durationSec: settings.durationSec };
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
 * Moteur d'un salon « Mine de rien », indépendant de React.
 * L'appareil hôte fait autorité : tirage du mot, rotation de l'orateur, chrono, arbitrage des
 * propositions, calcul des scores. Seul l'orateur reçoit le mot ; les autres voient le thème.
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
      mode: 'duel_1v1',
      durationSec: GAME_RULES.defaultRoundDurationSec,
      topicChoice: { kind: 'random' },
    };

    for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt += 1) {
      const code = generateRoomCode();
      const registration = await this.deps.persistence.registerRoom({
        code,
        hostPlayerId: identity.playerId,
        hostNickname: identity.nickname,
        mode: settings.mode,
        durationSec: settings.durationSec,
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
        playedWords: new Set(),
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
      if (this.host?.round) this.sendHandTo(this.host.round.giverId);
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
    if (!round || !selfId || round.giverId !== selfId) return false;
    return !myHand || myHand.roundId !== round.roundId;
  }

  /**
   * Les messages Broadcast ne sont pas garantis (limitation de débit, réseau mobile) : si le mot privé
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
      if (this.host.round) this.sendHandTo(this.host.round.giverId);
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
    return {
      roundId: round.id,
      roundNumber: round.number,
      topic: toPublicTopic(round.topic),
      participantIds: [...round.participantIds],
      giverId: round.giverId,
      startedAt: round.startedAt,
      endsAt: round.endsAt,
      guesses: round.guesses.map((guess) => ({ ...guess })),
    };
  }

  /** Le mot ne part que vers l'orateur. */
  private sendHandTo(playerId: string): void {
    const round = this.host?.round;
    if (!round || round.giverId !== playerId) return;
    const hand = { roundId: round.id, playerId, word: round.word };
    this.deliver(playerId, { type: 'private_hand', to: playerId, hand });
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
    if (patch.durationSec !== undefined && !GAME_RULES.roundDurations.includes(patch.durationSec)) {
      return fail('Durée de manche invalide.');
    }
    host.settings = { ...host.settings, ...patch };
    this.publishState();
    if (patch.mode !== undefined || patch.durationSec !== undefined) {
      const { mode, durationSec } = host.settings;
      this.persist((roomDbId) => this.deps.persistence.updateRoom(roomDbId, { mode, durationSec }));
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
    const { mode, durationSec } = host.settings;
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
    let word: string;
    try {
      // Le titre et la description du thème sont affichés à ceux qui devinent : on n'y pioche jamais le mot.
      word = pickRoundWord(topic.wordPool, host.playedWords, Math.random, [topic.title, topic.description]);
    } catch (error) {
      return fail(errorMessage(error));
    }

    host.roundCounter += 1;
    const now = Date.now();
    const ids = participants.map((player) => player.id);
    // Les joueurs simulés ne savent pas décrire : seuls les humains deviennent orateurs, à tour de rôle.
    const humans = participants.filter((player) => !player.isBot).map((player) => player.id);
    const giverId = humans[(host.roundCounter - 1) % Math.max(1, humans.length)] ?? selfId;
    host.round = {
      id: randomId('round'),
      number: host.roundCounter,
      topic,
      participantIds: ids,
      giverId,
      word,
      startedAt: now,
      endsAt: now + durationSec * 1000,
      guesses: [],
      lastGuessAt: new Map(),
      lowPlayersSince: null,
    };
    host.phase = 'playing';
    host.playedTopicIds.add(topic.id);
    host.playedWords.add(wordKey(word));
    host.lastBotTickAt = now;
    this.publishState();
    this.sendHandTo(giverId);
    this.broadcastNotice(
      'info',
      `Manche ${host.roundCounter} : ${this.nicknameOf(giverId)} fait deviner un mot du thème « ${topic.title} ».`,
    );
    this.persist((roomDbId) => this.deps.persistence.updateRoom(roomDbId, { status: 'playing' }));
    return OK;
  }

  endRoundAsHost(): ActionResult {
    const host = this.host;
    if (!host || host.phase !== 'playing' || !host.round) return fail('Aucune manche en cours.');
    this.endRound('host_ended', null);
    return OK;
  }

  private hostTick = (): void => {
    const host = this.host;
    if (!host) return;
    const now = Date.now();
    let changed = false;

    if (host.phase === 'playing' && host.round) {
      const round = host.round;
      if (now >= round.endsAt) {
        this.endRound('time_up', null);
        return;
      }
      const connected = round.participantIds.filter((id) => host.players.get(id)?.connected).length;
      if (connected < 2) {
        round.lowPlayersSince ??= now;
        if (now - round.lowPlayersSince >= GAME_RULES.abandonGraceMs) {
          this.endRound('abandoned', null);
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

  /** Point d'entrée unique des actions de jeu (hôte, invités, joueurs simulés). */
  processAction(fromId: string, action: ClientAction): ActionResult {
    const host = this.host;
    if (!host) return fail("Action réservée à l'hôte.");
    const round = host.round;
    if (host.phase !== 'playing' || !round || round.id !== action.roundId) {
      return fail('Cette manche est terminée.');
    }
    if (!round.participantIds.includes(fromId)) return fail('Tu ne participes pas à cette manche.');
    switch (action.type) {
      case 'guess':
        return this.handleGuess(round, fromId, action.word);
      case 'found':
        if (fromId !== round.giverId) return fail("Seul l'orateur valide une réponse donnée à voix haute.");
        if (action.finderId === round.giverId || !round.participantIds.includes(action.finderId)) {
          return fail('Choisis le joueur qui a trouvé.');
        }
        this.endRound('found', action.finderId);
        return OK;
      case 'pass':
        if (fromId !== round.giverId) return fail("Seul l'orateur peut passer le mot.");
        this.endRound('passed', null);
        return OK;
    }
  }

  /** Proposition tapée : validée automatiquement et ajoutée au fil visible de tous. */
  private handleGuess(round: HostRound, guesserId: string, word: string): ActionResult {
    if (guesserId === round.giverId) return fail("Tu fais deviner ce mot : pas de proposition pour l'orateur !");
    const cleaned = word.trim().slice(0, GAME_RULES.maxGuessLength);
    if (cleaned.length === 0) return fail('Écris ta proposition.');
    const now = Date.now();
    const last = round.lastGuessAt.get(guesserId) ?? 0;
    if (now - last < GAME_RULES.guessCooldownMs) return fail('Doucement : une proposition à la fois.');
    round.lastGuessAt.set(guesserId, now);
    const correct = wordsMatch(cleaned, round.word);
    round.guesses = [...round.guesses, { playerId: guesserId, word: cleaned, at: now, correct }].slice(
      -GAME_RULES.maxGuessFeed,
    );
    if (correct) this.endRound('found', guesserId);
    else this.publishState();
    return OK;
  }

  private endRound(reason: RoundEndReason, foundBy: string | null): void {
    const host = this.host;
    const round = host?.round;
    if (!host || !round) return;
    const now = Date.now();
    const totalMs = round.endsAt - round.startedAt;
    const foundAfterMs = foundBy !== null ? Math.min(totalMs, now - round.startedAt) : null;
    const points = computeRoundPoints(round.participantIds, round.giverId, foundBy, foundAfterMs, totalMs);
    const partial = { participantIds: [...round.participantIds], points, giverId: round.giverId, foundBy };
    const standings = updateStandings(host.standings, [...host.players.values()], partial);
    const result: RoundResult = {
      ...partial,
      roundId: round.id,
      roundNumber: round.number,
      topic: toPublicTopic(round.topic),
      startedAt: round.startedAt,
      endedAt: now,
      durationMs: now - round.startedAt,
      endReason: reason,
      word: round.word,
      foundAfterMs,
      guesses: round.guesses.map((guess) => ({ ...guess })),
      standings,
    };
    host.round = null;
    host.phase = 'round_over';
    host.lastResult = result;
    host.standings = standings;
    this.publishState();
    if (foundBy !== null) {
      this.broadcastNotice(
        'success',
        `🎉 ${this.nicknameOf(foundBy)} a trouvé « ${round.word} » ! (+${points[foundBy] ?? 0})`,
      );
    }
    this.persist((roomDbId) => this.deps.persistence.recordRound(roomDbId, result));
    this.persist((roomDbId) => this.deps.persistence.updateRoom(roomDbId, { status: 'round_over' }));
    this.persistPlayers();
  }

  // ─── Joueurs simulés ───────────────────────────────────────────────────────────

  /**
   * Les joueurs simulés devinent seulement (ils ne savent pas décrire) : propositions aléatoires dans
   * le thème, de plus en plus souvent justes à mesure que le chrono avance.
   */
  private runBots(): void {
    const host = this.host;
    const round = host?.round;
    if (!host || !round) return;
    const now = Date.now();
    const progress = Math.min(1, (now - round.startedAt) / Math.max(1, round.endsAt - round.startedAt));
    const accuracy = BOT_ACCURACY_START + (BOT_ACCURACY_END - BOT_ACCURACY_START) * progress;
    for (const botId of round.participantIds) {
      if (!host.players.get(botId)?.isBot || botId === round.giverId) continue;
      if (host.round !== round) return;
      if (Math.random() >= BOT_GUESS_PER_SEC) continue;
      const word =
        Math.random() < accuracy
          ? round.word
          : pickOne(
              round.topic.wordPool.filter((candidate) => candidate !== round.word),
              Math.random,
            );
      if (word) this.processAction(botId, { type: 'guess', roundId: round.id, word });
    }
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
