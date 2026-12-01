import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../constants/theme';
import type { TopicOrigin } from '../types/game';
import { PackArt } from './PackArt';
import { Polaroid } from './Polaroid';
import { DisplayText, textStyles } from './typography';
import { AppButton, Badge, Card } from './ui';

export type PackCardStatus = 'free' | 'owned' | 'included_vip' | 'locked' | 'vip_active' | 'vip_inactive';

interface PackCardProps {
  origin: TopicOrigin;
  title: string;
  description: string;
  priceLabel: string;
  status: PackCardStatus;
  topicTitles?: string[];
  actionLabel?: string;
  onAction?: () => void;
  busy?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  rotate?: number;
  testID?: string;
  children?: ReactNode;
}

const STATUS_META: Record<PackCardStatus, { label: string; color: string }> = {
  free: { label: 'GRATUIT', color: colors.green },
  owned: { label: 'ACHETÉ', color: colors.green },
  included_vip: { label: 'INCLUS VIP', color: colors.gold },
  locked: { label: 'VERROUILLÉ', color: colors.cream },
  vip_active: { label: 'ACTIF', color: colors.gold },
  vip_inactive: { label: 'ABONNEMENT', color: colors.gold },
};

const POLAROID_WIDTH = 132;

/** Pack ou abonnement : polaroïd illustré, statut, prix et action d'achat. */
export function PackCard({
  origin,
  title,
  description,
  priceLabel,
  status,
  topicTitles,
  actionLabel,
  onAction,
  busy = false,
  disabled = false,
  highlighted = false,
  rotate = -3,
  testID,
  children,
}: PackCardProps): ReactElement {
  const meta = STATUS_META[status];
  const isVipCard = status === 'vip_active' || status === 'vip_inactive';
  return (
    <Card tone={isVipCard ? 'vip' : highlighted ? 'primary' : 'default'} testID={testID}>
      <View style={styles.top}>
        <Polaroid
          caption={priceLabel}
          width={POLAROID_WIDTH}
          rotate={rotate}
          fastenerColor={isVipCard ? colors.gold : highlighted ? colors.primary : colors.danger}
        >
          <PackArt origin={origin} width={POLAROID_WIDTH - 27} locked={status === 'locked'} />
        </Polaroid>
        <View style={styles.info}>
          <Badge label={meta.label} color={meta.color} />
          <DisplayText size={19} shadow>
            {title}
          </DisplayText>
          <Text style={textStyles.muted}>{description}</Text>
        </View>
      </View>
      {topicTitles && topicTitles.length > 0 ? (
        <View style={styles.topics}>
          {topicTitles.map((topicTitle) => (
            <Text key={topicTitle} style={styles.topic} numberOfLines={1}>
              • {topicTitle}
            </Text>
          ))}
        </View>
      ) : null}
      {children}
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          loading={busy}
          disabled={disabled}
          variant={isVipCard ? 'vip' : 'primary'}
          testID={testID ? `${testID}-action` : undefined}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start', paddingTop: spacing.sm },
  info: { flex: 1, gap: spacing.xs },
  topics: {
    backgroundColor: 'rgba(8, 1, 2, 0.55)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.ink,
    padding: spacing.md,
    gap: 3,
  },
  topic: { ...textStyles.small, color: colors.text },
});
