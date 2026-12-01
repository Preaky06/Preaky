import type { RealtimeChannel } from '@supabase/supabase-js';
import { randomId } from '../logic/gameRules';
import {
  parseEnvelope,
  parsePresenceMember,
  type PresenceMember,
  type WireEnvelope,
} from '../types/protocol';
import { createRelayTransport } from './relayTransport';
import { getSupabaseClient, type LesInterditsSupabaseClient } from './supabase';

/**
 * Transport temps réel d'un salon, choisi automatiquement dans cet ordre :
 * - `supabase` : Realtime Channels (Broadcast pour les messages, Presence pour les connexions) ;
 * - `relay` : serveur WebSocket de Mine de rien (server/relay.mjs), par exemple hébergé sur Render ;
 * - `local` : moteur de repli sans serveur. Sur le web, il relie les onglets du même navigateur via
 *   BroadcastChannel ; sur mobile, il fonctionne en solo (hôte + joueurs simulés).
 */
export type TransportKind = 'supabase' | 'relay' | 'local';
export type TransportStatus = 'connected' | 'reconnecting' | 'closed';

export interface RoomTransportHandlers {
  onMessage(envelope: WireEnvelope): void;
  onPresence(members: PresenceMember[]): void;
  onStatus(status: TransportStatus, detail: string | null): void;
}

export interface RoomTransportOptions {
  roomCode: string;
  self: PresenceMember;
  handlers: RoomTransportHandlers;
}

export interface RoomTransport {
  readonly kind: TransportKind;
  connect(): Promise<void>;
  send(envelope: WireEnvelope): Promise<void>;
  close(): Promise<void>;
}

export type RoomTransportFactory = (options: RoomTransportOptions) => RoomTransport;

const CONNECT_TIMEOUT_MS = 12_000;
const BROADCAST_EVENT = 'li-msg';

export function roomChannelName(roomCode: string): string {
  return `les-interdits:${roomCode}`;
}

export function hasCrossTabChannel(): boolean {
  return typeof globalThis.BroadcastChannel === 'function';
}

/**
 * Adresse du serveur relais :
 * - `EXPO_PUBLIC_RELAY_URL` (ex. wss://mine-de-rien.onrender.com/ws), pour l'app mobile ;
 * - sinon, pour la version web servie par le relais lui-même (`EXPO_PUBLIC_RELAY_SAME_ORIGIN=1`),
 *   l'adresse /ws du site courant.
 */
export function getRelayUrl(): string | null {
  const explicit = (process.env.EXPO_PUBLIC_RELAY_URL ?? '').trim();
  if (explicit.length > 0) return explicit;
  const sameOrigin = process.env.EXPO_PUBLIC_RELAY_SAME_ORIGIN === '1';
  const location = typeof window !== 'undefined' ? window.location : undefined;
  if (sameOrigin && location && typeof location.host === 'string' && location.host.length > 0) {
    return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  }
  return null;
}

export function getRealtimeKind(): TransportKind {
  if (getSupabaseClient()) return 'supabase';
  return getRelayUrl() ? 'relay' : 'local';
}

function dedupeMembers(members: PresenceMember[]): PresenceMember[] {
  const byId = new Map<string, PresenceMember>();
  for (const member of members) {
    const known = byId.get(member.playerId);
    if (!known || member.onlineAt > known.onlineAt) byId.set(member.playerId, member);
  }
  return [...byId.values()];
}

// ─── Supabase Realtime ──────────────────────────────────────────────────────────

function readPresenceMembers(channel: RealtimeChannel): PresenceMember[] {
  const members: PresenceMember[] = [];
  for (const metas of Object.values(channel.presenceState())) {
    for (const meta of metas) {
      const member = parsePresenceMember(meta);
      if (member) members.push(member);
    }
  }
  return dedupeMembers(members);
}

function createSupabaseTransport(
  db: LesInterditsSupabaseClient,
  { roomCode, self, handlers }: RoomTransportOptions,
): RoomTransport {
  let channel: RealtimeChannel | null = null;
  let closedByUser = false;

  return {
    kind: 'supabase',
    connect() {
      return new Promise<void>((resolve, reject) => {
        const ch = db.channel(roomChannelName(roomCode), {
          config: {
            broadcast: { self: false, ack: true },
            presence: { key: self.playerId, enabled: true },
          },
        });
        channel = ch;
        let settled = false;
        const fail = (message: string) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          channel = null;
          void db.removeChannel(ch);
          reject(new Error(message));
        };
        const timeout = setTimeout(
          () => fail('Délai de connexion au serveur temps réel dépassé.'),
          CONNECT_TIMEOUT_MS,
        );

        ch.on('broadcast', { event: BROADCAST_EVENT }, (message) => {
          const envelope = parseEnvelope(message['payload']);
          if (envelope) handlers.onMessage(envelope);
        });
        ch.on('presence', { event: 'sync' }, () => handlers.onPresence(readPresenceMembers(ch)));

        ch.subscribe((status, error) => {
          if (closedByUser) return;
          if (status === 'SUBSCRIBED') {
            ch.track({ ...self, onlineAt: Date.now() })
              .then((response) => {
                if (!settled) {
                  if (response !== 'ok') {
                    fail(`Présence refusée par Supabase (${response}).`);
                    return;
                  }
                  settled = true;
                  clearTimeout(timeout);
                  resolve();
                } else {
                  handlers.onStatus('connected', null);
                }
              })
              .catch((trackError: unknown) => {
                const message = trackError instanceof Error ? trackError.message : String(trackError);
                if (!settled) fail(`Présence refusée par Supabase (${message}).`);
                else handlers.onStatus('reconnecting', message);
              });
            return;
          }
          const detail = error?.message ?? status;
          if (!settled) {
            fail(`Connexion Supabase Realtime impossible (${detail}).`);
            return;
          }
          handlers.onStatus(status === 'CLOSED' ? 'closed' : 'reconnecting', detail);
        });
      });
    },
    async send(envelope) {
      if (!channel) throw new Error('Canal temps réel non connecté.');
      const response = await channel.send({ type: 'broadcast', event: BROADCAST_EVENT, payload: envelope });
      if (response !== 'ok') throw new Error(`Message non distribué (${response}).`);
    },
    async close() {
      closedByUser = true;
      const ch = channel;
      channel = null;
      if (!ch) return;
      try {
        await ch.untrack();
      } finally {
        await db.removeChannel(ch);
      }
    },
  };
}

// ─── Moteur local de repli ──────────────────────────────────────────────────────

type LocalPacket =
  | { kind: 'wire'; sender: string; envelope: WireEnvelope }
  | { kind: 'presence'; sender: string; op: 'join' | 'here' | 'leave'; member: PresenceMember };

interface LocalEndpoint {
  id: string;
  deliver(packet: LocalPacket): void;
}

/** Bus mémoire utilisé quand BroadcastChannel n'existe pas (React Native). */
const memoryRooms = new Map<string, Set<LocalEndpoint>>();

const PRESENCE_HEARTBEAT_MS = 2_000;
const PRESENCE_EXPIRY_MS = 6_500;

function parseLocalPacket(raw: unknown): LocalPacket | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const packet = raw as Record<string, unknown>;
  if (typeof packet.sender !== 'string') return null;
  if (packet.kind === 'wire') {
    const envelope = parseEnvelope(packet.envelope);
    return envelope ? { kind: 'wire', sender: packet.sender, envelope } : null;
  }
  if (packet.kind === 'presence') {
    const member = parsePresenceMember(packet.member);
    const op = packet.op;
    if (!member || (op !== 'join' && op !== 'here' && op !== 'leave')) return null;
    return { kind: 'presence', sender: packet.sender, op, member };
  }
  return null;
}

function createLocalTransport({ roomCode, self, handlers }: RoomTransportOptions): RoomTransport {
  const endpointId = randomId('ep');
  const name = roomChannelName(roomCode);
  const peers = new Map<string, { member: PresenceMember; lastSeen: number }>();
  let crossTab: BroadcastChannel | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let sweeper: ReturnType<typeof setInterval> | null = null;
  let open = false;

  const emitPresence = () => {
    handlers.onPresence(dedupeMembers([self, ...[...peers.values()].map((peer) => peer.member)]));
  };

  const receive = (packet: LocalPacket) => {
    if (!open || packet.sender === endpointId) return;
    if (packet.kind === 'wire') {
      handlers.onMessage(packet.envelope);
      return;
    }
    if (packet.op === 'leave') {
      if (peers.delete(packet.sender)) emitPresence();
      return;
    }
    const known = peers.has(packet.sender);
    peers.set(packet.sender, { member: packet.member, lastSeen: Date.now() });
    if (packet.op === 'join') post({ kind: 'presence', sender: endpointId, op: 'here', member: self });
    if (!known) emitPresence();
  };

  const endpoint: LocalEndpoint = { id: endpointId, deliver: receive };

  function post(packet: LocalPacket): void {
    if (crossTab) {
      crossTab.postMessage(packet);
      return;
    }
    for (const peer of memoryRooms.get(name) ?? []) {
      if (peer.id !== endpointId) setTimeout(() => peer.deliver(packet), 0);
    }
  }

  return {
    kind: 'local',
    async connect() {
      open = true;
      if (hasCrossTabChannel()) {
        try {
          crossTab = new BroadcastChannel(name);
          crossTab.onmessage = (event: MessageEvent<unknown>) => {
            const packet = parseLocalPacket(event.data);
            if (packet) receive(packet);
          };
        } catch (error) {
          // Cadre restreint (origine opaque) : on reste en solo sur le bus mémoire.
          console.warn('[realtime] BroadcastChannel indisponible, salon local en solo :', error);
          crossTab = null;
        }
      }
      if (!crossTab) {
        const endpoints = memoryRooms.get(name) ?? new Set<LocalEndpoint>();
        endpoints.add(endpoint);
        memoryRooms.set(name, endpoints);
      }
      post({ kind: 'presence', sender: endpointId, op: 'join', member: self });
      heartbeat = setInterval(
        () => post({ kind: 'presence', sender: endpointId, op: 'here', member: self }),
        PRESENCE_HEARTBEAT_MS,
      );
      sweeper = setInterval(() => {
        const now = Date.now();
        let changed = false;
        for (const [id, peer] of peers) {
          if (now - peer.lastSeen > PRESENCE_EXPIRY_MS) {
            peers.delete(id);
            changed = true;
          }
        }
        if (changed) emitPresence();
      }, 1_000);
      emitPresence();
    },
    async send(envelope) {
      if (!open) throw new Error('Salon local fermé.');
      post({ kind: 'wire', sender: endpointId, envelope });
    },
    async close() {
      if (!open) return;
      post({ kind: 'presence', sender: endpointId, op: 'leave', member: self });
      open = false;
      if (heartbeat) clearInterval(heartbeat);
      if (sweeper) clearInterval(sweeper);
      heartbeat = null;
      sweeper = null;
      peers.clear();
      if (crossTab) {
        crossTab.close();
        crossTab = null;
      } else {
        memoryRooms.get(name)?.delete(endpoint);
      }
    },
  };
}

/** Choisit automatiquement Supabase, puis le relais WebSocket, puis le moteur local. */
export const createRoomTransport: RoomTransportFactory = (options) => {
  const db = getSupabaseClient();
  if (db) return createSupabaseTransport(db, options);
  const relayUrl = getRelayUrl();
  return relayUrl ? createRelayTransport(relayUrl, options) : createLocalTransport(options);
};
