/**
 * Tests de la mécanique centrale (données, règles, protocole et moteur de salon multijoueur).
 * Lancement : npm test
 *
 * La partie multijoueur fait dialoguer de vrais RoomEngine (hôte + invités) via un bus mémoire qui
 * sérialise chaque message en JSON, avec une horloge contrôlée pour simuler l'escalade.
 */
import assert from 'node:assert/strict';
import { generateCustomTopic, getTopicsByPack, TOPIC_PACKS, TOPICS } from '../src/data/topics';
import { PLACER_WORDS } from '../src/data/placerWords';
import {
  computePlacerPoints,
  computeRevealedCount,
  computeRoundPoints,
  createSeededRandom,
  dealForbiddenWords,
  dealPlacerWords,
  generateRoomCode,
  normalizeRoomCode,
  normalizeText,
  parseJoinLink,
  placerOutcomes,
  validateNickname,
  wordsMatch,
} from '../src/logic/gameRules';
import type { RoomTransportFactory } from '../src/services/realtime';
import { RoomEngine } from '../src/services/roomEngine';
import type { RoomPersistence } from '../src/services/supabase';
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

test('chaque vivier contient au moins 12 mots uniques après normalisation', () => {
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

test('distribution en duel : 10 mots distincts sur tous les sujets (200 tirages chacun)', () => {
  for (const topic of TOPICS) {
    for (let seed = 0; seed < 200; seed += 1) {
      const hands = dealForbiddenWords(topic.wordPool, ['a', 'b'], 5, createSeededRandom(seed));
      const a = defined(hands.a, 'main a');
      const b = defined(hands.b, 'main b');
      assert.equal(a.length, 5);
      assert.equal(new Set([...a, ...b]).size, 10, `${topic.id} seed ${seed}`);
    }
  }
});

test('distribution en groupe de 6 : jamais de doublon dans une même main', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (const topic of TOPICS) {
    for (let seed = 0; seed < 100; seed += 1) {
      const hands = dealForbiddenWords(topic.wordPool, ids, 5, createSeededRandom(seed));
      for (const id of ids) assert.equal(new Set(defined(hands[id], id)).size, 5);
    }
  }
});

test('escalade : 1 mot, puis +1 par intervalle, plafonné à 5', () => {
  const start = 1_000_000;
  const interval = 25_000;
  assert.equal(computeRevealedCount(start, start, interval, 5), 1);
  assert.equal(computeRevealedCount(start, start + 24_999, interval, 5), 1);
  assert.equal(computeRevealedCount(start, start + 25_000, interval, 5), 2);
  assert.equal(computeRevealedCount(start, start + 100_000, interval, 5), 5);
  assert.equal(computeRevealedCount(start, start + 999_999, interval, 5), 5);
});

test('barème des points', () => {
  const loss = computeRoundPoints(['a', 'b', 'c'], 'self_report', 'b', { a: 2 });
  assert.deepEqual(loss.a, { survival: 2, observation: 2, total: 4 });
  assert.deepEqual(loss.b, { survival: 0, observation: 0, total: 0 });
  assert.equal(computeRoundPoints(['a', 'b'], 'sudden_death', null, {}).a?.total, 1);
  const stopped = computeRoundPoints(['a', 'b'], 'host_ended', null, { b: 1 });
  assert.equal(stopped.a?.total, 0);
  assert.equal(stopped.b?.total, 1);
});

test('validation du pseudo', () => {
  assert.notEqual(validateNickname('L'), null);
  assert.equal(validateNickname('Léa'), null);
  assert.notEqual(validateNickname('!!!'), null);
});

console.log('Mode « Mot à placer »');

test('mots à placer : liste propre, un mot différent par joueur, jamais un mot du sujet', () => {
  assert.equal(new Set(PLACER_WORDS.map((word) => normalizeText(word))).size, PLACER_WORDS.length);
  assert.ok(PLACER_WORDS.length >= 90);
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (let seed = 0; seed < 300; seed += 1) {
    const dealt = dealPlacerWords(ids, createSeededRandom(seed), ['girafe', 'Pingouins']);
    const words = ids.map((id) => defined(dealt[id], id));
    assert.equal(new Set(words).size, 6);
    assert.ok(!words.includes('girafe') && !words.includes('pingouin'), 'mots du sujet exclus');
  }
  assert.throws(() => dealPlacerWords(['a', 'b'], createSeededRandom(1), [], ['seul']));
});

test('points et issues : objectif N fois, le plus possible, joueur grillé', () => {
  const quota = { kind: 'quota', times: 3 } as const;
  const missions = {
    a: { count: 3, caughtBy: null },
    b: { count: 5, caughtBy: 'a' },
    c: { count: 2, caughtBy: null },
  };
  const points = computePlacerPoints(['a', 'b', 'c'], quota, missions, { a: 1 });
  assert.deepEqual(points.a, { survival: 3, observation: 2, total: 5 }, 'mission réussie + un joueur grillé');
  assert.deepEqual(points.b, { survival: 0, observation: 0, total: 0 }, 'grillé : rien, même au-delà du quota');
  assert.deepEqual(points.c, { survival: 0, observation: 0, total: 0 }, 'quota non atteint');
  assert.deepEqual(placerOutcomes(['a', 'b', 'c'], quota, missions), { a: 'won', b: 'lost', c: 'draw' });
  const max = computePlacerPoints(['a', 'b'], { kind: 'max' }, { a: { count: 4, caughtBy: null }, b: { count: 6, caughtBy: 'a' } }, {});
  assert.equal(max.a?.total, 4, '+1 par placement');
  assert.equal(max.b?.total, 0, 'grillé : tout est perdu');
});

// ─── Générateur VIP ──────────────────────────────────────────────────────────────
console.log('Générateur de sujets personnalisés');

test('vivier >= 10 mots, déterministe, compatible avec un duel sans recouvrement', () => {
  const themes = ['Road trip en voiture', 'Soirée raclette', 'Mariage de ma cousine', 'Zorglub'];
  for (const theme of themes) {
    const topic = generateCustomTopic(theme);
    assert.deepEqual(generateCustomTopic(theme), topic);
    assert.equal(topic.packId, 'custom');
    assert.ok(topic.wordPool.length >= 10, theme);
    assert.equal(new Set(topic.wordPool.map((word) => normalizeText(word))).size, topic.wordPool.length);
    const hands = dealForbiddenWords(topic.wordPool, ['x', 'y'], 5, createSeededRandom(3));
    assert.equal(new Set([...defined(hands.x, 'x'), ...defined(hands.y, 'y')]).size, 10);
  }
  assert.throws(() => generateCustomTopic('  a '));
});

// ─── Protocole ───────────────────────────────────────────────────────────────────
console.log('Protocole');

test('les messages invalides ou d’une autre version sont rejetés', () => {
  const base = { room: 'MR-7KQ', from: 'x', sentAt: 1 };
  assert.equal(parseEnvelope({ ...base, v: 1, msg: { type: 'leave' } }), null, 'ancienne version refusée');
  assert.equal(parseEnvelope({ ...base, v: 2, msg: { type: 'action', action: { type: 'guess', roundId: 'r' } } }), null);
  assert.equal(parseEnvelope({ ...base, v: 2, msg: { type: 'action', action: { type: 'place', roundId: 'r', delta: 3 } } }), null);
  assert.ok(parseEnvelope({ ...base, v: 2, msg: { type: 'action', action: { type: 'place', roundId: 'r', delta: -1 } } }));
  assert.ok(parseEnvelope({ ...base, v: 2, msg: { type: 'hello', nickname: 'Léa' } }));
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

  await asyncTest('duel complet : jonction, mots asymétriques, escalade, devinette, accusations, scores', async () => {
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

    // Seul l'hôte a besoin des packs : un sujet verrouillé est refusé côté hôte.
    host.setTopicGate((topic) => topic.packId === 'essentiels');
    assert.equal(host.updateSettings({ topicChoice: { kind: 'fixed', topicId: 'pop-series' } }).ok, false);
    assert.ok(
      host.updateSettings({ variant: 'interdits', topicChoice: { kind: 'fixed', topicId: 'ess-voisins' }, escalationIntervalSec: 20 }).ok,
    );

    assert.deepEqual(host.startRound(), { ok: true });
    await sleep(30);
    const guestRound = defined(guest.getSnapshot().room?.round, 'manche invité');
    assert.equal(guestRound.topic.title, 'Les voisins');
    assert.ok(!('wordPool' in guestRound.topic), 'le vivier ne circule jamais');
    const hostHand = defined(host.getSnapshot().myHand, 'main hôte');
    const guestHand = defined(guest.getSnapshot().myHand, 'main invité');
    assert.equal(hostHand.words.length, 1);
    assert.equal(guestHand.playerId, 'guest');
    assert.notEqual(hostHand.words[0]?.word, guestHand.words[0]?.word);
    assert.ok(
      wireLog.every((envelope) => envelope.msg.type !== 'private_hand' || envelope.msg.hand.words.length <= 1),
      'aucun mot non révélé ne transite',
    );

    clockOffset += 20_000;
    await sleep(400);
    assert.equal(guest.getSnapshot().myHand?.words.length, 2);
    assert.equal(guest.getSnapshot().room?.round?.revealedCount, 2);

    // « J'ai deviné son mot ! »
    const guestWord = defined(guest.getSnapshot().myHand?.words[1]?.word, 'mot invité');
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'guest', word: 'zzzz' }));
    assert.equal(host.getSnapshot().lastGuessFeedback?.outcome, 'wrong');
    assert.equal(host.getSnapshot().lastGuessFeedback?.errorsLeft, 2);
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'guest', word: guestWord.toUpperCase() }));
    assert.equal(host.getSnapshot().lastGuessFeedback?.outcome, 'correct');
    await sleep(30);
    assert.deepEqual(guest.getSnapshot().myHand?.words[1]?.foundBy, ['host']);
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'guest', word: guestWord }));
    assert.equal(host.getSnapshot().lastGuessFeedback?.outcome, 'already_found');
    assert.equal(host.getSnapshot().lastGuessFeedback?.errorsLeft, 2, 'pas de pénalité');

    const hostWord = defined(host.getSnapshot().myHand?.words[0]?.word, 'mot hôte');
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'host', word: hostWord }));
    await sleep(30);
    assert.equal(guest.getSnapshot().lastGuessFeedback?.outcome, 'correct');

    // Accusation contestée : la manche continue et l'accusateur subit un délai.
    await guest.submitAction((roundId) => ({ type: 'accuse', roundId, targetId: 'host', word: null }));
    await sleep(30);
    const firstAccusation = defined(host.getSnapshot().incomingAccusation, 'accusation reçue');
    await host.submitAction((roundId) => ({
      type: 'accusation_response',
      roundId,
      accusationId: firstAccusation.accusation.id,
      accept: false,
      word: null,
    }));
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.phase, 'playing');
    assert.equal(guest.getSnapshot().room?.round?.pendingAccusation, null);
    await guest.submitAction((roundId) => ({ type: 'accuse', roundId, targetId: 'host', word: null }));
    await sleep(30);
    assert.ok(guest.getSnapshot().notices.some((notice) => notice.message.includes('attends')));

    // Accusation avec le bon mot : l'accusé doit tout de même confirmer.
    clockOffset += 11_000;
    await sleep(300);
    await host.submitAction((roundId) => ({ type: 'accuse', roundId, targetId: 'guest', word: guestWord }));
    await sleep(30);
    const prompt = defined(guest.getSnapshot().incomingAccusation, 'accusation invité');
    assert.equal(prompt.claimedWord, guestWord);
    assert.equal(guest.getSnapshot().room?.phase, 'playing');
    await guest.submitAction((roundId) => ({
      type: 'accusation_response',
      roundId,
      accusationId: prompt.accusation.id,
      accept: true,
      word: guestWord,
    }));
    await sleep(50);
    const result = defined(guest.getSnapshot().room?.lastResult, 'résultat');
    assert.equal(guest.getSnapshot().room?.phase, 'round_over');
    assert.equal(result.endReason, 'accusation_confirmed');
    assert.equal(result.loserId, 'guest');
    assert.equal(result.reportedById, 'host');
    assert.equal(result.triggerWord, guestWord);
    assert.deepEqual(result.points.host, { survival: 2, observation: 1, total: 3 });
    assert.deepEqual(result.points.guest, { survival: 0, observation: 1, total: 1 });
    assert.equal(result.standings[0]?.playerId, 'host');
    assert.equal(result.hands.find((hand) => hand.playerId === 'guest')?.words.length, 2);
    assert.ok(persistenceCalls.includes('round:accusation_confirmed'));

    // Manche 2 : le lanceur de conversation tourne ; défaite déclarée.
    assert.ok(host.startRound().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.round?.starterId, 'guest');
    const ownWord = defined(guest.getSnapshot().myHand?.words[0]?.word, 'mot manche 2');
    await guest.submitAction((roundId) => ({ type: 'report_self', roundId, word: ownWord }));
    await sleep(30);
    const second = defined(host.getSnapshot().room?.lastResult, 'résultat 2');
    assert.equal(second.endReason, 'self_report');
    assert.equal(second.triggerWord, ownWord);
    assert.equal(second.standings.find((standing) => standing.playerId === 'host')?.points, 5);

    // Manche 3 : 5 mots puis mort subite.
    assert.ok(host.startRound().ok);
    await sleep(30);
    clockOffset += 4 * 20_000;
    await sleep(300);
    assert.equal(guest.getSnapshot().myHand?.words.length, 5);
    assert.equal(guest.getSnapshot().room?.round?.nextWordAt, null);
    clockOffset += 45_000;
    await sleep(400);
    assert.equal(guest.getSnapshot().room?.lastResult?.endReason, 'sudden_death');
    assert.equal(guest.getSnapshot().room?.lastResult?.points.guest?.total, 1);

    assert.ok(host.returnToLobby().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.phase, 'lobby');
    await host.leaveRoom();
    await sleep(30);
    assert.equal(guest.getSnapshot().status, 'closed');
    assert.ok(persistenceCalls.includes('close'));
  });

  await asyncTest('groupe : rotation, joueur simulé, spectateur tardif, salon plein, expulsion', async () => {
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
    assert.ok(host.updateSettings({ mode: 'group_rotation', variant: 'interdits' }).ok);
    assert.ok(host.startRound().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.round?.participantIds.length, 3);

    const late = newEngine();
    await late.joinRoom(code, { playerId: 'late', nickname: 'Tard' });
    await sleep(30);
    assert.ok(!late.getSnapshot().room?.round?.participantIds.includes('late'));
    assert.equal(late.getSnapshot().myHand, null);

    for (let i = 0; i < 40 && host.getSnapshot().room?.phase === 'playing'; i += 1) {
      clockOffset += 5_000;
      await sleep(1_050);
    }
    assert.equal(host.getSnapshot().room?.phase, 'round_over');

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

  await asyncTest('mot à placer (objectif 2 fois) : compteurs secrets, mauvaise devinette, joueur grillé, fin du chrono', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    const guest = newEngine();
    await host.createRoom({ playerId: 'hp', nickname: 'Léa' });
    await guest.joinRoom(defined(host.getSnapshot().code, 'code'), { playerId: 'gp', nickname: 'Max' });
    await sleep(30);
    assert.equal(host.getSnapshot().hostSettings?.variant, 'mot_a_placer', 'mode par défaut');
    assert.ok(host.updateSettings({ placerGoal: { kind: 'quota', times: 2 }, placerDurationSec: 120 }).ok);
    const wireStart = wireLog.length;
    assert.ok(host.startRound().ok);
    await sleep(40);
    const hostHand = defined(host.getSnapshot().myHand, 'main hôte');
    const guestHand = defined(guest.getSnapshot().myHand, 'main invité');
    const hostWord = defined(hostHand.words[0]?.word, 'mot hôte');
    const guestWord = defined(guestHand.words[0]?.word, 'mot invité');
    assert.equal(hostHand.words.length, 1);
    assert.notEqual(hostWord, guestWord);
    assert.ok(PLACER_WORDS.includes(guestWord));
    assert.deepEqual(guestHand.mission, { count: 0, caughtBy: null });
    const round = defined(guest.getSnapshot().room?.round, 'manche');
    assert.equal(round.variant, 'mot_a_placer');
    assert.deepEqual(round.placer?.goal, { kind: 'quota', times: 2 });
    assert.equal(round.nextWordAt, null, 'pas d’escalade');

    // L'invité place son mot : son compteur bouge, mais rien ne fuit dans l'état public.
    await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: -1 }));
    await sleep(60);
    assert.equal(guest.getSnapshot().myHand?.mission?.count, 2);
    const publicTraffic = JSON.stringify(
      wireLog.slice(wireStart).filter((envelope) => envelope.msg.type === 'room_state' || envelope.msg.type === 'notice'),
    );
    assert.ok(!publicTraffic.includes(guestWord) && !publicTraffic.includes(hostWord), 'les mots ne circulent pas publiquement');
    assert.ok(!publicTraffic.includes('"count"'), 'les compteurs ne circulent pas publiquement');
    const guestHandsToHost = wireLog
      .slice(wireStart)
      .filter((envelope) => envelope.msg.type === 'private_hand' && envelope.msg.to === 'hp');
    assert.equal(guestHandsToHost.length, 0, 'l’hôte joue en local : aucune main envoyée sur le réseau pour lui');

    // Actions du mode Interdits refusées.
    assert.equal((await host.submitAction((roundId) => ({ type: 'report_self', roundId, word: null }))).ok, false);

    // Mauvaise devinette puis devinette juste : l'invité est grillé, son mot est révélé.
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'gp', word: 'zzz' }));
    assert.equal(host.getSnapshot().lastGuessFeedback?.outcome, 'wrong');
    assert.equal(host.getSnapshot().lastGuessFeedback?.errorsLeft, 2);
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'gp', word: guestWord.toUpperCase() }));
    assert.equal(host.getSnapshot().lastGuessFeedback?.outcome, 'correct');
    await sleep(60);
    assert.equal(guest.getSnapshot().myHand?.mission?.caughtBy, 'hp');
    assert.equal(guest.getSnapshot().room?.round?.placer?.caughtBy.gp, 'hp');
    assert.ok(guest.getSnapshot().notices.some((notice) => notice.message.includes(guestWord)));
    await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await sleep(40);
    assert.equal(guest.getSnapshot().myHand?.mission?.count, 2, 'un joueur grillé ne place plus');
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'gp', word: guestWord }));
    assert.equal(host.getSnapshot().lastGuessFeedback?.outcome, 'already_found');

    // L'hôte place une seule fois (objectif 2 non atteint), puis le chrono se termine.
    await host.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    clockOffset += 121_000;
    await sleep(400);
    const result = defined(guest.getSnapshot().room?.lastResult, 'résultat');
    assert.equal(result.endReason, 'time_up');
    assert.equal(result.variant, 'mot_a_placer');
    assert.deepEqual(result.placerGoal, { kind: 'quota', times: 2 });
    const guestReveal = defined(result.hands.find((hand) => hand.playerId === 'gp'), 'bilan invité');
    assert.equal(guestReveal.words[0]?.word, guestWord);
    assert.deepEqual(guestReveal.mission, { count: 2, caughtBy: 'hp', success: false });
    assert.deepEqual(result.points.hp, { survival: 0, observation: 2, total: 2 });
    assert.deepEqual(result.points.gp, { survival: 0, observation: 0, total: 0 });
    assert.equal(result.standings.find((standing) => standing.playerId === 'gp')?.roundsLost, 1);
    await host.leaveRoom();
  });

  await asyncTest('mot à placer (le plus possible) : points par placement, fin dès que tout le monde est grillé', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    const guest = newEngine();
    await host.createRoom({ playerId: 'hm', nickname: 'Léa' });
    await guest.joinRoom(defined(host.getSnapshot().code, 'code'), { playerId: 'gm', nickname: 'Max' });
    await sleep(30);
    assert.ok(host.updateSettings({ placerGoal: { kind: 'max' } }).ok);
    assert.ok(host.startRound().ok);
    await sleep(40);
    for (let i = 0; i < 4; i += 1) await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await host.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await sleep(60);
    clockOffset += 200_000;
    await sleep(400);
    const first = defined(host.getSnapshot().room?.lastResult, 'résultat 1');
    assert.equal(first.endReason, 'time_up');
    assert.equal(first.points.gm?.total, 4);
    assert.equal(first.points.hm?.total, 1);

    // Manche 2 : chacun grille l'autre, la manche s'arrête aussitôt.
    assert.ok(host.startRound().ok);
    await sleep(40);
    const hostWord2 = defined(host.getSnapshot().myHand?.words[0]?.word, 'mot hôte 2');
    const guestWord2 = defined(guest.getSnapshot().myHand?.words[0]?.word, 'mot invité 2');
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'hm', word: hostWord2 }));
    await sleep(40);
    assert.equal(host.getSnapshot().room?.phase, 'playing', 'un seul joueur grillé : la manche continue');
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'gm', word: guestWord2 }));
    await sleep(60);
    const second = defined(guest.getSnapshot().room?.lastResult, 'résultat 2');
    assert.equal(second.endReason, 'all_caught');
    assert.equal(second.points.gm?.total, 2);
    assert.equal(second.points.hm?.total, 2);
    await host.leaveRoom();
  });

  await asyncTest('message perdu : la liste privée est redemandée et rattrapée', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    const guest = newEngine();
    await host.createRoom({ playerId: 'h3', nickname: 'Hôte' });
    await guest.joinRoom(defined(host.getSnapshot().code, 'code'), { playerId: 'g3', nickname: 'Invité' });
    await sleep(30);
    host.updateSettings({ variant: 'interdits' });
    host.startRound();
    await sleep(30);
    dropNextHandTo = 'g3';
    clockOffset += 25_000;
    await sleep(350);
    assert.equal(guest.getSnapshot().room?.round?.revealedCount, 2);
    assert.equal(guest.getSnapshot().myHand?.words.length, 1, 'message perdu');
    await sleep(1_800);
    assert.equal(guest.getSnapshot().myHand?.words.length, 2, 'rattrapé');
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
