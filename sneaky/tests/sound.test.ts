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
class Ctx {
  state = 'running';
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

beforeEach(() => {
  sources = [];
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  vi.stubGlobal('window', { AudioContext: Ctx });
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
