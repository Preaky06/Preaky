import type { ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../constants/theme';
import { TOPIC_PACKS } from '../data/topics';
import type { TopicOrigin } from '../types/game';
import type { PackOwnership } from '../types/store';
import { PackArt } from './PackArt';
import { Polaroid } from './Polaroid';
import { Badge } from './ui';

interface StripItem {
  origin: TopicOrigin;
  caption: string;
  status: string;
  statusColor: string;
  locked: boolean;
}

const ITEM_WIDTH = 120;
const TILTS = [-4, 3, -2, 4, -3];

function buildItems(ownership: (origin: TopicOrigin) => PackOwnership): StripItem[] {
  const packs: StripItem[] = TOPIC_PACKS.map((pack) => {
    const state = ownership(pack.id);
    return {
      origin: pack.id,
      caption: pack.shortName,
      status: state === 'free' ? 'GRATUIT' : state === 'owned' ? 'ACHETÉ' : state === 'vip' ? 'INCLUS VIP' : pack.priceLabel,
      statusColor: state === 'locked' ? colors.cream : state === 'vip' ? colors.gold : colors.green,
      locked: state === 'locked',
    };
  });
  const custom = ownership('custom');
  return [
    ...packs,
    {
      origin: 'custom',
      caption: 'Sujets perso',
      status: custom === 'locked' ? 'PASS VIP' : 'DÉBLOQUÉ',
      statusColor: colors.gold,
      locked: custom === 'locked',
    },
  ];
}

/** Polaroïds des packs accrochés à un fil par des pinces, défilement horizontal. */
export function PackStrip({
  ownership,
  onOpen,
}: {
  ownership: (origin: TopicOrigin) => PackOwnership;
  onOpen: (origin: TopicOrigin) => void;
}): ReactElement {
  const items = buildItems(ownership);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      snapToInterval={ITEM_WIDTH + spacing.lg}
      decelerationRate="fast"
    >
      <View style={styles.rope} pointerEvents="none" />
      {items.map((item, index) => (
        <View key={item.origin} style={styles.item}>
          <Polaroid
            caption={item.caption}
            width={ITEM_WIDTH}
            rotate={TILTS[index % TILTS.length] ?? 0}
            fastener="clip"
            fastenerColor={index % 2 === 0 ? colors.primary : colors.danger}
            onPress={() => onOpen(item.origin)}
            accessibilityLabel={`Pack ${item.caption}, ${item.status}. Voir les sujets`}
            testID={`pack-strip-${item.origin}`}
          >
            <PackArt origin={item.origin} width={ITEM_WIDTH - 27} locked={item.locked} />
          </Polaroid>
          <View style={styles.status}>
            <Badge label={item.status} color={item.statusColor} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingTop: 22, paddingBottom: spacing.lg, gap: spacing.lg },
  rope: {
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.ink,
  },
  item: { width: ITEM_WIDTH, alignItems: 'center' },
  status: { marginTop: spacing.sm, alignItems: 'center' },
});
