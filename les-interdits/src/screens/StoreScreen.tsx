import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GameHeader } from '../components/GameHeader';
import { PackCard, type PackCardStatus } from '../components/PackCard';
import { DisplayText, textStyles } from '../components/typography';
import { AppButton, Banner, Card, ConfirmDialog, SectionTitle, Screen, uiStyles } from '../components/ui';
import { colors, radius, spacing, stroke } from '../constants/theme';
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

export function StoreScreen({ navigation, route }: RootStackScreenProps<'Store'>): ReactElement {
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
    <Screen header={<GameHeader title="Boutique" onBack={() => navigation.goBack()} />}>
      {STORE_MODE === 'sandbox' ? (
        <Banner tone="info" message="Mode Sandbox : aucun paiement réel. Les achats sont simulés et enregistrés sur cet appareil." />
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

      <Card tone="paper">
        <DisplayText size={18} color={colors.textDark}>
          🎟️ Seul l'hôte paie
        </DisplayText>
        <Text style={textStyles.darkMuted}>
          Pour lancer une manche avec un pack payant, seul l'hôte du salon doit le posséder (ou avoir le Pass Hôte VIP).
          Les autres joueurs rejoignent gratuitement avec le code.
        </Text>
      </Card>

      <PackCard
        origin="custom"
        title="Pass Hôte VIP"
        description="Tous les packs (actuels et futurs) + le Générateur de Sujets Personnalisés."
        priceLabel="5,99 € / mois"
        status={entitlements.isVip ? 'vip_active' : 'vip_inactive'}
        rotate={3}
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
              <DisplayText size={20} color={colors.textDark} align="center">
                {plan.priceLabel}
              </DisplayText>
              <Text style={[textStyles.darkMuted, styles.center]}>{plan.periodLabel}</Text>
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

      <SectionTitle title="Packs de sujets" subtitle="8 thèmes par pack, 12 mots à faire deviner chacun" />
      {TOPIC_PACKS.map((pack, index) => {
        const ownership = app.packOwnership(pack.id);
        return (
          <PackCard
            key={pack.id}
            origin={pack.id}
            title={pack.name}
            description={pack.tagline}
            priceLabel={pack.priceLabel}
            status={OWNERSHIP_TO_STATUS[ownership]}
            topicTitles={getTopicsByPack(pack.id).map((topic) => topic.title)}
            highlighted={pack.id === highlightPackId}
            rotate={index % 2 === 0 ? -3 : 2}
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
        <DisplayText size={18} color={colors.gold} outline>
          🧪 Panneau de test
        </DisplayText>
        <Text style={textStyles.muted}>
          Simule en un clic chaque parcours d'achat. Packs possédés :{' '}
          {entitlements.ownedPackIds.length > 0
            ? entitlements.ownedPackIds.map((id) => getPackById(id)?.name ?? id).join(', ')
            : 'aucun'}
          . VIP : {entitlements.isVip ? 'actif' : 'inactif'}.
        </Text>
        {paidPacks.map((pack) => (
          <AppButton
            key={pack.id}
            label={`Simuler : ${pack.shortName}`}
            variant="secondary"
            size="sm"
            disabled={storeBusy !== null || entitlements.ownedPackIds.includes(pack.id)}
            onPress={() => void app.purchasePack(pack.id)}
            testID={`sandbox-buy-${pack.id}`}
          />
        ))}
        <View style={uiStyles.row}>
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
          label="Réinitialiser les achats"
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
        title="Achat simulé"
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
        title="Tout réinitialiser ?"
        message="Les packs achetés et l'abonnement simulés seront supprimés de cet appareil. Seul le pack gratuit restera."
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
  center: { textAlign: 'center' },
  vipActive: { ...textStyles.small, color: colors.gold },
  plans: { flexDirection: 'row', gap: spacing.sm },
  plan: {
    flex: 1,
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: colors.ink,
    padding: spacing.md,
    gap: spacing.xs,
  },
  planHighlight: { ...textStyles.small, color: colors.greenShade, textAlign: 'center' },
  sandbox: {
    borderWidth: stroke.border,
    borderStyle: 'dashed',
    borderColor: colors.gold,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: 'rgba(8, 1, 2, 0.72)',
  },
});
