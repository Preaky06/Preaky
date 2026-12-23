import { expect, it } from 'vitest';
import { typo } from '../src/lib/text.ts';

it('protège les coupures françaises', () => {
  expect(typo('Dans quel pays Nintendo a-t-elle été fondée ?')).toBe('Dans quel pays Nintendo a\u2060-\u2060t\u2060-\u2060elle été fondée\u00a0?');
  expect(typo('Qui a écrit « Les Misérables » ?')).toBe('Qui a écrit «\u00a0Les Misérables\u00a0»\u00a0?');
  expect(typo('Guns N’ Roses, Jean-Tinguely')).toBe('Guns N’ Roses, Jean-Tinguely');
});
