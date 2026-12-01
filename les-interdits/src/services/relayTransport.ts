import { parseEnvelope, parsePresenceMember, type PresenceMember } from '../types/protocol';
import type { RoomTransport, RoomTransportOptions } from './realtime';

/**
 * Transport « relais » : WebSocket vers le serveur de Mine de rien (server/relay.mjs), qui diffuse les
 * messages d'un salon à ses autres membres et tient la liste de présence. Protocole relais v1 :
 * - client → serveur : `join` (salon + présence), `msg` (enveloppe à diffuser), `leave` ;
 * - serveur → client : `joined`, `presence` (membres du salon), `msg`, `error`.
 * Après une coupure, le client se reconnecte seul et rejoint à nouveau son salon.
 */
export const RELAY_PROTOCOL_VERSION = 1;

const CONNECT_TIMEOUT_MS = 15_000;
const RECONNECT_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 10_000];

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseMembers(raw: unknown): PresenceMember[] {
  if (!Array.isArray(raw)) return [];
  const members: PresenceMember[] = [];
  for (const entry of raw) {
    const member = parsePresenceMember(entry);
    if (member) members.push(member);
  }
  return members;
}

export function createRelayTransport(relayUrl: string, { roomCode, self, handlers }: RoomTransportOptions): RoomTransport {
  let socket: WebSocket | null = null;
  let closedByUser = false;
  let everJoined = false;
  let attempt = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingConnect: { resolve: () => void; reject: (error: Error) => void } | null = null;
  let connectTimer: ReturnType<typeof setTimeout> | null = null;

  const settleConnect = (error: Error | null) => {
    const pending = pendingConnect;
    if (!pending) return;
    pendingConnect = null;
    if (connectTimer) clearTimeout(connectTimer);
    connectTimer = null;
    if (error) pending.reject(error);
    else pending.resolve();
  };

  const scheduleReconnect = () => {
    if (closedByUser || reconnectTimer) return;
    const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)] ?? 10_000;
    attempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      open();
    }, delay);
  };

  const handleServerMessage = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    let message: unknown;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (!isRecord(message) || (message.room !== undefined && message.room !== roomCode)) return;
    switch (message.t) {
      case 'joined': {
        attempt = 0;
        const firstJoin = !everJoined;
        everJoined = true;
        if (firstJoin) settleConnect(null);
        else handlers.onStatus('connected', null);
        return;
      }
      case 'presence':
        handlers.onPresence(parseMembers(message.members));
        return;
      case 'msg': {
        const envelope = parseEnvelope(message.payload);
        if (envelope) handlers.onMessage(envelope);
        return;
      }
      case 'error': {
        const detail = typeof message.message === 'string' ? message.message : 'erreur du serveur';
        if (!everJoined) settleConnect(new Error(`Serveur temps réel : ${detail}`));
        return;
      }
      default:
        return;
    }
  };

  function open(): void {
    let ws: WebSocket;
    try {
      ws = new WebSocket(relayUrl);
    } catch (error) {
      if (!everJoined) settleConnect(new Error(`Connexion au serveur impossible (${String(error)}).`));
      else scheduleReconnect();
      return;
    }
    socket = ws;
    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          t: 'join',
          v: RELAY_PROTOCOL_VERSION,
          room: roomCode,
          member: { ...self, onlineAt: Date.now() },
        }),
      );
    };
    ws.onmessage = (event: MessageEvent) => handleServerMessage(event.data);
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      if (closedByUser) return;
      if (!everJoined) {
        settleConnect(new Error('Serveur temps réel injoignable. Vérifie ta connexion et réessaie.'));
        return;
      }
      handlers.onStatus('reconnecting', 'connexion au serveur perdue');
      scheduleReconnect();
    };
    // Une erreur est toujours suivie d'un « close », traité ci-dessus.
    ws.onerror = () => undefined;
  }

  return {
    kind: 'relay',
    connect() {
      return new Promise<void>((resolve, reject) => {
        pendingConnect = { resolve, reject };
        connectTimer = setTimeout(() => {
          settleConnect(new Error('Délai de connexion au serveur temps réel dépassé.'));
          closedByUser = true;
          socket?.close();
        }, CONNECT_TIMEOUT_MS);
        open();
      });
    },
    async send(envelope) {
      const ws = socket;
      if (!ws || ws.readyState !== WebSocket.OPEN) throw new Error('Serveur temps réel non connecté.');
      ws.send(JSON.stringify({ t: 'msg', room: roomCode, payload: envelope }));
    },
    async close() {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = null;
      settleConnect(new Error('Connexion annulée.'));
      const ws = socket;
      socket = null;
      if (!ws) return;
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'leave', room: roomCode }));
      ws.close(1000, 'leave');
    },
  };
}
