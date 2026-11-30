import type { TopicPackId } from './game';

export type SubscriptionPlanId = 'vip_monthly' | 'vip_yearly';

export interface TopicPack {
  id: TopicPackId;
  name: string;
  /** Nom court pour les légendes de polaroïd. */
  shortName: string;
  tagline: string;
  priceEur: number;
  priceLabel: string;
  isFree: boolean;
}

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  label: string;
  priceEur: number;
  priceLabel: string;
  periodLabel: string;
  durationDays: number;
  highlight: string | null;
}

export interface ActiveSubscription {
  planId: SubscriptionPlanId;
  startedAt: number;
  expiresAt: number;
}

/** État d'achat persisté localement (AsyncStorage). */
export interface StoreState {
  schemaVersion: 1;
  ownedPackIds: TopicPackId[];
  subscription: ActiveSubscription | null;
  updatedAt: number;
}

/** Droits effectifs calculés à partir du StoreState à un instant donné. */
export interface StoreEntitlements {
  ownedPackIds: TopicPackId[];
  unlockedPackIds: TopicPackId[];
  isVip: boolean;
  vipPlanId: SubscriptionPlanId | null;
  vipExpiresAt: number | null;
  canUseCustomTopic: boolean;
}

/** Statut d'un pack pour l'utilisateur courant. */
export type PackOwnership = 'free' | 'owned' | 'vip' | 'locked';

export type StoreOperationKind = 'purchase_pack' | 'subscribe' | 'restore' | 'reset' | 'expire_vip';

export interface StoreMessage {
  tone: 'success' | 'danger' | 'info';
  text: string;
}
