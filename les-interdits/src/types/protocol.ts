import type { NoticeTone, PrivateHand, PublicRoomState } from './game';

/**
 * Protocole d'échange temps réel (Supabase Broadcast, relais WebSocket ou moteur local).
 * L'hôte est l'autorité : il tire le mot, ne l'envoie qu'à l'orateur et arbitre les propositions.
 * v4 : jeu de devinettes (un orateur fait deviner un mot par manche).
 */
export const PROTOCOL_VERSION = 4;

export type ClientAction =
  /** Proposition tapée par un joueur qui devine. */
  | { type: 'guess'; roundId: string; word: string }
  /** L'orateur valide une réponse donnée à voix haute par `finderId`. */
  | { type: 'found'; roundId: string; finderId: string }
  /** L'orateur abandonne le mot (ou l'a prononcé par erreur). */
  | { type: 'pass'; roundId: string };

export type JoinRejectReason = 'room_full' | 'kicked';

export type WireMessage =
  | { type: 'hello'; nickname: string }
  | { type: 'leave' }
  | { type: 'action'; action: ClientAction }
  | { type: 'room_state'; state: PublicRoomState }
  | { type: 'private_hand'; to: string; hand: PrivateHand }
  | { type: 'notice'; to: string | null; tone: NoticeTone; message: string }
  | { type: 'join_rejected'; to: string; reason: JoinRejectReason }
  | { type: 'room_closed'; reason: string };

export interface WireEnvelope {
  v: typeof PROTOCOL_VERSION;
  room: string;
  from: string;
  sentAt: number;
  msg: WireMessage;
}

export interface PresenceMember {
  playerId: string;
  nickname: string;
  isHost: boolean;
  onlineAt: number;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

const NOTICE_TONES: readonly NoticeTone[] = ['info', 'success', 'warning', 'danger'];
const ROOM_PHASES: readonly string[] = ['lobby', 'playing', 'round_over'];

function isNoticeTone(value: unknown): value is NoticeTone {
  return typeof value === 'string' && (NOTICE_TONES as readonly string[]).includes(value);
}

function isJoinRejectReason(value: unknown): value is JoinRejectReason {
  return value === 'room_full' || value === 'kicked';
}

function isPlayerShape(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.nickname === 'string' &&
    typeof value.isHost === 'boolean' &&
    typeof value.isBot === 'boolean' &&
    typeof value.connected === 'boolean'
  );
}

/**
 * Validation structurelle des champs dont dépend l'UI. Le reste de l'objet est produit par la
 * même version du protocole (champ `v` vérifié dans l'enveloppe).
 */
function isPublicRoomState(value: unknown): value is PublicRoomState {
  if (!isRecord(value)) return false;
  const { code, hostId, version, hostNow, phase, players, settings, round, standings, lastResult } =
    value;
  return (
    typeof code === 'string' &&
    typeof hostId === 'string' &&
    typeof version === 'number' &&
    typeof hostNow === 'number' &&
    typeof phase === 'string' &&
    ROOM_PHASES.includes(phase) &&
    Array.isArray(players) &&
    players.every(isPlayerShape) &&
    isRecord(settings) &&
    (round === null || (isRecord(round) && typeof round.roundId === 'string')) &&
    (lastResult === null || (isRecord(lastResult) && typeof lastResult.roundId === 'string')) &&
    Array.isArray(standings)
  );
}

function isPrivateHand(value: unknown): value is PrivateHand {
  return (
    isRecord(value) &&
    typeof value.roundId === 'string' &&
    typeof value.playerId === 'string' &&
    typeof value.word === 'string'
  );
}

function parseClientAction(value: unknown): ClientAction | null {
  if (!isRecord(value) || typeof value.roundId !== 'string') return null;
  const { roundId } = value;
  switch (value.type) {
    case 'guess':
      return typeof value.word === 'string' ? { type: 'guess', roundId, word: value.word } : null;
    case 'found':
      return typeof value.finderId === 'string' ? { type: 'found', roundId, finderId: value.finderId } : null;
    case 'pass':
      return { type: 'pass', roundId };
    default:
      return null;
  }
}

function parseWireMessage(value: unknown): WireMessage | null {
  if (!isRecord(value)) return null;
  switch (value.type) {
    case 'hello':
      return typeof value.nickname === 'string' ? { type: 'hello', nickname: value.nickname } : null;
    case 'leave':
      return { type: 'leave' };
    case 'action': {
      const action = parseClientAction(value.action);
      return action ? { type: 'action', action } : null;
    }
    case 'room_state':
      return isPublicRoomState(value.state) ? { type: 'room_state', state: value.state } : null;
    case 'private_hand':
      return typeof value.to === 'string' && isPrivateHand(value.hand)
        ? { type: 'private_hand', to: value.to, hand: value.hand }
        : null;
    case 'notice':
      return isNullableString(value.to) && isNoticeTone(value.tone) && typeof value.message === 'string'
        ? { type: 'notice', to: value.to, tone: value.tone, message: value.message }
        : null;
    case 'join_rejected':
      return typeof value.to === 'string' && isJoinRejectReason(value.reason)
        ? { type: 'join_rejected', to: value.to, reason: value.reason }
        : null;
    case 'room_closed':
      return typeof value.reason === 'string' ? { type: 'room_closed', reason: value.reason } : null;
    default:
      return null;
  }
}

export function parseEnvelope(raw: unknown): WireEnvelope | null {
  if (!isRecord(raw)) return null;
  if (raw.v !== PROTOCOL_VERSION) return null;
  if (typeof raw.room !== 'string' || typeof raw.from !== 'string' || typeof raw.sentAt !== 'number') {
    return null;
  }
  const msg = parseWireMessage(raw.msg);
  if (!msg) return null;
  return { v: PROTOCOL_VERSION, room: raw.room, from: raw.from, sentAt: raw.sentAt, msg };
}

export function parsePresenceMember(raw: unknown): PresenceMember | null {
  if (!isRecord(raw)) return null;
  const { playerId, nickname, isHost, onlineAt } = raw;
  if (
    typeof playerId !== 'string' ||
    typeof nickname !== 'string' ||
    typeof isHost !== 'boolean' ||
    typeof onlineAt !== 'number'
  ) {
    return null;
  }
  return { playerId, nickname, isHost, onlineAt };
}
