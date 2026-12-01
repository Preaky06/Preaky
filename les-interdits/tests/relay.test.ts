/**
 * Tests d'intégration du serveur des Interdits (server/relay.mjs) : fichiers statiques, relais
 * WebSocket et parties réelles entre moteurs de salon reliés par le transport « relais ».
 * Lancement : npm test (Node 22, WebSocket natif).
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLesInterditsServer } from '../server/relay.mjs';
import { createRelayTransport } from '../src/services/relayTransport';
import { RoomEngine } from '../src/services/roomEngine';
import type { RoomPersistence } from '../src/services/supabase';

let passed = 0;
async function test(name: string, run: () => Promise<void>): Promise<void> {
  await run();
  passed += 1;
  console.log('  ✓', name);
}

function defined<T>(value: T | null | undefined, label: string): T {
  assert.ok(value !== null && value !== undefined, `${label} manquant`);
  return value;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function waitFor(check: () => boolean, label: string, timeoutMs = 5_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Délai dépassé : ${label}`);
    await sleep(25);
  }
}

const noPersistence: RoomPersistence = {
  enabled: false,
  registerRoom: async () => ({ ok: true, roomDbId: null }),
  updateRoom: async () => ({ ok: true }),
  syncPlayers: async () => ({ ok: true }),
  recordRound: async () => ({ ok: true }),
  closeRoom: async () => ({ ok: true }),
};

async function main(): Promise<void> {
  const staticDir = mkdtempSync(join(tmpdir(), 'li-static-'));
  writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>Les Interdits</title>');
  mkdirSync(join(staticDir, 'assets'));
  writeFileSync(join(staticDir, 'assets', 'app.js'), 'console.log(1)');
  const app = createLesInterditsServer({ staticDir, log: { info: () => undefined, warn: () => undefined } });
  await new Promise<void>((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address() as AddressInfo;
  const http = `http://127.0.0.1:${port}`;
  const relayUrl = `ws://127.0.0.1:${port}/ws`;

  console.log('Serveur web');
  await test('fichiers statiques, routes de l’app, santé et chemins interdits', async () => {
    const home = await fetch(`${http}/`);
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type') ?? '', /text\/html/);
    assert.equal((await fetch(`${http}/rejoindre/MR-7KQ`)).status, 200, 'route de l’app servie par index.html');
    const asset = await fetch(`${http}/assets/app.js`);
    assert.equal(asset.status, 200);
    assert.match(asset.headers.get('cache-control') ?? '', /immutable/);
    assert.equal((await fetch(`${http}/assets/absent.js`)).status, 404);
    // Remontée de dossier par slashs encodés : bloquée. (Les « .. » simples sont déjà normalisés par l'URL.)
    assert.equal((await fetch(`${http}/..%2f..%2f..%2fetc%2fpasswd`)).status, 403);
    const normalized = await fetch(`${http}/%2e%2e/%2e%2e/etc/passwd`);
    assert.doesNotMatch(await normalized.text(), /root:/, 'aucun fichier système servi');
    assert.deepEqual(await (await fetch(`${http}/healthz`)).json(), { ok: true, rooms: 0 });
    assert.equal((await fetch(`${http}/`, { method: 'POST' })).status, 405);
  });

  console.log('Relais temps réel');
  await test('le serveur refuse un code de salon invalide', async () => {
    const socket = new WebSocket(relayUrl);
    const reply = await new Promise<string>((resolve, reject) => {
      socket.onopen = () =>
        socket.send(JSON.stringify({ t: 'join', room: 'MR-0O0', member: { playerId: 'x', nickname: 'X', isHost: false, onlineAt: 1 } }));
      socket.onmessage = (event: MessageEvent) => resolve(String(event.data));
      socket.onerror = () => reject(new Error('socket'));
    });
    socket.close();
    assert.match(reply, /Code de salon invalide/);
  });

  const newEngine = () =>
    new RoomEngine({
      createTransport: (options) => createRelayTransport(relayUrl, options),
      persistence: noPersistence,
      transportKind: 'relay',
    });

  await test('partie entre deux appareils via le relais : jonction, mots secrets, coupure et reconnexion', async () => {
    const host = newEngine();
    host.setTopicGate(() => true);
    const guest = newEngine();
    assert.deepEqual(await host.createRoom({ playerId: 'host', nickname: 'Léa' }), { ok: true });
    const code = defined(host.getSnapshot().code, 'code');
    assert.deepEqual(await guest.joinRoom(code, { playerId: 'guest', nickname: 'Max' }), { ok: true });
    await waitFor(() => host.getSnapshot().room?.players.length === 2, 'invité visible chez l’hôte');

    assert.ok(host.startRound().ok);
    await waitFor(() => guest.getSnapshot().myHand !== null, 'mot secret de l’invité');
    const hostWord = defined(host.getSnapshot().myHand?.word, 'mot hôte');
    const guestWord = defined(guest.getSnapshot().myHand?.word, 'mot invité');
    assert.notEqual(hostWord, guestWord);
    assert.equal(guest.getSnapshot().myHand?.playerId, 'guest');

    // Coupure réseau côté invité : le serveur ferme sa connexion, le transport se reconnecte seul.
    const members = defined(app.rooms.get(code), 'salon côté serveur');
    const guestSocket = defined(
      [...members.entries()].find(([, member]) => member.playerId === 'guest')?.[0],
      'socket invité',
    );
    guestSocket.terminate();
    await waitFor(() => guest.getSnapshot().status === 'reconnecting', 'invité en reconnexion', 3_000);
    await waitFor(() => guest.getSnapshot().status === 'connected', 'invité reconnecté', 6_000);
    await waitFor(
      () => host.getSnapshot().room?.players.find((player) => player.id === 'guest')?.connected === true,
      'invité de nouveau connecté chez l’hôte',
    );

    // La partie continue : l'invité place son mot (compteur privé), puis chacun grille l'autre.
    await guest.submitAction((roundId) => ({ type: 'place', roundId, delta: 1 }));
    await waitFor(() => guest.getSnapshot().myHand?.count === 1, 'compteur de l’invité');
    await guest.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'host', word: hostWord }));
    await waitFor(() => host.getSnapshot().myHand?.caughtBy === 'guest', 'hôte grillé');
    await host.submitAction((roundId) => ({ type: 'guess', roundId, targetId: 'guest', word: guestWord }));
    await waitFor(() => guest.getSnapshot().room?.phase === 'round_over', 'fin de manche reçue');
    assert.equal(guest.getSnapshot().room?.lastResult?.endReason, 'all_caught');

    // L'hôte ferme le salon : l'invité est prévenu et le serveur libère le salon.
    await host.leaveRoom();
    await waitFor(() => guest.getSnapshot().status === 'closed', 'invité prévenu de la fermeture');
    await guest.leaveRoom();
    await waitFor(() => !app.rooms.has(code), 'salon libéré côté serveur');
  });

  await test('un code de salon inexistant échoue proprement', async () => {
    const lonely = newEngine();
    const outcome = await lonely.joinRoom('MR-ZZZ', { playerId: 'x', nickname: 'Seul' });
    assert.equal(outcome.ok, false);
    assert.equal(lonely.getSnapshot().status, 'error');
  });

  await app.close();
  console.log(`\n${passed} tests serveur OK`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
