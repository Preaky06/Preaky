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
  generateRoomCode,
  normalizeRoomCode,
  normalizeText,
  parseJoinLink,
  pickRoundWord,
  pointsForFoundAt,
  roundOutcomeFor,
  textMentionsWord,
  validateNickname,
  wordKey,
  wordsMatch,
} from '../src/logic/gameRules';
import {
  addPoints,
  EMPTY_PROGRESS,
  isOriginUnlocked,
  isPackUnlocked,
  isPlayerProgress,
  nextPackToUnlock,
  packsUnlockedBetween,
} from '../src/logic/progression';
import type { RoomTransportFactory } from '../src/services/realtime';
import { RoomEngine } from '../src/services/roomEngine';
import type { RoomPersistence } from '../src/services/supabase';
import type { RoundDurationSec, RoundResult } from '../src/types/game';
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

test('6 collections, 48 thèmes, 8 par collection, identifiants uniques, seuils croissants, rien de payant', () => {
  assert.equal(TOPIC_PACKS.length, 6);
  assert.equal(TOPICS.length, 48);
  for (const pack of TOPIC_PACKS) assert.equal(getTopicsByPack(pack.id).length, 8, pack.id);
  assert.equal(new Set(TOPICS.map((topic) => topic.id)).size, 48);
  assert.deepEqual(
    TOPIC_PACKS.map((pack) => [pack.id, pack.unlockAt]),
    [
      ['essentiels', 0],
      ['pack_nature', 8],
      ['pack_entre_potes', 20],
      ['pack_culture_pop', 35],
      ['pack_monde', 55],
      ['pack_piege_absolu', 80],
    ],
  );
  assert.ok(TOPIC_PACKS.every((pack) => !('priceEur' in pack)), 'aucun prix');
});

test('1 440 mots : 30 par thème, sans doublon (casse, accents, articles, pluriels), 26+ absents des textes affichés', () => {
  let total = 0;
  for (const topic of TOPICS) {
    const keys = topic.wordPool.map((word) => wordKey(word));
    assert.equal(new Set(keys).size, topic.wordPool.length, `doublon dans ${topic.id}`);
    assert.ok(topic.wordPool.length >= 30, `${topic.id} : ${topic.wordPool.length} mots`);
    assert.ok(new Set(topic.wordPool.map((word) => normalizeText(word))).size === topic.wordPool.length);
    const hidden = topic.wordPool.filter((word) => ![topic.title, topic.description].some((t) => textMentionsWord(t, word)));
    assert.ok(hidden.length >= 26, `${topic.id} : seulement ${hidden.length} mots non cités`);
    total += topic.wordPool.length;
  }
  assert.equal(total, 1440);
});

test('progression : collections débloquées par les points, sans retour en arrière', () => {
  assert.deepEqual(TOPIC_PACKS.filter((pack) => isPackUnlocked(pack.id, 0)).map((pack) => pack.id), ['essentiels']);
  assert.equal(isPackUnlocked('pack_nature', 7), false);
  assert.equal(isPackUnlocked('pack_nature', 8), true);
  assert.equal(isOriginUnlocked('custom', 0), true, 'thèmes perso gratuits');
  assert.equal(nextPackToUnlock(0)?.id, 'pack_nature');
  assert.equal(nextPackToUnlock(79)?.id, 'pack_piege_absolu');
  assert.equal(nextPackToUnlock(80), null);
  assert.deepEqual(packsUnlockedBetween(6, 21).map((pack) => pack.id), ['pack_nature', 'pack_entre_potes']);
  assert.deepEqual(packsUnlockedBetween(8, 9), [], 'déjà ouvert : pas de nouvelle annonce');
  const progress = addPoints(EMPTY_PROGRESS, 3);
  assert.deepEqual(progress, { schemaVersion: 1, points: 3 });
  assert.equal(addPoints(progress, 0), progress);
  assert.equal(addPoints(progress, -5), progress, 'jamais de points négatifs');
  assert.ok(isPlayerProgress({ schemaVersion: 1, points: 12 }));
  assert.ok(!isPlayerProgress({ schemaVersion: 1, points: -1 }));
  assert.ok(!isPlayerProgress({ points: 12 }));
});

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

test('points : 3, 2 ou 1 selon le tiers du chrono, pour celui qui trouve et pour l’orateur', () => {
  assert.equal(pointsForFoundAt(0, 60_000), 3);
  assert.equal(pointsForFoundAt(19_999, 60_000), 3);
  assert.equal(pointsForFoundAt(20_000, 60_000), 2);
  assert.equal(pointsForFoundAt(39_999, 60_000), 2);
  assert.equal(pointsForFoundAt(40_000, 60_000), 1);
  assert.equal(pointsForFoundAt(60_000, 60_000), 1);
  assert.deepEqual(computeRoundPoints(['a', 'b', 'c'], 'a', 'b', 10_000, 60_000), { a: 3, b: 3, c: 0 });
  assert.deepEqual(computeRoundPoints(['a', 'b', 'c'], 'a', 'c', 50_000, 60_000), { a: 1, b: 0, c: 1 });
  assert.deepEqual(computeRoundPoints(['a', 'b'], 'a', null, null, 60_000), { a: 0, b: 0 });
});

test('issues : l’orateur gagne si son mot est trouvé, perd s’il passe ou si le temps s’écoule', () => {
  const base: RoundResult = {
    roundId: 'r',
    roundNumber: 1,
    topic: { id: 't', packId: 'essentiels', title: 'T', description: '', difficulty: 'facile' },
    startedAt: 0,
    endedAt: 1,
    durationMs: 1,
    endReason: 'found',
    giverId: 'a',
    word: 'valise',
    foundBy: 'b',
    foundAfterMs: 1,
    participantIds: ['a', 'b', 'c'],
    points: {},
    guesses: [],
    standings: [],
  };
  assert.deepEqual(['a', 'b', 'c', 'z'].map((id) => roundOutcomeFor(base, id)), ['won', 'won', 'draw', null]);
  const passed = { ...base, endReason: 'passed' as const, foundBy: null, foundAfterMs: null };
  assert.deepEqual(['a', 'b'].map((id) => roundOutcomeFor(passed, id)), ['lost', 'draw']);
  const stopped = { ...passed, endReason: 'host_ended' as const };
  assert.equal(roundOutcomeFor(stopped, 'a'), 'draw', 'arrêt par l’hôte : pas de défaite');
});

test('tirage du mot : dans le thème, sans resservir un mot déjà joué, puis recyclage', () => {
  const pool = ['valise', 'plage', 'Avion'];
  const random = createSeededRandom(4);
  const played = new Set<string>();
  const seen: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const word = pickRoundWord(pool, played, random);
    played.add(wordKey(word));
    seen.push(word);
  }
  assert.deepEqual([...seen].sort(), ['Avion', 'plage', 'valise'], 'chaque mot une fois');
  assert.ok(pool.includes(pickRoundWord(pool, played, random)), 'thème épuisé : on recycle');
  assert.ok(played.has(wordKey('avions')), 'forme normalisée');
  assert.throws(() => pickRoundWord([], new Set(), random));
});

test('le mot tiré n’apparaît jamais dans le titre ni la description du thème (catalogue et thèmes perso)', () => {
  assert.ok(textMentionsWord('Le voisin bruyant, les colis égarés', 'colis'));
  assert.ok(textMentionsWord('Un coup de soleil terrible', 'Coups de soleil'));
  assert.ok(!textMentionsWord('La vaisselle sale', 'sel'));
  const custom = ['Road trip en voiture', 'Soirée raclette', 'Mariage de ma cousine'].map((theme) => generateCustomTopic(theme));
  for (const topic of [...TOPICS, ...custom]) {
    const visible = [topic.title, topic.description];
    const hidden = topic.wordPool.filter((word) => !visible.some((text) => textMentionsWord(text, word)));
    assert.ok(hidden.length >= (topic.packId === 'custom' ? 6 : 26), `${topic.id} : seulement ${hidden.length} mots non cités`);
    const random = createSeededRandom(topic.id.length);
    const played = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      const word = pickRoundWord(topic.wordPool, played, random, visible);
      assert.ok(!visible.some((text) => textMentionsWord(text, word)), `${topic.id} : « ${word} » est cité`);
      played.add(wordKey(word));
    }
  }
});

test('validation du pseudo', () => {
  assert.notEqual(validateNickname('L'), null);
  assert.equal(validateNickname('Léa'), null);
  assert.notEqual(validateNickname('!!!'), null);
});

// ─── Générateur VIP ──────────────────────────────────────────────────────────────
console.log('Générateur de thèmes personnalisés');

test('vivier >= 10 mots, déterministe', () => {
  const themes = ['Road trip en voiture', 'Soirée raclette', 'Mariage de ma cousine', 'Zorglub'];
  for (const theme of themes) {
    const topic = generateCustomTopic(theme);
    assert.deepEqual(generateCustomTopic(theme), topic);
    assert.equal(topic.packId, 'custom');
    assert.ok(topic.wordPool.length >= 10, theme);
    assert.equal(new Set(topic.wordPool.map((word) => normalizeText(word))).size, topic.wordPool.length);
  }
  assert.throws(() => generateCustomTopic('  a '));
});

// ─── Protocole ───────────────────────────────────────────────────────────────────
console.log('Protocole');

test('les messages invalides ou d’une autre version sont rejetés', () => {
  const base = { room: 'MR-7KQ', from: 'x', sentAt: 1 };
  const action = (a: unknown) => ({ ...base, v: 4, msg: { type: 'action', action: a } });
  assert.equal(parseEnvelope({ ...base, v: 3, msg: { type: 'leave' } }), null, 'ancienne version refusée');
  assert.equal(parseEnvelope(action({ type: 'guess', roundId: 'r' })), null);
  assert.equal(parseEnvelope(action({ type: 'found', roundId: 'r' })), null);
  assert.equal(parseEnvelope(action({ type: 'place', roundId: 'r', delta: 1 })), null, 'action d’une ancienne version');
  assert.ok(parseEnvelope(action({ type: 'guess', roundId: 'r', word: 'valise' })));
  assert.ok(parseEnvelope(action({ type: 'found', roundId: 'r', finderId: 'y' })));
  assert.ok(parseEnvelope(action({ type: 'pass', roundId: 'r' })));
  assert.ok(parseEnvelope({ ...base, v: 4, msg: { type: 'hello', nickname: 'Léa' } }));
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

  await asyncTest('duel : orateur tournant, mot privé tiré du thème, propositions, Trouvé / Passer / chrono, scores', async () => {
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

    // Seul l'hôte a besoin des packs ; chrono parmi 30, 60 ou 90 s.
    host.setTopicGate((topic) => topic.packId === 'essentiels');
    assert.equal(host.updateSettings({ topicChoice: { kind: 'fixed', topicId: 'pop-series' } }).ok, false);
    assert.ok(host.updateSettings({ topicChoice: { kind: 'fixed', topicId: 'ess-voisins' } }).ok);
    assert.equal(host.updateSettings({ durationSec: 45 as RoundDurationSec }).ok, false);
    assert.ok(host.updateSettings({ durationSec: 60 }).ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.settings.durationSec, 60);
    const pool = defined(getTopicById('ess-voisins'), 'thème').wordPool;

    // Manche 1 : l'hôte fait deviner ; seul lui reçoit le mot.
    const wireStart = wireLog.length;
    assert.deepEqual(host.startRound(), { ok: true });
    await sleep(30);
    const round1 = defined(guest.getSnapshot().room?.round, 'manche 1');
    assert.equal(round1.giverId, 'host');
    assert.equal(round1.topic.title, 'Les voisins');
    assert.ok(!('wordPool' in round1.topic), 'le vivier ne circule jamais');
    assert.ok(!JSON.stringify(round1).includes('"word"'), 'le mot n’est pas dans l’état public');
    const word1 = defined(host.getSnapshot().myHand?.word, 'mot de l’orateur');
    assert.ok(pool.includes(word1), 'mot tiré du thème');
    assert.equal(guest.getSnapshot().myHand, null, 'celui qui devine ne reçoit rien');
    assert.ok(
      wireLog.slice(wireStart).every((envelope) => envelope.msg.type !== 'private_hand'),
      'l’hôte orateur joue en local : aucun mot sur le réseau',
    );

    // Propositions : erreur visible de tous, anti-rafale, l'orateur ne peut pas proposer.
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, word: 'zzzz' }));
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, word: 'yyyy' }));
    await sleep(40);
    assert.deepEqual(
      guest.getSnapshot().room?.round?.guesses.map((guess) => [guess.playerId, guess.word, guess.correct]),
      [['guest', 'zzzz', false]],
    );
    assert.ok(guest.getSnapshot().notices.some((notice) => notice.message.includes('Doucement')));
    assert.equal((await host.submitAction((roundId) => ({ type: 'guess', roundId, word: word1 }))).ok, false);
    await guest.submitAction((roundId) => ({ type: 'pass', roundId }));
    await sleep(30);
    assert.equal(host.getSnapshot().room?.phase, 'playing', 'seul l’orateur peut passer');

    // Bonne proposition tapée (casse différente) au bout de 5 s : +3 chacun.
    clockOffset += 5_000;
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, word: word1.toUpperCase() }));
    await sleep(60);
    const result1 = defined(guest.getSnapshot().room?.lastResult, 'résultat 1');
    assert.equal(guest.getSnapshot().room?.phase, 'round_over');
    assert.equal(result1.endReason, 'found');
    assert.equal(result1.word, word1);
    assert.equal(result1.foundBy, 'guest');
    assert.deepEqual(result1.points, { host: 3, guest: 3 });
    assert.equal(result1.guesses.length, 2);
    assert.deepEqual(
      result1.standings.map((s) => [s.playerId, s.points, s.wordsFound, s.wordsGiven]).sort(),
      [
        ['guest', 3, 1, 0],
        ['host', 3, 0, 1],
      ],
    );
    assert.ok(persistenceCalls.includes('round:found'));

    // Manche 2 : l'invité fait deviner ; son mot ne transite que vers lui ; « Trouvé ! » au 2e tiers.
    assert.ok(host.startRound().ok);
    await sleep(40);
    assert.equal(guest.getSnapshot().room?.round?.giverId, 'guest');
    const word2 = defined(guest.getSnapshot().myHand?.word, 'mot invité');
    assert.notEqual(word2, word1, 'pas deux fois le même mot dans le salon');
    const hands2 = wireLog.filter((envelope) => envelope.msg.type === 'private_hand');
    assert.ok(hands2.length > 0 && hands2.every((envelope) => envelope.msg.type === 'private_hand' && envelope.msg.to === 'guest'));
    clockOffset += 25_000;
    await sleep(300);
    await guest.submitAction((roundId) => ({ type: 'found', roundId, finderId: 'guest' }));
    await sleep(30);
    assert.equal(host.getSnapshot().room?.phase, 'playing', 'l’orateur ne peut pas se désigner');
    await guest.submitAction((roundId) => ({ type: 'found', roundId, finderId: 'host' }));
    await sleep(40);
    const result2 = defined(host.getSnapshot().room?.lastResult, 'résultat 2');
    assert.deepEqual([result2.endReason, result2.foundBy, result2.points.host, result2.points.guest], ['found', 'host', 2, 2]);

    // Manche 3 : l'hôte passe ; manche 4 : chrono écoulé.
    assert.ok(host.startRound().ok);
    await sleep(30);
    await host.submitAction((roundId) => ({ type: 'pass', roundId }));
    await sleep(30);
    const result3 = defined(guest.getSnapshot().room?.lastResult, 'résultat 3');
    assert.deepEqual([result3.endReason, result3.foundBy, result3.points.host], ['passed', null, 0]);
    assert.ok(host.startRound().ok);
    await sleep(30);
    clockOffset += 61_000;
    await sleep(400);
    const result4 = defined(guest.getSnapshot().room?.lastResult, 'résultat 4');
    assert.equal(result4.endReason, 'time_up');
    assert.equal(result4.giverId, 'guest');
    assert.equal(new Set([result1.word, result2.word, result3.word, result4.word]).size, 4, '4 mots différents');
    assert.equal(result4.standings.find((s) => s.playerId === 'host')?.points, 5);

    assert.ok(host.returnToLobby().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.phase, 'lobby');
    await host.leaveRoom();
    await sleep(30);
    assert.equal(guest.getSnapshot().status, 'closed');
    assert.ok(persistenceCalls.includes('close'));
  });

  await asyncTest('groupe : joueur simulé qui devine (jamais orateur), choix du gagnant, spectateur tardif, salon plein', async () => {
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
    assert.ok(host.updateSettings({ mode: 'group_rotation', durationSec: 30 }).ok);

    // Manche 1 (orateur : hôte) : le joueur simulé finit par proposer des mots.
    assert.ok(host.startRound().ok);
    await sleep(30);
    assert.equal(guest.getSnapshot().room?.round?.participantIds.length, 3);
    const late = newEngine();
    await late.joinRoom(code, { playerId: 'late', nickname: 'Tard' });
    await sleep(30);
    assert.ok(!late.getSnapshot().room?.round?.participantIds.includes('late'));
    for (let i = 0; i < 25 && host.getSnapshot().room?.phase === 'playing'; i += 1) {
      clockOffset += 1_100;
      await sleep(120);
    }
    if (host.getSnapshot().room?.phase === 'playing') {
      clockOffset += 31_000;
      await sleep(400);
    }
    const first = defined(host.getSnapshot().room?.lastResult, 'résultat de groupe');
    assert.ok(first.guesses.some((guess) => guess.playerId !== 'g2'), 'le joueur simulé a proposé');
    assert.ok(first.endReason === 'found' || first.endReason === 'time_up');

    // Manche 2 : l'invité humain fait deviner (le joueur simulé est sauté) et désigne qui a trouvé.
    assert.ok(host.startRound().ok);
    await sleep(40);
    assert.equal(guest.getSnapshot().room?.round?.giverId, 'g2');
    await guest.submitAction((roundId) => ({ type: 'found', roundId, finderId: 'h2' }));
    await sleep(40);
    assert.equal(host.getSnapshot().room?.lastResult?.foundBy, 'h2');
    // Manche 3 : le joueur arrivé en cours de partie (humain) prend son tour, jamais le joueur simulé.
    assert.ok(host.startRound().ok);
    assert.equal(host.getSnapshot().room?.round?.giverId, 'late');
    host.endRoundAsHost();
    // Manche 4 : retour à l'hôte.
    assert.ok(host.startRound().ok);
    assert.equal(host.getSnapshot().room?.round?.giverId, 'h2');
    host.endRoundAsHost();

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

  await asyncTest('message perdu : le mot de l’orateur est redemandé et rattrapé', async () => {
    const host = newEngine();
    host.setTopicGate(allowAll);
    const guest = newEngine();
    await host.createRoom({ playerId: 'h3', nickname: 'Hôte' });
    await guest.joinRoom(defined(host.getSnapshot().code, 'code'), { playerId: 'g3', nickname: 'Invité' });
    await sleep(30);
    host.startRound();
    host.endRoundAsHost();
    dropNextHandTo = 'g3';
    host.startRound();
    await sleep(300);
    assert.equal(guest.getSnapshot().room?.round?.giverId, 'g3');
    assert.equal(guest.getSnapshot().myHand?.roundId === guest.getSnapshot().room?.round?.roundId, false, 'message perdu');
    await sleep(1_800);
    assert.equal(guest.getSnapshot().myHand?.roundId, guest.getSnapshot().room?.round?.roundId, 'rattrapé');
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
