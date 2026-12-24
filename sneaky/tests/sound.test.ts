import { beforeEach, expect, it, vi } from 'vitest';

// Faux Web Audio : on ne garde que le câblage, pour savoir ce qui atteint encore le haut-parleur.
class Param {
  value = 1;
  setValueAtTime() {}
  linearRampToValueAtTime(v: number) {
    this.value = v;
  }
  exponentialRampToValueAtTime() {}
}
class Node {
  to: Node[] = [];
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  connect(n: Node | Param) {
    if (n instanceof Node) this.to.push(n); // le vibrato, lui, module un réglage
    return n;
  }
  disconnect() {
    this.to = [];
  }
  start() {}
  stop() {}
}
const speaker = new Node();
let sources: Node[] = [];
let allowed = true;
class Ctx {
  state = allowed ? 'running' : 'suspended';
  onstatechange = () => {};
  /** Comme un vrai navigateur : refusé en silence tant que le geste ne compte pas. */
  resume() {
    if (!allowed || this.state === 'running') return;
    this.state = 'running';
    this.onstatechange();
  }
  currentTime = 0;
  sampleRate = 100;
  destination = speaker;
  createGain = () => new Node();
  createBiquadFilter = () => new Node();
  createBuffer = () => ({ getChannelData: () => new Float32Array(100) });
  createOscillator = () => this.source();
  createBufferSource = () => this.source();
  source() {
    const n = new Node();
    sources.push(n);
    return n;
  }
}
const heard = (n: Node): boolean => n === speaker || n.to.some(heard);
const audible = () => sources.filter(heard).length;

let listeners: Record<string, () => void> = {};

beforeEach(() => {
  sources = [];
  allowed = true;
  listeners = {};
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  vi.stubGlobal('window', { AudioContext: Ctx, addEventListener: (e: string, f: () => void) => (listeners[e] = f) });
});

it("quitter l'accueil éteint les oisillons sans toucher aux sons du jeu", async () => {
  const s = await import('../src/lib/sound.ts');
  s.playScene('dizzy');
  expect(audible()).toBeGreaterThan(9);
  s.sfx.join();
  s.stopScene();
  vi.advanceTimersByTime(300);
  expect(audible()).toBe(2);
  s.playScene('bonk');
  expect(audible()).toBeGreaterThan(2);
});

it('couper le son éteint tout ce qui est déjà lancé', async () => {
  const s = await import('../src/lib/sound.ts');
  s.playScene('dizzy');
  s.sfx.siren();
  s.setMuted(true);
  vi.advanceTimersByTime(300);
  expect(audible()).toBe(0);
});

it("débloque le son au relâchement du doigt, quand l'appui ne suffit pas", async () => {
  const s = await import('../src/lib/sound.ts');
  const woken = vi.fn();
  allowed = false;
  s.unlockOnGesture();
  s.onAudioReady(woken);
  s.unlockAudio();
  listeners.pointerdown();
  expect(s.audioReady()).toBe(false);
  allowed = true; // iPhone : seul le relâchement compte
  listeners.touchend();
  expect(s.audioReady()).toBe(true);
  listeners.click();
  expect(woken).toHaveBeenCalledTimes(1);
});

it('reprend le tournis en cours de route', async () => {
  const s = await import('../src/lib/sound.ts');
  s.playScene('dizzy');
  const all = sources.length;
  sources = [];
  s.playScene('dizzy', 1.5);
  expect(sources.length).toBeGreaterThan(0);
  expect(sources.length).toBeLessThan(all / 1.5);
});
