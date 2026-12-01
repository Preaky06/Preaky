import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  GameMode,
  PlacerGoal,
  Player,
  PlayerStanding,
  RoomPhase,
  RoundDurationSec,
  RoundEndReason,
  RoundResult,
} from '../types/game';

/**
 * Client Supabase (Realtime Broadcast/Presence + persistance des salons).
 * Les variables EXPO_PUBLIC_* sont injectées par Expo au build : elles doivent être lues littéralement.
 */
const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

const PLACEHOLDER_MARKERS = ['votre-projet', 'votre-cle', 'your-project', 'your-anon-key', 'xxxx'];

export function isSupabaseConfigured(): boolean {
  if (SUPABASE_URL.length === 0 || SUPABASE_ANON_KEY.length < 20) return false;
  const lowered = `${SUPABASE_URL} ${SUPABASE_ANON_KEY}`.toLowerCase();
  if (PLACEHOLDER_MARKERS.some((marker) => lowered.includes(marker))) return false;
  return /^https?:\/\/[^\s/]+/.test(SUPABASE_URL);
}

type RoomStatus = RoomPhase | 'closed';

/** Objectif stocké en base : '3' à '10', ou 'max'. */
type GoalColumn = string;

function goalToColumn(goal: PlacerGoal): GoalColumn {
  return goal.kind === 'max' ? 'max' : String(goal.times);
}

type RoomRow = {
  id: string;
  code: string;
  host_player_id: string;
  host_nickname: string;
  mode: GameMode;
  placer_goal: GoalColumn;
  round_duration_sec: RoundDurationSec;
  status: RoomStatus;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
};

type RoomInsert = {
  code: string;
  host_player_id: string;
  host_nickname: string;
  mode: GameMode;
  placer_goal: GoalColumn;
  round_duration_sec: RoundDurationSec;
  status?: RoomStatus;
};

type RoomRowUpdate = {
  mode?: GameMode;
  placer_goal?: GoalColumn;
  round_duration_sec?: RoundDurationSec;
  status?: RoomStatus;
  closed_at?: string | null;
};

/** Modification d'un salon demandée par le moteur. */
export type RoomUpdate = {
  mode?: GameMode;
  goal?: PlacerGoal;
  durationSec?: RoundDurationSec;
  status?: RoomStatus;
};

type RoomPlayerRow = {
  id: string;
  room_id: string;
  player_id: string;
  nickname: string;
  is_host: boolean;
  is_bot: boolean;
  connected: boolean;
  total_points: number;
  joined_at: string;
  last_seen_at: string;
  updated_at: string;
};

type RoomPlayerInsert = {
  room_id: string;
  player_id: string;
  nickname: string;
  is_host: boolean;
  is_bot: boolean;
  connected: boolean;
  total_points: number;
  joined_at: string;
  last_seen_at: string;
};

type GameRoundRow = {
  id: string;
  room_id: string;
  round_key: string;
  round_number: number;
  topic_id: string;
  topic_title: string;
  topic_pack_id: string;
  end_reason: RoundEndReason;
  placer_goal: GoalColumn;
  started_at: string;
  ended_at: string;
  duration_ms: number;
  result: RoundResultJson;
  created_at: string;
  updated_at: string;
};

type GameRoundInsert = Omit<GameRoundRow, 'id' | 'created_at' | 'updated_at'>;

type RoundResultJson = {
  participants: string[];
  points: Record<string, number>;
  hands: { playerId: string; nickname: string; word: string; count: number; caughtBy: string | null; success: boolean }[];
};

export type Database = {
  public: {
    Tables: {
      rooms: { Row: RoomRow; Insert: RoomInsert; Update: RoomRowUpdate; Relationships: [] };
      room_players: {
        Row: RoomPlayerRow;
        Insert: RoomPlayerInsert;
        Update: Partial<RoomPlayerInsert>;
        Relationships: [
          {
            foreignKeyName: 'room_players_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      game_rounds: {
        Row: GameRoundRow;
        Insert: GameRoundInsert;
        Update: Partial<GameRoundInsert>;
        Relationships: [
          {
            foreignKeyName: 'game_rounds_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      close_stale_rooms: { Args: { max_age_hours?: number }; Returns: number };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type LesInterditsSupabaseClient = SupabaseClient<Database>;

let client: LesInterditsSupabaseClient | null = null;

/** Renvoie le client Supabase, ou null si l'application tourne en mode local. */
export function getSupabaseClient(): LesInterditsSupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      // Un lancement de manche en groupe émet jusqu'à 7 messages d'un coup (état public + 6 mots privés).
      realtime: { params: { eventsPerSecond: 40 } },
    });
  }
  return client;
}

// ─── Persistance des salons (best effort côté hôte) ─────────────────────────────

export type PersistOutcome = { ok: true } | { ok: false; message: string };
export type RegisterRoomOutcome =
  | { ok: true; roomDbId: string | null }
  | { ok: false; conflict: boolean; message: string };

export interface RegisterRoomInput {
  code: string;
  hostPlayerId: string;
  hostNickname: string;
  mode: GameMode;
  goal: PlacerGoal;
  durationSec: RoundDurationSec;
}

export interface RoomPersistence {
  readonly enabled: boolean;
  registerRoom(input: RegisterRoomInput): Promise<RegisterRoomOutcome>;
  updateRoom(roomDbId: string, patch: RoomUpdate): Promise<PersistOutcome>;
  syncPlayers(roomDbId: string, players: readonly Player[], standings: readonly PlayerStanding[]): Promise<PersistOutcome>;
  recordRound(roomDbId: string, result: RoundResult): Promise<PersistOutcome>;
  closeRoom(roomDbId: string): Promise<PersistOutcome>;
}

const UNIQUE_VIOLATION = '23505';

function failure(context: string, message: string): PersistOutcome {
  return { ok: false, message: `${context} : ${message}` };
}

function createSupabasePersistence(db: LesInterditsSupabaseClient): RoomPersistence {
  return {
    enabled: true,
    async registerRoom(input) {
      const { data, error } = await db
        .from('rooms')
        .insert({
          code: input.code,
          host_player_id: input.hostPlayerId,
          host_nickname: input.hostNickname,
          mode: input.mode,
          placer_goal: goalToColumn(input.goal),
          round_duration_sec: input.durationSec,
          status: 'lobby',
        })
        .select('id')
        .single();
      if (error) {
        return {
          ok: false,
          conflict: error.code === UNIQUE_VIOLATION,
          message: `Enregistrement du salon : ${error.message}`,
        };
      }
      return { ok: true, roomDbId: data.id };
    },
    async updateRoom(roomDbId, patch) {
      const row: RoomRowUpdate = {};
      if (patch.mode !== undefined) row.mode = patch.mode;
      if (patch.goal !== undefined) row.placer_goal = goalToColumn(patch.goal);
      if (patch.durationSec !== undefined) row.round_duration_sec = patch.durationSec;
      if (patch.status !== undefined) row.status = patch.status;
      const { error } = await db.from('rooms').update(row).eq('id', roomDbId);
      return error ? failure('Mise à jour du salon', error.message) : { ok: true };
    },
    async syncPlayers(roomDbId, players, standings) {
      if (players.length === 0) return { ok: true };
      const now = new Date().toISOString();
      const pointsById = new Map(standings.map((s) => [s.playerId, s.points]));
      const rows: RoomPlayerInsert[] = players.map((player) => ({
        room_id: roomDbId,
        player_id: player.id,
        nickname: player.nickname,
        is_host: player.isHost,
        is_bot: player.isBot,
        connected: player.connected,
        total_points: pointsById.get(player.id) ?? 0,
        joined_at: new Date(player.joinedAt).toISOString(),
        last_seen_at: now,
      }));
      const { error } = await db.from('room_players').upsert(rows, { onConflict: 'room_id,player_id' });
      return error ? failure('Synchronisation des joueurs', error.message) : { ok: true };
    },
    async recordRound(roomDbId, result) {
      const row: GameRoundInsert = {
        room_id: roomDbId,
        round_key: result.roundId,
        round_number: result.roundNumber,
        topic_id: result.topic.id,
        topic_title: result.topic.title,
        topic_pack_id: result.topic.packId,
        end_reason: result.endReason,
        placer_goal: goalToColumn(result.goal),
        started_at: new Date(result.startedAt).toISOString(),
        ended_at: new Date(result.endedAt).toISOString(),
        duration_ms: Math.max(0, Math.round(result.durationMs)),
        result: {
          participants: result.participantIds,
          points: Object.fromEntries(
            Object.entries(result.points).map(([playerId, breakdown]) => [playerId, breakdown.total]),
          ),
          hands: result.hands.map((hand) => ({
            playerId: hand.playerId,
            nickname: hand.nickname,
            word: hand.word,
            count: hand.count,
            caughtBy: hand.caughtBy,
            success: hand.success,
          })),
        },
      };
      const { error } = await db.from('game_rounds').insert(row);
      return error ? failure('Historique de manche', error.message) : { ok: true };
    },
    async closeRoom(roomDbId) {
      const { error } = await db
        .from('rooms')
        .update({ status: 'closed', closed_at: new Date().toISOString() })
        .eq('id', roomDbId);
      return error ? failure('Fermeture du salon', error.message) : { ok: true };
    },
  };
}

const LOCAL_PERSISTENCE: RoomPersistence = {
  enabled: false,
  registerRoom: () => Promise.resolve({ ok: true, roomDbId: null }),
  updateRoom: () => Promise.resolve({ ok: true }),
  syncPlayers: () => Promise.resolve({ ok: true }),
  recordRound: () => Promise.resolve({ ok: true }),
  closeRoom: () => Promise.resolve({ ok: true }),
};

export function createRoomPersistence(): RoomPersistence {
  const db = getSupabaseClient();
  return db ? createSupabasePersistence(db) : LOCAL_PERSISTENCE;
}
