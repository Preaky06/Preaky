import { useEffect, useRef, type ReactElement } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';

interface ForbiddenWordCardProps {
  word: string;
  /** Position dans l'escalade (0 = mot initial). */
  index: number;
  isNew: boolean;
  /** Pseudos des joueurs qui ont percé ce mot à jour. */
  foundByNames: string[];
  testID?: string;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function ForbiddenWordCard({
  word,
  index,
  isNew,
  foundByNames,
  testID,
}: ForbiddenWordCardProps): ReactElement {
  const appear = useRef(new Animated.Value(isNew ? 0 : 1)).current;

  useEffect(() => {
    if (!isNew) return;
    Animated.spring(appear, {
      toValue: 1,
      friction: 5,
      tension: 80,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [appear, isNew]);

  const found = foundByNames.length > 0;
  return (
    <Animated.View
      testID={testID}
      accessibilityLabel={`Mot interdit ${index + 1} : ${word}${isNew ? ', nouveau' : ''}${
        found ? `, percé à jour par ${foundByNames.join(', ')}` : ''
      }`}
      style={[
        styles.card,
        isNew && styles.cardNew,
        found && styles.cardFound,
        {
          opacity: appear,
          transform: [{ scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
        },
      ]}
    >
      <View style={styles.indexBubble}>
        <Text style={styles.indexText}>{index + 1}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.word} numberOfLines={2} adjustsFontSizeToFit>
          {word}
        </Text>
        {found ? (
          <Text style={styles.foundText}>🔍 Percé à jour par {foundByNames.join(', ')}</Text>
        ) : null}
      </View>
      {isNew ? (
        <View style={styles.newBadge}>
          <Text style={styles.newBadgeText}>NOUVEAU</Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 64,
  },
  cardNew: { backgroundColor: colors.primarySoft, borderColor: colors.vip },
  cardFound: { borderStyle: 'dashed' },
  indexBubble: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: { color: colors.onPrimary, fontWeight: '900', fontSize: fontSize.small },
  body: { flex: 1, gap: 2 },
  word: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  foundText: { color: colors.warning, fontSize: fontSize.tiny, fontWeight: '700' },
  newBadge: {
    backgroundColor: colors.vip,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  newBadgeText: { color: colors.onVip, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
});
