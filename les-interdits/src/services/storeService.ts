import { TOPIC_PACKS } from '../data/topics';
import type { Topic, TopicPackId } from '../types/game';
import type {
  PackOwnership,
  StoreEntitlements,
  StoreState,
  SubscriptionPlan,
  SubscriptionPlanId,
} from '../types/store';
import { readJson, STORAGE_KEYS, writeJson } from './storage';

/**
 * Boutique en mode Sandbox : aucun paiement réel n'est effectué. Les achats sont simulés et persistés
 * localement pour tester tous les parcours (pack, abonnement, restauration, réinitialisation).
 * Un fournisseur de paiement natif (StoreKit / Google Play Billing) remplacerait le corps des fonctions
 * `purchasePack` et `activateSubscription` sans changer leur contrat.
 */
export const STORE_MODE = 'sandbox' as const;

const SANDBOX_LATENCY_MS = 450;
const DAY_MS = 24 * 60 * 60 * 1000;

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlan[] = [
  {
    id: 'vip_monthly',
    label: 'Pass Hôte VIP — Mensuel',
    priceEur: 5.99,
    priceLabel: '5,99 €',
    periodLabel: '/ mois',
    durationDays: 30,
    highlight: null,
  },
  {
    id: 'vip_yearly',
    label: 'Pass Hôte VIP — Annuel',
    priceEur: 29.99,
    priceLabel: '29,99 €',
    periodLabel: '/ an',
    durationDays: 365,
    highlight: '-58 % vs mensuel',
  },
];

export function getSubscriptionPlan(planId: SubscriptionPlanId): SubscriptionPlan {
  const plan = SUBSCRIPTION_PLANS.find((candidate) => candidate.id === planId);
  if (!plan) throw new Error(`Formule inconnue : ${planId}`);
  return plan;
}

const PACK_IDS: readonly TopicPackId[] = TOPIC_PACKS.map((pack) => pack.id);
const PAID_PACK_IDS: readonly TopicPackId[] = TOPIC_PACKS.filter((pack) => !pack.isFree).map(
  (pack) => pack.id,
);
const FREE_PACK_IDS: readonly TopicPackId[] = TOPIC_PACKS.filter((pack) => pack.isFree).map(
  (pack) => pack.id,
);

export function createEmptyStoreState(now: number = Date.now()): StoreState {
  return { schemaVersion: 1, ownedPackIds: [], subscription: null, updatedAt: now };
}

function isStoreState(value: unknown): value is StoreState {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.schemaVersion !== 1 || typeof candidate.updatedAt !== 'number') return false;
  if (
    !Array.isArray(candidate.ownedPackIds) ||
    !candidate.ownedPackIds.every(
      (id) => typeof id === 'string' && (PACK_IDS as readonly string[]).includes(id),
    )
  ) {
    return false;
  }
  const sub = candidate.subscription;
  if (sub === null) return true;
  if (typeof sub !== 'object' || sub === undefined) return false;
  const subscription = sub as Record<string, unknown>;
  return (
    (subscription.planId === 'vip_monthly' || subscription.planId === 'vip_yearly') &&
    typeof subscription.startedAt === 'number' &&
    typeof subscription.expiresAt === 'number'
  );
}

export async function loadStoreState(): Promise<StoreState> {
  return (await readJson(STORAGE_KEYS.store, isStoreState)) ?? createEmptyStoreState();
}

async function saveStoreState(state: StoreState): Promise<StoreState> {
  await writeJson(STORAGE_KEYS.store, state);
  return state;
}

function simulateStoreLatency(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, SANDBOX_LATENCY_MS));
}

export function isSubscriptionActive(state: StoreState, now: number = Date.now()): boolean {
  return state.subscription !== null && state.subscription.expiresAt > now;
}

export function canUsePack(state: StoreState, packId: TopicPackId, now: number = Date.now()): boolean {
  return (
    FREE_PACK_IDS.includes(packId) ||
    state.ownedPackIds.includes(packId) ||
    isSubscriptionActive(state, now)
  );
}

export function canUseCustomTopic(state: StoreState, now: number = Date.now()): boolean {
  return isSubscriptionActive(state, now);
}

export function canUseTopic(
  state: StoreState,
  topic: Pick<Topic, 'packId'>,
  now: number = Date.now(),
): boolean {
  return topic.packId === 'custom' ? canUseCustomTopic(state, now) : canUsePack(state, topic.packId, now);
}

export function getPackOwnership(
  state: StoreState,
  packId: TopicPackId,
  now: number = Date.now(),
): PackOwnership {
  if (FREE_PACK_IDS.includes(packId)) return 'free';
  if (state.ownedPackIds.includes(packId)) return 'owned';
  if (isSubscriptionActive(state, now)) return 'vip';
  return 'locked';
}

export function getEntitlements(state: StoreState, now: number = Date.now()): StoreEntitlements {
  const isVip = isSubscriptionActive(state, now);
  return {
    ownedPackIds: [...state.ownedPackIds],
    unlockedPackIds: PACK_IDS.filter((id) => canUsePack(state, id, now)),
    isVip,
    vipPlanId: isVip && state.subscription ? state.subscription.planId : null,
    vipExpiresAt: isVip && state.subscription ? state.subscription.expiresAt : null,
    canUseCustomTopic: isVip,
  };
}

export async function purchasePack(packId: TopicPackId): Promise<StoreState> {
  if (!PAID_PACK_IDS.includes(packId)) {
    throw new Error('Ce pack est gratuit : il est déjà disponible.');
  }
  await simulateStoreLatency();
  const current = await loadStoreState();
  if (current.ownedPackIds.includes(packId)) {
    throw new Error('Tu possèdes déjà ce pack.');
  }
  return saveStoreState({
    ...current,
    ownedPackIds: [...current.ownedPackIds, packId],
    updatedAt: Date.now(),
  });
}

export async function activateSubscription(planId: SubscriptionPlanId): Promise<StoreState> {
  const plan = getSubscriptionPlan(planId);
  await simulateStoreLatency();
  const current = await loadStoreState();
  const now = Date.now();
  const base = isSubscriptionActive(current, now) && current.subscription ? current.subscription.expiresAt : now;
  return saveStoreState({
    ...current,
    subscription: {
      planId,
      startedAt: current.subscription && isSubscriptionActive(current, now) ? current.subscription.startedAt : now,
      expiresAt: base + plan.durationDays * DAY_MS,
    },
    updatedAt: now,
  });
}

/** Relit les droits persistés et purge un abonnement expiré. */
export async function restorePurchases(): Promise<StoreState> {
  await simulateStoreLatency();
  const current = await loadStoreState();
  const now = Date.now();
  const restored: StoreState = {
    ...current,
    ownedPackIds: current.ownedPackIds.filter((id) => PAID_PACK_IDS.includes(id)),
    subscription: isSubscriptionActive(current, now) ? current.subscription : null,
    updatedAt: now,
  };
  return saveStoreState(restored);
}

export async function resetSandboxEntitlements(): Promise<StoreState> {
  return saveStoreState(createEmptyStoreState());
}

/** Outil Sandbox : fait expirer immédiatement l'abonnement pour tester le retour au mode gratuit. */
export async function expireSandboxSubscription(): Promise<StoreState> {
  const current = await loadStoreState();
  if (!current.subscription) throw new Error("Aucun abonnement à faire expirer.");
  const now = Date.now();
  return saveStoreState({
    ...current,
    subscription: { ...current.subscription, expiresAt: now - 1 },
    updatedAt: now,
  });
}
