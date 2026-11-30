import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { AppButton, Badge, Card } from './ui';

export type PackCardStatus = 'free' | 'owned' | 'included_vip' | 'locked' | 'vip_active' | 'vip_inactive';

interface PackCardProps {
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
  testID?: string;
  children?: ReactNode;
}

const STATUS_META: Record<PackCardStatus, { label: string; color: string }> = {
  free: { label: 'GRATUIT', color: colors.success },
  owned: { label: 'ACHETÉ', color: colors.success },
  included_vip: { label: 'INCLUS VIP', color: colors.vip },
  locked: { label: 'VERROUILLÉ', color: colors.textMuted },
  vip_active: { label: 'ACTIF', color: colors.vip },
  vip_inactive: { label: 'ABONNEMENT', color: colors.vip },
};

export function PackCard({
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
  testID,
  children,
}: PackCardProps): ReactElement {
  const meta = STATUS_META[status];
  const isVipCard = status === 'vip_active' || status === 'vip_inactive';
  return (
    <Card tone={isVipCard ? 'vip' : highlighted ? 'primary' : 'default'}>
      <View style={styles.header} testID={testID}>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.price}>{priceLabel}</Text>
        </View>
        <Badge label={meta.label} color={meta.color} />
      </View>
      <Text style={styles.description}>{description}</Text>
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
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  titleBlock: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '800' },
  price: { color: colors.vip, fontSize: fontSize.small, fontWeight: '800' },
  description: { color: colors.textMuted, fontSize: fontSize.small, lineHeight: 20 },
  topics: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 4,
  },
  topic: { color: colors.text, fontSize: fontSize.small },
});
