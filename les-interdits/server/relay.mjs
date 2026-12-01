// @ts-check
/**
 * Serveur de Mine de rien : sert la version web de l'app (dossier `dist/`) et relaie le temps réel
 * des salons sur WebSocket (`/ws`). Il ne connaît rien des règles du jeu : l'appareil de l'hôte
 * reste l'autorité, le serveur se contente de diffuser les messages d'un salon à ses autres
 * membres et de tenir la liste de présence (qui est connecté).
 *
 * Protocole relais v1 (JSON) :
 *   client → serveur : { t: 'join', room, member } | { t: 'msg', room, payload } | { t: 'leave', room }
 *   serveur → client : { t: 'joined', room } | { t: 'presence', room, members } | { t: 'msg', room, payload }
 *                      | { t: 'error', message }
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { WebSocketServer } from 'ws';

/** Même alphabet que l'app (src/logic/gameRules.ts) : MR- + 3 caractères sans ambiguïté. */
const ROOM_CODE = /^MR-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}$/;
const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_MEMBERS_PER_ROOM = 16;
const MAX_ROOMS_PER_SOCKET = 3;
const RATE_WINDOW_MS = 5_000;
const RATE_MAX_MESSAGES = 150;
const HEARTBEAT_MS = 25_000;

/** @type {Record<string, string>} */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

/**
 * @typedef {{ playerId: string, nickname: string, isHost: boolean, onlineAt: number }} Member
 * @typedef {{ rooms: Set<string>, alive: boolean, windowStart: number, count: number }} ClientState
 * @typedef {import('ws').WebSocket} Socket
 */

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** @param {unknown} raw @returns {Member | null} */
function parseMember(raw) {
  if (!isRecord(raw)) return null;
  const { playerId, nickname, isHost, onlineAt } = raw;
  if (typeof playerId !== 'string' || playerId.length === 0 || playerId.length > 64) return null;
  if (typeof nickname !== 'string' || nickname.length === 0 || nickname.length > 40) return null;
  if (typeof isHost !== 'boolean' || typeof onlineAt !== 'number') return null;
  return { playerId, nickname, isHost, onlineAt };
}

/**
 * @param {{ staticDir: string, log?: Pick<Console, 'info' | 'warn'> }} options
 */
export function createLesInterditsServer({ staticDir, log = console }) {
  const root = resolve(staticDir);
  /** @type {Map<string, Map<Socket, Member>>} */
  const rooms = new Map();
  /** @type {WeakMap<Socket, ClientState>} */
  const states = new WeakMap();

  // ─── Fichiers statiques (version web) ─────────────────────────────────────────

  /** @param {string} filePath */
  async function fileExists(filePath) {
    try {
      return (await stat(filePath)).isFile();
    } catch {
      return false;
    }
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  async function handleHttp(req, res) {
    const method = req.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    } catch {
      res.writeHead(400).end('Requête invalide');
      return;
    }
    if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return;
    }
    let filePath = resolve(join(root, pathname));
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (!(await fileExists(filePath))) {
      const indexInDir = join(filePath, 'index.html');
      const appIndex = join(root, 'index.html');
      if (await fileExists(indexInDir)) filePath = indexInDir;
      else if (extname(pathname) !== '') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Introuvable');
        return;
      } else if (await fileExists(appIndex)) filePath = appIndex;
      else {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Version web non construite : lance « npm run build:web ».');
        return;
      }
    }
    const immutable = pathname.startsWith('/_expo/static/') || pathname.startsWith('/assets/');
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(filePath)
      .on('error', () => res.destroy())
      .pipe(res);
  }

  const server = createServer((req, res) => {
    handleHttp(req, res).catch((error) => {
      log.warn('[http]', error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });

  // ─── Relais temps réel ────────────────────────────────────────────────────────

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_PAYLOAD_BYTES });

  /** @param {Socket} socket @param {unknown} message */
  function send(socket, message) {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  }

  /** @param {string} room */
  function broadcastPresence(room) {
    const members = rooms.get(room);
    if (!members) return;
    /** @type {Map<string, Member>} */
    const byPlayer = new Map();
    for (const member of members.values()) {
      const known = byPlayer.get(member.playerId);
      if (!known || member.onlineAt > known.onlineAt) byPlayer.set(member.playerId, member);
    }
    const payload = { t: 'presence', room, members: [...byPlayer.values()] };
    for (const socket of members.keys()) send(socket, payload);
  }

  /** @param {string} room @param {Socket} socket */
  function removeMember(room, socket) {
    const members = rooms.get(room);
    states.get(socket)?.rooms.delete(room);
    if (!members || !members.delete(socket)) return;
    if (members.size === 0) rooms.delete(room);
    else broadcastPresence(room);
  }

  /** @param {ClientState} state */
  function withinRate(state) {
    const now = Date.now();
    if (now - state.windowStart > RATE_WINDOW_MS) {
      state.windowStart = now;
      state.count = 0;
    }
    state.count += 1;
    return state.count <= RATE_MAX_MESSAGES;
  }

  wss.on('connection', (socket) => {
    /** @type {ClientState} */
    const state = { rooms: new Set(), alive: true, windowStart: Date.now(), count: 0 };
    states.set(socket, state);
    socket.on('pong', () => {
      state.alive = true;
    });
    socket.on('message', (data, isBinary) => {
      if (isBinary) return send(socket, { t: 'error', message: 'Messages binaires refusés.' });
      if (!withinRate(state)) return send(socket, { t: 'error', message: 'Trop de messages : ralentis.' });
      /** @type {unknown} */
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return send(socket, { t: 'error', message: 'Message illisible.' });
      }
      if (!isRecord(message) || typeof message.room !== 'string' || !ROOM_CODE.test(message.room)) {
        return send(socket, { t: 'error', message: 'Code de salon invalide.' });
      }
      const room = message.room;
      switch (message.t) {
        case 'join': {
          const member = parseMember(message.member);
          if (!member) return send(socket, { t: 'error', message: 'Présence invalide.' });
          if (!state.rooms.has(room) && state.rooms.size >= MAX_ROOMS_PER_SOCKET) {
            return send(socket, { t: 'error', message: 'Trop de salons ouverts sur cette connexion.' });
          }
          const members = rooms.get(room) ?? new Map();
          if (!members.has(socket) && members.size >= MAX_MEMBERS_PER_ROOM) {
            return send(socket, { t: 'error', message: 'Salon plein côté serveur.' });
          }
          members.set(socket, member);
          rooms.set(room, members);
          state.rooms.add(room);
          send(socket, { t: 'joined', room });
          broadcastPresence(room);
          return undefined;
        }
        case 'msg': {
          const members = rooms.get(room);
          if (!members || !members.has(socket)) return send(socket, { t: 'error', message: 'Rejoins le salon avant d’écrire.' });
          const relayed = JSON.stringify({ t: 'msg', room, payload: message.payload });
          for (const other of members.keys()) {
            if (other !== socket && other.readyState === other.OPEN) other.send(relayed);
          }
          return undefined;
        }
        case 'leave':
          removeMember(room, socket);
          return undefined;
        default:
          return send(socket, { t: 'error', message: 'Type de message inconnu.' });
      }
    });
    socket.on('close', () => {
      for (const room of [...state.rooms]) removeMember(room, socket);
    });
    socket.on('error', (error) => log.warn('[ws]', error.message));
  });

  // Détecte les connexions mortes (téléphone en veille, réseau coupé) et libère leur présence.
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      const state = states.get(socket);
      if (!state) continue;
      if (!state.alive) {
        socket.terminate();
        continue;
      }
      state.alive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);

  return {
    server,
    rooms,
    /** @returns {Promise<void>} */
    close() {
      clearInterval(heartbeat);
      for (const socket of wss.clients) socket.terminate();
      return new Promise((done) => {
        wss.close(() => server.close(() => done()));
      });
    },
  };
}
