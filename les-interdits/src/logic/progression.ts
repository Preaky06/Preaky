import { TOPIC_PACKS } from '../data/topics';
import type { PlayerProgress, TopicOrigin, TopicPack, TopicPackId } from '../types/game';

/**
 * Déblocage des collections en jouant : chaque point gagné en partie s'ajoute à la progression
 * locale, et une collection s'ouvre dès que le total atteint son seuil. Rien n'est payant.
 */

export const EMPTY_PROGRESS: PlayerProgress = { schemaVersion: 1, points: 0 };

export function isPlayerProgress(value: unknown): value is PlayerProgress {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Record<string, unknown>).schemaVersion === 1 &&
    typeof (value as Record<string, unknown>).points === 'number' &&
    Number.isFinite((value as Record<string, unknown>).points) &&
    ((value as Record<string, unknown>).points as number) >= 0
  );
}

export function packUnlockAt(packId: TopicPackId): number {
  return TOPIC_PACKS.find((pack) => pack.id === packId)?.unlockAt ?? Number.POSITIVE_INFINITY;
}

export function isPackUnlocked(packId: TopicPackId, points: number): boolean {
  return points >= packUnlockAt(packId);
}

/** Les thèmes personnalisés sont gratuits ; ceux du catalogue suivent le déblocage de leur collection. */
export function isOriginUnlocked(origin: TopicOrigin, points: number): boolean {
  return origin === 'custom' || isPackUnlocked(origin, points);
}

/** Prochaine collection à débloquer, ou null quand tout est ouvert. */
export function nextPackToUnlock(points: number): TopicPack | null {
  return TOPIC_PACKS.find((pack) => pack.unlockAt > points) ?? null;
}

/** Collections ouvertes en passant de `before` à `after` points. */
export function packsUnlockedBetween(before: number, after: number): TopicPack[] {
  return TOPIC_PACKS.filter((pack) => pack.unlockAt > before && pack.unlockAt <= after);
}

export function addPoints(progress: PlayerProgress, earned: number): PlayerProgress {
  if (!Number.isFinite(earned) || earned <= 0) return progress;
  return { ...progress, points: progress.points + Math.round(earned) };
}
