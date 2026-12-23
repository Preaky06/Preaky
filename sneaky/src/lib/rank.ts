interface Scored {
  id: string;
  score: number;
}

/** Rang d'un score : les ex æquo partagent le même, et le suivant saute d'autant (1, 1, 3). */
export const rankOf = (score: number, all: Pick<Scored, 'score'>[]) => 1 + all.filter((o) => o.score > score).length;

/** Titre de fin de partie, égalités comprises. */
export function winnerTitle(ranking: Scored[], names: Record<string, string | undefined>, meId?: string): string {
  const first = ranking.filter((r) => rankOf(r.score, ranking) === 1);
  if (!first.length) return 'Partie terminée';
  if (first.length > 2) return `Égalité à ${first.length}`;
  const name = (id: string) => names[id] ?? 'Un joueur';
  if (first.length === 1) return first[0].id === meId ? 'Tu gagnes' : `${name(first[0].id)} gagne`;
  const other = first.find((r) => r.id !== meId)!;
  return first.some((r) => r.id === meId) ? `Égalité avec ${name(other.id)}` : `Égalité entre ${name(first[0].id)} et ${name(first[1].id)}`;
}
