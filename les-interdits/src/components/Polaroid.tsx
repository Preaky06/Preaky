import type { ReactElement, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { colors, fonts, stroke } from '../constants/theme';

export type PolaroidFastener = 'pin' | 'clip' | 'none';

interface PolaroidProps {
  caption: string;
  children: ReactNode;
  width: number;
  rotate?: number;
  fastener?: PolaroidFastener;
  fastenerColor?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

function Pin({ color }: { color: string }): ReactElement {
  return (
    <Svg width={30} height={38} viewBox="0 0 30 38">
      <Path d="M 15 22 L 12 37" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={15} cy={14} r={11} fill={color} stroke={colors.ink} strokeWidth={3} />
      <Ellipse cx={11} cy={10} rx={3.5} ry={2.5} fill={colors.white} opacity={0.7} />
    </Svg>
  );
}

/** Pince à dessin qui accroche la photo à un fil. */
function Clip({ color }: { color: string }): ReactElement {
  return (
    <Svg width={30} height={30} viewBox="0 0 30 30">
      <Path d="M 9 9 Q 15 0 21 9" stroke={colors.steel} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M 9 9 Q 15 0 21 9" stroke={colors.ink} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Rect x={4} y={9} width={22} height={17} rx={3} fill={color} stroke={colors.ink} strokeWidth={3} />
      <Rect x={8} y={12} width={14} height={3} rx={1.5} fill={colors.white} opacity={0.35} />
    </Svg>
  );
}

/** Photo polaroïd : cadre papier cerné d'encre, légende en police cartoon, punaise ou pince. */
export function Polaroid({
  caption,
  children,
  width,
  rotate = 0,
  fastener = 'pin',
  fastenerColor = colors.primary,
  onPress,
  style,
  testID,
  accessibilityLabel,
}: PolaroidProps): ReactElement {
  const captionSize = width >= 150 ? 17 : width >= 110 ? 14 : 12;
  const content = (
    <View style={{ transform: [{ rotate: `${rotate}deg` }] }}>
      <View style={[styles.shadow, { width }]} />
      <View style={[styles.frame, { width }]}>
        <View style={styles.photo}>{children}</View>
        <Text style={[styles.caption, { fontSize: captionSize }]} numberOfLines={2}>
          {caption.toUpperCase()}
        </Text>
      </View>
      {fastener === 'pin' ? (
        <View style={styles.pin} pointerEvents="none">
          <Pin color={fastenerColor} />
        </View>
      ) : null}
      {fastener === 'clip' ? (
        <View style={styles.clip} pointerEvents="none">
          <Clip color={fastenerColor} />
        </View>
      ) : null}
    </View>
  );
  if (!onPress) {
    return (
      <View style={style} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? caption}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: colors.paper,
    borderWidth: stroke.border,
    borderColor: colors.ink,
    borderRadius: 8,
    padding: 8,
    paddingBottom: 10,
    gap: 8,
  },
  photo: {
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderRadius: 3,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    fontFamily: fonts.display,
    color: colors.paperInk,
    textAlign: 'center',
    paddingTop: 3,
  },
  shadow: {
    position: 'absolute',
    top: 6,
    left: 5,
    bottom: -6,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  pin: { position: 'absolute', top: -20, right: -8 },
  clip: { position: 'absolute', top: -18, left: 0, right: 0, alignItems: 'center' },
  pressed: { transform: [{ scale: 0.97 }] },
});
