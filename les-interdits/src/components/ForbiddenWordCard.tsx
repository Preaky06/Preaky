import { useEffect, useRef, type ReactElement } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { colors, fonts, radius, spacing, stroke } from '../constants/theme';
import { DisplayText } from './typography';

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

/** Mini panneau sens interdit. */
function NoEntrySign(): ReactElement {
  return (
    <Svg width={36} height={36} viewBox="0 0 36 36">
      <Circle cx={18} cy={18} r={16} fill={colors.paper} stroke={colors.ink} strokeWidth={2.5} />
      <Circle cx={18} cy={18} r={12.5} fill={colors.danger} />
      <Rect x={9} y={15} width={18} height={6} rx={1.5} fill={colors.white} />
    </Svg>
  );
}

/** Mot interdit sur une plaque de signalisation : fond blanc, cadre rouge, légèrement penchée. */
export function ForbiddenWordCard({ word, index, isNew, foundByNames, testID }: ForbiddenWordCardProps): ReactElement {
  const appear = useRef(new Animated.Value(isNew ? 0 : 1)).current;

  useEffect(() => {
    if (!isNew) return;
    Animated.spring(appear, { toValue: 1, friction: 4, tension: 90, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [appear, isNew]);

  const found = foundByNames.length > 0;
  const tilt = index % 2 === 0 ? '-1.2deg' : '1deg';
  return (
    <Animated.View
      testID={testID}
      accessibilityLabel={`Mot interdit ${index + 1} : ${word}${isNew ? ', nouveau' : ''}${
        found ? `, percé à jour par ${foundByNames.join(', ')}` : ''
      }`}
      style={{
        opacity: appear,
        transform: [{ rotate: tilt }, { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
      }}
    >
      <View style={styles.plate}>
        <View style={[styles.inner, found && styles.innerFound]}>
          <NoEntrySign />
          <View style={styles.body}>
            <DisplayText size={26} color={colors.textDark} numberOfLines={2}>
              {word}
            </DisplayText>
            {found ? <Text style={styles.foundText}>🔍 Percé à jour par {foundByNames.join(', ')}</Text> : null}
          </View>
        </View>
      </View>
      {isNew ? (
        <View style={styles.newBadge} pointerEvents="none">
          <Text style={styles.newBadgeText}>NOUVEAU !</Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  plate: {
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    padding: 4,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg - 6,
    borderWidth: 4,
    borderColor: colors.danger,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 58,
  },
  innerFound: { backgroundColor: '#E9E5F8', borderStyle: 'dashed' },
  body: { flex: 1, gap: 2 },
  foundText: { fontFamily: fonts.bodyBlack, fontSize: 12, color: colors.danger },
  newBadge: {
    position: 'absolute',
    top: -10,
    right: 10,
    backgroundColor: colors.gold,
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    transform: [{ rotate: '6deg' }],
  },
  newBadgeText: { fontFamily: fonts.display, fontSize: 12, paddingTop: 2, color: colors.textDark, letterSpacing: 0.6 },
});
