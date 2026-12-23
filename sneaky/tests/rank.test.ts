import { describe, expect, it } from 'vitest';
import { rankOf, winnerTitle } from '../src/lib/rank.ts';

const names = { a: 'Tom', b: 'Hugo', c: 'Inès', d: 'Léa' };
const rank = (...scores: number[]) => scores.map((score, i) => ({ id: 'abcd'[i], score }));

describe('classement', () => {
  it('donne le même rang aux ex æquo', () => {
    const r = rank(1150, 1150, 900, 100);
    expect(r.map((x) => rankOf(x.score, r))).toEqual([1, 1, 3, 4]);
  });

  it('annonce le bon titre', () => {
    expect(winnerTitle(rank(900, 500), names, 'a')).toBe('Tu gagnes');
    expect(winnerTitle(rank(900, 500), names, 'b')).toBe('Tom gagne');
    expect(winnerTitle(rank(1150, 1150, 900), names, 'c')).toBe('Égalité entre Tom et Hugo');
    expect(winnerTitle(rank(1150, 1150, 900), names, 'a')).toBe('Égalité avec Hugo');
    expect(winnerTitle(rank(1150, 1150, 900), names, 'b')).toBe('Égalité avec Tom');
    expect(winnerTitle(rank(300, 300, 300), names, 'a')).toBe('Égalité à 3');
    expect(winnerTitle([], names)).toBe('Partie terminée');
  });
});
