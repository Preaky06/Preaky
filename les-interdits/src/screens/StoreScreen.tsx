import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PackCard, type PackCardStatus } from '../components/PackCard';
import { AppButton, Banner, Card, ConfirmDialog, SectionTitle, Screen, uiStyles } from '../components/ui';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { getPackById, getTopicsByPack, TOPIC_PACKS } from '../data/topics';
import { useAppStore } from '../hooks/useAppStore';
import { getSubscriptionPlan, STORE_MODE, SUBSCRIPTION_PLANS } from '../services/storeService';
import type { TopicPackId } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';
import type { PackOwnership, SubscriptionPlanId } from '../types/store';

type PendingPurchase = { kind: 'pack'; packId: TopicPackId } | { kind: 'plan'; planId: SubscriptionPlanId };

const OWNERSHIP_TO_STATUS: Record<PackOwnership, PackCardStatus> = {
  free: 'free',
  owned: 'owned',
  vip: 'included_vip',
  locked: 'locked',
};

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function StoreScreen({ route }: RootStackScreenProps<'Store'>): ReactElement {
  const app = useAppStore();
  const { entitlements, storeBusy, storeMessage, clearStoreMessage } = app;
  const highlightPackId = route.params?.highlightPackId;
  const [pending, setPending] = useState<PendingPurchase | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => () => clearStoreMessage(), [clearStoreMessage]);

  const pendingLabel = (() => {
    if (!pending) return '';
    if (pending.kind === 'pack') {
      const pack = getPackById(pending.packId);
      return pack ? `« ${pack.name} » pour ${pack.priceLabel}` : '';
    }
    const plan = getSubscriptionPlan(pending.planId);
    return `${plan.label} (${plan.priceLabel} ${plan.periodLabel})`;
  })();

  const confirmPurchase = async () => {
    const purchase = pending;
    if (!purchase) return;
    if (purchase.kind === 'pack') await app.purchasePack(purchase.packId);
    else await app.activateSubscription(purchase.planId);
    setPending(null);
  };

  const paidPacks = TOPIC_PACKS.filter((pack) => !pack.isFree);

  return (
    <Screen>
      {STORE_MODE === 'sandbox' ? (
        <Banner
          tone="info"
          message="Mode Sandbox : aucun paiement réel. Les achats sont simulés et enregistrés sur cet appareil."
        />
      ) : null}
      {storeMessage ? (
        <Banner
          tone={storeMessage.tone}
          message={storeMessage.text}
          actionLabel="OK"
          onAction={clearStoreMessage}
          testID="store-message"
        />
      ) : null}

      <Card>
        <Text style={styles.ruleTitle}>🎟️ Seul l'hôte paie</Text>
        <Text style={uiStyles.muted}>
          Pour lancer une manche avec un pack payant, seul l'hôte du salon doit le posséder (ou avoir le Pass Hôte
          VIP). Les autres joueurs rejoignent gratuitement avec le code et ne voient que leurs propres mots.
        </Text>
      </Card>

      <PackCard
        title="👑 Pass Hôte VIP"
        description="Tous les packs de sujets (actuels et futurs) + le Générateur de Sujets Personnalisés : un thème libre devient un sujet complet avec mots interdits progressifs."
        priceLabel="5,99 € / mois ou 29,99 € / an"
        status={entitlements.isVip ? 'vip_active' : 'vip_inactive'}
        testID="store-vip"
      >
        {entitlements.isVip && entitlements.vipPlanId && entitlements.vipExpiresAt ? (
          <Text style={styles.vipActive}>
            {getSubscriptionPlan(entitlements.vipPlanId).label} — actif jusqu'au {formatDate(entitlements.vipExpiresAt)}
          </Text>
        ) : null}
        <View style={styles.plans}>
          {SUBSCRIPTION_PLANS.map((plan) => (
            <View key={plan.id} style={styles.plan}>
              <Text style={styles.planPrice}>
                {plan.priceLabel} <Text style={styles.planPeriod}>{plan.periodLabel}</Text>
              </Text>
              {plan.highlight ? <Text style={styles.planHighlight}>{plan.highlight}</Text> : null}
              <AppButton
                label={entitlements.isVip ? 'Prolonger' : "S'abonner"}
                variant="vip"
                size="sm"
                loading={storeBusy === 'subscribe' && pending?.kind === 'plan' && pending.planId === plan.id}
                disabled={storeBusy !== null}
                onPress={() => setPending({ kind: 'plan', planId: plan.id })}
                testID={`store-plan-${plan.id}`}
              />
            </View>
          ))}
        </View>
      </PackCard>

      <SectionTitle title="Packs de sujets" subtitle="8 sujets par pack, 12 mots interdits par sujet" />
      {TOPIC_PACKS.map((pack) => {
        const ownership = app.packOwnership(pack.id);
        return (
          <PackCard
            key={pack.id}
            title={pack.name}
            description={pack.tagline}
            priceLabel={pack.priceLabel}
            status={OWNERSHIP_TO_STATUS[ownership]}
            topicTitles={getTopicsByPack(pack.id).map((topic) => topic.title)}
            highlighted={pack.id === highlightPackId}
            actionLabel={ownership === 'locked' ? `Acheter ${pack.priceLabel}` : undefined}
            onAction={() => setPending({ kind: 'pack', packId: pack.id })}
            busy={storeBusy === 'purchase_pack' && pending?.kind === 'pack' && pending.packId === pack.id}
            disabled={storeBusy !== null}
            testID={`store-pack-${pack.id}`}
          />
        );
      })}

      <AppButton
        label="Restaurer mes achats"
        variant="secondary"
        onPress={() => void app.restorePurchases()}
        loading={storeBusy === 'restore'}
        disabled={storeBusy !== null}
        testID="store-restore"
      />

      <View style={styles.sandbox} testID="store-sandbox">
        <Text style={styles.sandboxTitle}>🧪 Panneau de test (Sandbox)</Text>
        <Text style={uiStyles.muted}>
          Simule en un clic chaque parcours d'achat. Packs possédés :{' '}
          {entitlements.ownedPackIds.length > 0
            ? entitlements.ownedPackIds.map((id) => getPackById(id)?.name ?? id).join(', ')
            : 'aucun'}
          . VIP : {entitlements.isVip ? 'actif' : 'inactif'}.
        </Text>
        {paidPacks.map((pack) => (
          <AppButton
            key={pack.id}
            label={`Simuler l'achat : ${pack.name}`}
            variant="secondary"
            size="sm"
            disabled={storeBusy !== null || entitlements.ownedPackIds.includes(pack.id)}
            onPress={() => void app.purchasePack(pack.id)}
            testID={`sandbox-buy-${pack.id}`}
          />
        ))}
        <View style={styles.sandboxRow}>
          <AppButton
            label="VIP mensuel"
            variant="vip"
            size="sm"
            style={uiStyles.flex}
            disabled={storeBusy !== null}
            onPress={() => void app.activateSubscription('vip_monthly')}
            testID="sandbox-vip-monthly"
          />
          <AppButton
            label="VIP annuel"
            variant="vip"
            size="sm"
            style={uiStyles.flex}
            disabled={storeBusy !== null}
            onPress={() => void app.activateSubscription('vip_yearly')}
            testID="sandbox-vip-yearly"
          />
        </View>
        <AppButton
          label="Faire expirer le VIP"
          variant="warning"
          size="sm"
          disabled={storeBusy !== null || !entitlements.isVip}
          onPress={() => void app.expireSubscription()}
          testID="sandbox-expire-vip"
        />
        <AppButton
          label="Réinitialiser tous les achats"
          variant="danger"
          size="sm"
          disabled={storeBusy !== null}
          loading={storeBusy === 'reset'}
          onPress={() => setConfirmReset(true)}
          testID="sandbox-reset"
        />
      </View>

      <ConfirmDialog
        visible={pending !== null}
        title="Confirmer l'achat (simulé)"
        message={`${pendingLabel}\n\nMode Sandbox : aucun paiement ne sera débité.`}
        confirmLabel="Confirmer"
        tone="vip"
        busy={storeBusy !== null}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirmPurchase()}
        testID="store-confirm"
      />
      <ConfirmDialog
        visible={confirmReset}
        title="Réinitialiser les achats ?"
        message="Tous les packs achetés et l'abonnement simulés seront supprimés de cet appareil. Seul le pack gratuit restera."
        confirmLabel="Réinitialiser"
        tone="danger"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          void app.resetSandbox();
        }}
        testID="store-confirm-reset"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  ruleTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '800' },
  vipActive: { color: colors.vip, fontSize: fontSize.small, fontWeight: '800' },
  plans: { flexDirection: 'row', gap: spacing.sm },
  plan: {
    flex: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  planPrice: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '900' },
  planPeriod: { color: colors.textMuted, fontSize: fontSize.small, fontWeight: '600' },
  planHighlight: { color: colors.success, fontSize: fontSize.tiny, fontWeight: '800' },
  sandbox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.info,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: '#0E1622',
  },
  sandboxTitle: { color: colors.info, fontSize: fontSize.body, fontWeight: '900' },
  sandboxRow: { flexDirection: 'row', gap: spacing.sm },
});
