/** Espaces insécables du français : pas de guillemet ni de point d'interrogation seul en début ou en fin de ligne. */
export const typo = (s: string) => s.replace(/« /g, '«\u00a0').replace(/ ([»?!:;%€])/g, '\u00a0$1');
