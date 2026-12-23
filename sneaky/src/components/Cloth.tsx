import { useEffect, useLayoutEffect, useState } from 'react';
import type { ClientState } from '../../shared/types.ts';

/** La nappe change de couleur à chaque moment de la partie. Les teintes de texte assorties sont dans global.css ([data-cloth]). */
export const CLOTH = {
  night: '#171c28',
  ink: '#23376b',
  felt: '#14543f',
  wine: '#47182a',
  red: '#a3152f',
  violet: '#3f2b82',
  amber: '#ffb02e',
};
export type ClothName = keyof typeof CLOTH;

export function clothOf(s: ClientState | null): ClothName {
  switch (s?.phase) {
    case 'question':
      return 'ink';
    case 'questionResult':
      return s.questionResult?.success ? 'felt' : 'wine';
    case 'meeting':
    case 'vote':
      return 'red';
    case 'hunt':
      return 'violet';
    case 'gameEnd':
      return 'amber';
    default:
      return 'night';
  }
}

/** Fond de l'application : la nouvelle nappe recouvre l'ancienne en onde, comme dans le film. */
export function Cloth({ name }: { name: ClothName }) {
  const [under, setUnder] = useState(name);
  useLayoutEffect(() => {
    document.documentElement.dataset.cloth = name;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', CLOTH[name]);
  }, [name]);
  useEffect(() => {
    const t = setTimeout(() => setUnder(name), 800);
    return () => clearTimeout(t);
  }, [name]);
  return (
    <div className="cloth" style={{ background: CLOTH[under] }} aria-hidden>
      {under !== name && <span key={name} className="cloth-wave" style={{ background: CLOTH[name] }} />}
    </div>
  );
}
