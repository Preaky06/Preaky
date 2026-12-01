/**
 * Tests de la mécanique centrale (données, règles, protocole et moteur de salon multijoueur).
 * Lancement : npm test
 *
 * La partie multijoueur fait dialoguer de vrais RoomEngine (hôte + invités) via un bus mémoire qui
 * sérialise chaque message en JSON, avec une horloge contrôlée pour simuler le chrono.
 */
import assert from 'node:assert/strict';
import { generateCustomTopic, getTopicById, getTopicsByPack, TOPIC_PACKS, TOPICS } from '../src/data/topics';
import {
  computeRoundPoints,
  createSeededRandom,
  dealPlacerWords,
  generateRoomCode,
  isValidGoal,
  normalizeRoomCode,
  normalizeText,
  parseJoinLink,
  requiredPlacements,
  roundOutcomes,
  validateNickname,
  wordsMatch,
} from '../src/logic/gameRules';
import type { RoomTransportFactory } from '../src/services/realtime';
import { RoomEngine } from '../src/services/roomEngine';
import type { RoomPersistence } from '../src/services/supabase';
import type { RoundDurationSec } from '../src/types/game';
import { parseEnvelope, type PresenceMember, type WireEnvelope } from '../src/types/protocol';

let passed = 0;

function test(name: string, run: () => void): void {
  run();
  passed += 1;
  console.log('  ✓', name);
}

async function asyncTest(name: string, run: () => Promise<void>): Promise<void> {
  await run();
  passed += 1;
  console.log('  ✓', name);
}

function defined<T>(value: T | null | undefined, label: string): T {
  assert.ok(value !== null && value !== undefined, `${label} manquant`);
  return value;
}

// ─── Données ─────────────────────────────────────────────────────────────────────
console.log('Données');

test('4 packs, 32 sujets, 8 par pack, identifiants uniques, prix conformes', () => {
  assert.equal(TOPIC_PACKS.length, 4);
  assert.equal(TOPICS.length, 32);
  for (const pack of TOPIC_PACKS) assert.equal(getTopicsByPack(pack.id).length, 8, pack.id);
  assert.equal(new Set(TOPICS.map((topic) => topic.id)).size, 32);
  assert.deepEqual(
    TOPIC_PACKS.map((pack) => [pack.id, pack.priceLabel]),
    [
      ['essentiels', 'Gratuit'],
      ['pack_entre_potes', '2,99 €'],
      ['pack_culture_pop', '2,99 €'],
      ['pack_piege_absolu', '3,99 €'],
    ],
  );
});

test('chaque vocabulaire de sujet contient au moins 12 mots uniques après normalisation', () => {
  for (const topic of TOPICS) {
    const keys = topic.wordPool.map((word) => normalizeText(word));
    assert.equal(new Set(keys).size, topic.wordPool.length, `doublon dans ${topic.id}`);
    assert.ok(topic.wordPool.length >= 12, topic.id);
  }
});

// ─── Règles ──────────────────────────────────────────────────────────────────────
console.log('Règles');

test('codes de salon', () => {
  assert.equal(normalizeRoomCode('mr-7kq'), 'MR-7KQ');
  assert.equal(normalizeRoomCode('7kq'), 'MR-7KQ');
  assert.equal(normalizeRoomCode('MR 7KQ'), 'MR-7KQ');
  assert.equal(normalizeRoomCode('MR-0OQ'), null);
  assert.equal(normalizeRoomCode('MR-7KQZ'), null);
  assert.equal(normalizeRoomCode('LI-7KQ'), 'MR-7KQ', 'anciens codes « Les Interdits » acceptés');
  for (let i = 0; i < 200; i += 1) {
    assert.match(generateRoomCode(), /^MR-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}$/);
  }
});

test("liens d'invitation (QR code) : mobile, Expo Go, web et code seul", () => {
  assert.equal(parseJoinLink('minederien://rejoindre/MR-7KQ'), 'MR-7KQ');
  assert.equal(parseJoinLink('exp://192.168.1.20:8081/--/rejoindre/MR-7KQ'), 'MR-7KQ');
  assert.equal(parseJoinLink('https://claude.ai/artifact/D6W7aNVGV3fufcH9xM9FYS#MR-7KQ'), 'MR-7KQ');
  assert.equal(parseJoinLink('minederien://rejoindre/mr-7kq?source=qr'), 'MR-7KQ');
  assert.equal(parseJoinLink('  7kq '), 'MR-7KQ');
  assert.equal(parseJoinLink('lesinterdits://rejoindre/LI-7KQ'), 'MR-7KQ');
  assert.equal(parseJoinLink('https://example.com/promo'), null);
  assert.equal(parseJoinLink('exp://192.168.1.20:8081'), null);
  assert.equal(parseJoinLink('minederien://rejoindre/MR-0O1'), null);
  assert.equal(parseJoinLink('lesinterdits://rejoindre/%E0%A4%A'), null);
});

test('correspondance tolérante des mots (casse, accents, tirets, articles, pluriels)', () => {
  assert.ok(wordsMatch('Hotel', 'hôtel'));
  assert.ok(wordsMatch('les cadeaux', 'cadeau'));
  assert.ok(wordsMatch('petit dejeuner', 'petit-déjeuner'));
  assert.ok(wordsMatch("file d attente", "file d'attente"));
  assert.ok(wordsMatch('SŒUR', 'sœur'));
  assert.ok(!wordsMatch('bus', 'bu'));
  assert.ok(!wordsMatch('', 'avion'));
  assert.ok(!wordsMatch('avions de chasse', 'avion'));
});

test('mots à placer : tirés du sujet, un mot différent par joueur (6 joueurs, tous les sujets)', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (const topic of TOPICS) {
    for (let seed = 0; seed < 100; seed += 1) {
      const dealt = dealPlacerWords(ids, topic.wordPool, createSeededRandom(seed));
      const words = ids.map((id) => defined(dealt[id], id));
      assert.equal(new Set(words).size, 6, `${topic.id} seed ${seed}`);
      assert.ok(words.every((word) => topic.wordPool.includes(word)), 'mots issus du vocabulaire du sujet');
    }
  }
  assert.throws(() => dealPlacerWords(['a', 'b'], ['seul'], createSeededRandom(1)));
  assert.throws(() => dealPlacerWords(['a', 'b'], ['avion', 'Avions'], createSeededRandom(1)), 'doublons fusionnés');
});

test('objectif : 3 fois minimum, réglable jusqu’à 10, ou le plus possible (3 minimum)', () => {
  assert.equal(isValidGoal({ kind: 'quota', times: 2 }), false);
  assert.equal(isValidGoal({ kind: 'quota', times: 3 }), true);
  assert.equal(isValidGoal({ kind: 'quota', times: 10 }), true);
  assert.equal(isValidGoal({ kind: 'quota', times: 11 }), false);
  assert.equal(isValidGoal({ kind: 'quota', times: 3.5 }), false);
  assert.equal(isValidGoal({ kind: 'max' }), true);
  assert.equal(requiredPlacements({ kind: 'max' }), 3);
  assert.equal(requiredPlacements({ kind: 'quota', times: 6 }), 6);
});

test('points et issues : objectif atteint, plafonné, raté, grillé, minimum du « plus possible »', () => {
  const quota3 = { kind: 'quota', times: 3 } as const;
  const missions = {
    a: { count: 5, caughtBy: null },
    b: { count: 6, caughtBy: 'a' },
    c: { count: 2, caughtBy: null },
  };
  const points = computeRoundPoints(['a', 'b', 'c'], quota3, missions, { a: 1 });
  assert.deepEqual(points.a, { mission: 3, detective: 2, total: 5 }, 'plafonné à l’objectif + un joueur grillé');
  assert.deepEqual(points.b, { mission: 0, detective: 0, total: 0 }, 'grillé : rien');
  assert.deepEqual(points.c, { mission: 0, detective: 0, total: 0 }, 'objectif non atteint');
  assert.deepEqual(roundOutcomes(['a', 'b', 'c'], quota3, missions), { a: 'won', b: 'lost', c: 'draw' });
  assert.equal(
    computeRoundPoints(['a'], { kind: 'quota', times: 6 }, { a: { count: 6, caughtBy: null } }, {}).a?.total,
    6,
    'objectif plus exigeant = plus de points',
  );
  const max = computeRoundPoints(
    ['a', 'b', 'c'],
    { kind: 'max' },
    { a: { count: 7, caughtBy: null }, b: { count: 2, caughtBy: null }, c: { count: 9, caughtBy: 'a' } },
    {},
  );
  assert.equal(max.a?.total, 7, '1 point par placement');
  assert.equal(max.b?.total, 0, 'moins de 3 placements : mission ratée');
  assert.equal(max.c?.total, 0, 'grillé : tout est perdu');
});

test('validation du pseudo', () => {
  assert.notEqual(validateNickname('L'), null);
  assert.equal(validateNickname('Léa'), null);
  assert.notEqual(validateNickname('!!!'), null);
});

// ─── Générateur VIP ──────────────────────────────────────────────────────────────
console.log('Générateur de sujets personnalisés');

test('vivier >= 10 mots, déterministe, assez de mots pour 6 joueurs', () => {
  const themes = ['Road trip en voiture', 'Soirée raclette', 'Mariage de ma cousine', 'Zorglub'];
  for (const theme of themes) {
    const topic = generateCustomTopic(theme);
    assert.deepEqual(generateCustomTopic(theme), topic);
    assert.equal(topic.packId, 'custom');
    assert.ok(topic.wordPool.length >= 10, theme);
    assert.equal(new Set(topic.wordPool.map((word) => normalizeText(word))).size, topic.wordPool.length);
    const dealt = dealPlacerWords(['a', 'b', 'c', 'd', 'e', 'f'], topic.wordPool, createSeededRandom(3));
    assert.equal(new Set(Object.values(dealt)).size, 6);
  }
  assert.throws(() => generateCustomTopic('  a '));
});

// ─── Protocole ───────────────────────────────────────────────────────────────────
console.log('Protocole');

test('les messages invalides ou d’une autre version sont rejetés', () => {
  const base = { room: 'MR-7KQ', from: 'x', sentAt: 1 };
  assert.equal(parseEnvelope({ ...base, v: 2, msg: { type: 'leave' } }), null, 'ancienne version refusée');
  assert.equal(parseEnvelope({ ...base, v: 3, msg: { type: 'action', action: { type: 'guess', roundId: 'r' } } }), null);
  assert.equal(parseEnvelope({ ...base, v: 3, msg: { type: 'action', action: { type: 'place', roundId: 'r', delta: 3 } } }), null);
  assert.equal(
    parseEnvelope({ ...base, v: 3, msg: { type: 'action', action: { type: 'accuse', roundId: 'r', targetId: 'y', word: null } } }),
    null,
    'actions de l’ancienne variante refusées',
  );
  assert.ok(parseEnvelope({ ...base, v: 3, msg: { type: 'action', action: { type: 'place', roundId: 'r', delta: -1 } } }));
  assert.ok(parseEnvelope({ ...base, v: 3, msg: { type: 'hello', nickname: 'Léa' } }));
});

// ─── Simulation multijoueur ──────────────────────────────────────────────────────
let clockOffset = 0;
const realNow = Date.now.bind(Date);
Date.now = () => realNow() + clockOffset;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Endpoint {
  self: PresenceMember;
  onMessage(envelope: WireEnvelope): void;
  onPresence(members: PresenceMember[]): void;
}

const bus = new Map<string, Set<Endpoint>>();
const wireLog: WireEnvelope[] = [];
let dropNextHandTo: string | null = null;

function publishPresence(code: string): void {
  const endpoints = bus.get(code) ?? new Set<Endpoint>();
  const members = [...endpoints].map((endpoint) => endpoint.self);
  endpoints.forEach((endpoint) => setTimeout(() => endpoint.onPresence(members), 0));
}

const transportFactory: RoomTransportFactory = ({ roomCode, self, handlers }) => {
  const endpoint: Endpoint = { self, onMessage: handlers.onMessage, onPresence: handlers.onPresence };
  return {
    kind: 'local',
    async connect() {
      const endpoints = bus.get(roomCode) ?? new Set<Endpoint>();
      endpoints.add(endpoint);
      bus.set(roomCode, endpoints);
      publishPresence(roomCode);
    },
    async send(envelope) {
      const delivered = parseEnvelope(JSON.parse(JSON.stringify(envelope)));
      assert.ok(delivered, 'message sérialisable et valide');
      wireLog.push(delivered);
      const msg = delivered.msg;
      if (dropNextHandTo && msg.type === 'private_hand' && msg.to === dropNextHandTo) {
        dropNextHandTo = null;
        return;
      }
      for (const other of bus.get(roomCode) ?? []) {
        if (other !== endpoint) setTimeout(() => other.onMessage(delivered), 0);
      }
    },
    async close() {
      bus.get(roomCode)?.delete(endpoint);
      publishPresence(roomCode);
    },
  };
};

const persistenceCalls: string[] = [];
const persistence: RoomPersistence = {
  enabled: true,
  registerRoom: async () => {
    persistenceCalls.push('register');
    return { ok: true, roomDbId: 'db-room' };
  },
  updateRoom: async (_roomDbId, patch) => {
    persistenceCalls.push(`update:${JSON.stringify(patch)}`);
    return { ok: true };
  },
  syncPlayers: async () => {
    persistenceCalls.push('players');
    return { ok: true };
  },
  recordRound: async (_roomDbId, result) => {
    persistenceCalls.push(`round:${result.endReason}`);
    return { ok: true };
  },
  closeRoom: async () => {
    persistenceCalls.push('close');
    return { ok: true };
  },
};

const newEngine = () => new RoomEngine({ createTransport: transportFactory, persistence, transportKind: 'local' });
const allowAll = () => true;

async function main(): Promise<void> {
  console.log('Moteur multijoueur');

  await asyncTest('duel complet : sujet verrouillé, objectif réglable, mots du sujet privés, compteurs secrets, devinettes, chrono, scores', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    const guest = newEngine();
    assert.deepEqual(await host.createRoom({ playerId: 'host', nickname: 'Léa' }), { ok: true });
    const code = defined(host.getSnapshot().code, 'code');
    assert.deepEqual(await guest.joinRoom(code.slice(3).toLowerCase(), { playerId: 'guest', nickname: 'Max' }), {
      ok: true,
    });
    await sleep(30);
    assert.deepEqual(
      host.getSnapshot().room?.players.map((player) => player.nickname),
      ['Léa', 'Max'],
    );
    assert.deepEqual(guest.getSnapshot().room?.settings.goal, { kind: 'quota', times: 3 }, 'objectif par défaut : 3 fois');

    // Seul l'hôte a besoin des packs : un sujet verrouillé est refusé côté hôte.
    host.setTopicGate((topic) => topic.packId === 'essentiels');
    assert.equal(host.updateSettings({ topicChoice: { kind: 'fixed', topicId: 'pop-series' } }).ok, false);
    assert.ok(host.updateSettings({ topicChoice: { kind: 'fixed', topicId: 'ess-voisins' } }).ok);
    // Objectif : 3 minimum, 10 maximum ; durée parmi 2, 3 ou 5 minutes.
    assert.equal(host.updateSettings({ goal: { kind: 'quota', times: 2 } }).ok, false);
    assert.equal(host.updateSettings({ goal: { kind: 'quota', times: 11 } }).ok, false);
    assert.equal(host.updateSettings({ durationSec: 90 as RoundDurationSec }).ok, false);
    assert.ok(host.updateSettings({ goal: { kind: 'quota', times: 4 }, durationSec: 120 }).ok);
    await sleep(30);
    assert.deepEqual(guest.getSnapshot().room?.settings.goal, { kind: 'quota', times: 4 });
    assert.ok(persistenceCalls.some((call) => call.startsWith('update:') && call.includes('"times":4')));

    const wireStart = wireLog.length;
    assert.deepEqual(host.startRound(), { ok: true });
    await sleep(30);
    const guestRound = defined(guest.getSnapshot().room?.round, 'manche invité');
    assert.equal(guestRound.topic.title, 'Les voisins');
    assert.ok(!('wordPool' in guestRound.topic), 'le vocabulaire du sujet ne circule jamais');
    assert.deepEqual(guestRound.goal, { kind: 'quota', times: 4 });
    const hostHand = defined(host.getSnapshot().myHand, 'main hôte');
    const guestHand = defined(guest.getSnapshot().myHand, 'main invité');
    const pool = defined(getTopicById('ess-voisins'), 'sujet').wordPool;
    assert.ok(pool.includes(hostHand.word) && pool.includes(guestHand.word), 'mots tirés du sujet');
    assert.notEqual(hostHand.word, guestHand.word);
    assert.equal(guestHand.playerId, 'guest');
    assert.deepEqual([guestHand.count, guestHand.caughtBy], [0, null]);

    // L'invité place son mot : son compteur bouge, mais rien ne fuit dans l'état public.
    for (let i = 0; i < 5; i += 1) await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: -1 }));
    await sleep(60);
    assert.equal(guest.getSnapshot().myHand?.count, 4);
    const publicTraffic = JSON.stringify(
      wireLog.slice(wireStart).filter((envelope) => envelope.msg.type === 'room_state' || envelope.msg.type === 'notice'),
    );
    assert.ok(!publicTraffic.includes(guestHand.word) && !publicTraffic.includes(hostHand.word), 'mots jamais publics');
    assert.ok(!publicTraffic.includes('"count"'), 'compteurs jamais publics');
    assert.ok(
      wireLog.slice(wireStart).every((envelope) => envelope.msg.type !== 'private_hand' || envelope.msg.to === 'guest'),
      'chaque main ne part que vers son joueur (l’hôte joue en local)',
    );

    // Devinettes : soi-même refusé, erreur décomptée, puis l'hôte se fait griller.
    assert.equal((await guest.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'guest', word: 'x' }))).ok, true);
    await sleep(30);
    assert.ok(guest.getSnapshot().notices.some((notice) => notice.message.includes('pas le tien')));
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'guest', word: 'zzzz' }));
    assert.equal(host.getSnapshot().lastGuessFeedback?.outcome, 'wrong');
    assert.equal(host.getSnapshot().lastGuessFeedback?.errorsLeft, 2);
    await host.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'host', word: hostHand.word.toUpperCase() }));
    await sleep(60);
    assert.equal(guest.getSnapshot().lastGuessFeedback?.outcome, 'correct');
    assert.equal(host.getSnapshot().myHand?.caughtBy, 'guest');
    assert.equal(guest.getSnapshot().room?.round?.caughtBy.host, 'guest');
    assert.ok(host.getSnapshot().notices.some((notice) => notice.message.includes(hostHand.word)));
    assert.equal((await host.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }))).ok, false, 'grillé : plus de placement');
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'host', word: hostHand.word }));
    await sleep(30);
    assert.equal(guest.getSnapshot().lastGuessFeedback?.outcome, 'already_caught');
    assert.equal(guest.getSnapshot().lastGuessFeedback?.errorsLeft, 3, 'pas de pénalité');

    // Fin du chrono (2 min) : bilan et scores.
    clockOffset += 121_000;
    await sleep(400);
    const result = defined(guest.getSnapshot().room?.lastResult, 'résultat');
    assert.equal(guest.getSnapshot().room?.phase, 'round_over');
    assert.equal(result.endReason, 'time_up');
    assert.deepEqual(result.goal, { kind: 'quota', times: 4 });
    const guestReveal = defined(result.hands.find((hand) => hand.playerId === 'guest'), 'bilan invité');
    assert.deepEqual(
      [guestReveal.word, guestReveal.count, guestReveal.caughtBy, guestReveal.success],
      [guestHand.word, 4, null, true],
    );
    const hostReveal = defined(result.hands.find((hand) => hand.playerId === 'host'), 'bilan hôte');
    assert.deepEqual([hostReveal.count, hostReveal.caughtBy, hostReveal.success], [1, 'guest', false]);
    assert.deepEqual(result.points.guest, { mission: 4, detective: 2, total: 6 });
    assert.deepEqual(result.points.host, { mission: 0, detective: 0, total: 0 });
    assert.equal(result.standings[0]?.playerId, 'guest');
    assert.deepEqual(
      result.standings.map((s) => [s.playerId, s.missionsWon, s.timesCaught, s.catches]),
      [
        ['guest', 1, 0, 1],
        ['host', 0, 1, 0],
      ],
    );
    assert.ok(persistenceCalls.includes('round:time_up'));

    // Manche 2 : le lanceur de conversation tourne ; l'hôte arrête la manche.
    assert.ok(host.startRound().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.round?.starterId, 'guest');
    assert.ok(host.endRoundAsHost().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.lastResult?.endReason, 'host_ended');

    assert.ok(host.returnToLobby().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.phase, 'lobby');
    await host.leaveRoom();
    await sleep(30);
    assert.equal(guest.getSnapshot().status, 'closed');
    assert.ok(persistenceCalls.includes('close'));
  });

  await asyncTest('groupe : rotation, joueurs simulés, spectateur tardif, salon plein, expulsion', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    await host.createRoom({ playerId: 'h2', nickname: 'Hôte' });
    const code = defined(host.getSnapshot().code, 'code');
    const guest = newEngine();
    await guest.joinRoom(code, { playerId: 'g2', nickname: 'Hôte' });
    await sleep(30);
    assert.deepEqual(
      host.getSnapshot().room?.players.map((player) => player.nickname),
      ['Hôte', 'Hôte 2'],
      'pseudos dédoublonnés',
    );
    assert.ok(host.addBot().ok);
    assert.equal(host.startRound().ok, false, 'un duel à 3 est refusé');
    assert.ok(host.updateSettings({ mode: 'group_rotation', goal: { kind: 'max' }, durationSec: 120 }).ok);
    assert.ok(host.startRound().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.round?.participantIds.length, 3);

    const late = newEngine();
    await late.joinRoom(code, { playerId: 'late', nickname: 'Tard' });
    await sleep(30);
    assert.ok(!late.getSnapshot().room?.round?.participantIds.includes('late'));
    assert.equal(late.getSnapshot().myHand, null);

    // Le joueur simulé joue pendant quelques secondes, puis le chrono se termine.
    for (let i = 0; i < 6; i += 1) {
      clockOffset += 1_100;
      await sleep(300);
    }
    clockOffset += 121_000;
    await sleep(400);
    const result = defined(host.getSnapshot().room?.lastResult, 'résultat de groupe');
    assert.ok(result.endReason === 'time_up' || result.endReason === 'all_caught');
    assert.equal(result.hands.length, 3);

    host.returnToLobby();
    assert.ok(host.addBot().ok);
    assert.ok(host.addBot().ok);
    assert.equal(host.getSnapshot().room?.players.length, 6);
    assert.equal(host.addBot().ok, false);
    const seventh = newEngine();
    assert.deepEqual(await seventh.joinRoom(code, { playerId: 'p7', nickname: 'Septième' }), {
      ok: false,
      error: 'Salon complet (6 joueurs maximum).',
    });
    assert.ok(host.removePlayer('late').ok);
    await sleep(30);
    assert.equal(late.getSnapshot().status, 'closed');
    await host.leaveRoom();
  });

  await asyncTest('le plus possible : 3 placements minimum, puis 1 point chacun ; fin dès que tout le monde est grillé', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    const guest = newEngine();
    await host.createRoom({ playerId: 'hm', nickname: 'Léa' });
    await guest.joinRoom(defined(host.getSnapshot().code, 'code'), { playerId: 'gm', nickname: 'Max' });
    await sleep(30);
    assert.ok(host.updateSettings({ goal: { kind: 'max' } }).ok);
    assert.ok(host.startRound().ok);
    await sleep(40);
    for (let i = 0; i < 5; i += 1) await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    for (let i = 0; i < 2; i += 1) await host.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await sleep(60);
    clockOffset += 200_000;
    await sleep(400);
    const first = defined(host.getSnapshot().room?.lastResult, 'résultat 1');
    assert.equal(first.endReason, 'time_up');
    assert.equal(first.points.gm?.total, 5);
    assert.equal(first.points.hm?.total, 0, '2 placements : sous le minimum de 3');

    // Manche 2 : chacun grille l'autre, la manche s'arrête aussitôt.
    assert.ok(host.startRound().ok);
    await sleep(40);
    const hostWord = defined(host.getSnapshot().myHand?.word, 'mot hôte 2');
    const guestWord = defined(guest.getSnapshot().myHand?.word, 'mot invité 2');
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'hm', word: hostWord }));
    await sleep(40);
    assert.equal(host.getSnapshot().room?.phase, 'playing', 'un seul joueur grillé : la manche continue');
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'gm', word: guestWord }));
    await sleep(60);
    const second = defined(guest.getSnapshot().room?.lastResult, 'résultat 2');
    assert.equal(second.endReason, 'all_caught');
    assert.equal(second.points.gm?.total, 2);
    assert.equal(second.points.hm?.total, 2);
    await host.leaveRoom();
  });

  await asyncTest('message perdu : le mot secret est redemandé et rattrapé', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    const guest = newEngine();
    await host.createRoom({ playerId: 'h3', nickname: 'Hôte' });
    await guest.joinRoom(defined(host.getSnapshot().code, 'code'), { playerId: 'g3', nickname: 'Invité' });
    await sleep(30);
    dropNextHandTo = 'g3';
    host.startRound();
    await sleep(300);
    assert.ok(guest.getSnapshot().room?.round, 'manche reçue');
    assert.equal(guest.getSnapshot().myHand, null, 'message perdu');
    await sleep(1_800);
    assert.ok(guest.getSnapshot().myHand?.word, 'rattrapé');
    await host.leaveRoom();
  });

  await asyncTest('code inexistant : échec propre après délai', async () => {
    const lonely = newEngine();
    const outcome = await lonely.joinRoom('MR-ZZZ', { playerId: 'x', nickname: 'Seul' });
    assert.equal(outcome.ok, false);
    assert.equal(lonely.getSnapshot().status, 'error');
  });

  console.log(`\n${passed} tests OK`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
