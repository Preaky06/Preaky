/** Typographie française : ni guillemet ni point d'interrogation seul en début ou en fin de ligne, et « a-t-elle » ne se coupe pas. */
export const typo = (s: string) =>
  s
    .replace(/« /g, '«\u00a0')
    .replace(/ ([»?!:;%€])/g, '\u00a0$1')
    .replace(/-t-(?=il|elle|on)/g, '\u2060-\u2060t\u2060-\u2060');
