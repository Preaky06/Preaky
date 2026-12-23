import { describe, expect, it } from 'vitest';
import { BOX, FACES, choreograph, nextOutcome, type Outcome } from '../src/lib/whack.ts';

const OUTCOMES: Outcome[] = ['miss', 'double', 'hit'];

describe('accueil : la taupe et le maillet', () => {
  it('produit des pistes valides : temps croissants, éléments connus, retour à la pose de départ', () => {
    for (const o of OUTCOMES)
      for (const idle of [40, 60, 900, 2000]) {
        const s = choreograph(o, idle);
        expect(s.duration).toBeGreaterThan(s.strike);
        for (const [n, keys] of Object.entries(s.tracks)) {
          expect(BOX[n] ?? n === 'eyes', n).toBeTruthy();
          const at = keys.map((k) => k.offset as number);
          expect(at[0], n).toBe(0);
          expect(at[at.length - 1], n).toBe(1);
          at.forEach((v, i) => i && expect(v, `${o} ${n} ${i}`).toBeGreaterThanOrEqual(at[i - 1]));
          if (['mole', 'hammer', 'paws', 'owl'].includes(n)) expect(keys[keys.length - 1].transform, `${o} ${n}`).toBe(keys[0].transform);
        }
      }
  });

  it('montre toujours une seule tête à la fois', () => {
    for (const o of OUTCOMES) {
      const s = choreograph(o, 900);
      const n = s.tracks['mole-cool'].length;
      for (let i = 0; i < n; i++) expect(FACES.filter((f) => s.tracks[`mole-${f}`][i].opacity === 1)).toHaveLength(1);
    }
  });

  it('associe à chaque issue le bon bruitage, pile sur l’impact', () => {
    const cue = (o: Outcome) => choreograph(o, 900).cues.map(([, c]) => c);
    expect(cue('hit')).toContain('bonk');
    expect(cue('hit')).toContain('dizzy');
    expect(cue('hit')).not.toContain('tok');
    expect(cue('miss').filter((c) => c === 'tok')).toHaveLength(1);
    expect(cue('double').filter((c) => c === 'tok')).toHaveLength(2);
    expect(cue('miss')).not.toContain('bonk');
    const hit = choreograph('hit', 900);
    expect(hit.cues.find(([, c]) => c === 'bonk')![0]).toBe(hit.strike);
  });

  it('touche parfois, jamais plus de deux ratés de suite', () => {
    let missed = 0;
    let hits = 0;
    let worst = 0;
    for (let i = 0; i < 4000; i++) {
      if (nextOutcome(missed) === 'hit') {
        hits++;
        missed = 0;
      } else missed++;
      worst = Math.max(worst, missed);
    }
    expect(worst).toBe(2);
    expect(hits / 4000).toBeGreaterThan(0.45);
    expect(hits / 4000).toBeLessThan(0.6);
  });
});
