import { memo, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../constants/theme';

/** Croix rouges tracées « à la main » (viewBox 100 x 200) : le motif des Interdits. */
const MARKS: { x: number; y: number; size: number; rotate: number; opacity: number }[] = [
  { x: 12, y: 9, size: 9, rotate: 8, opacity: 0.5 },
  { x: 84, y: 16, size: 13, rotate: -12, opacity: 0.38 },
  { x: 56, y: 4, size: 5, rotate: 20, opacity: 0.3 },
  { x: 93, y: 63, size: 7, rotate: 6, opacity: 0.32 },
  { x: 5, y: 86, size: 12, rotate: -18, opacity: 0.3 },
  { x: 78, y: 118, size: 6, rotate: 14, opacity: 0.28 },
  { x: 22, y: 140, size: 7, rotate: -4, opacity: 0.32 },
  { x: 90, y: 168, size: 14, rotate: 16, opacity: 0.34 },
  { x: 40, y: 186, size: 9, rotate: -10, opacity: 0.4 },
  { x: 62, y: 156, size: 4, rotate: 30, opacity: 0.28 },
];

/** Deux traits légèrement courbes et inégaux, comme une croix au feutre. */
function crossPath(size: number): string {
  const h = size / 2;
  return [
    `M ${-h} ${-h * 0.9} Q ${-h * 0.1} ${-h * 0.15} ${h} ${h * 0.95}`,
    `M ${h * 0.92} ${-h} Q ${h * 0.05} ${h * 0.1} ${-h * 0.95} ${h * 0.9}`,
  ].join(' ');
}

/** Fond commun : dégradé radial rouge sombre vers noir, croix rouges en filigrane. */
function GameBackgroundBase(): ReactElement {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="bg" cx="50%" cy="32%" rx="80%" ry="62%" fx="50%" fy="32%">
            <Stop offset="0" stopColor={colors.bgCenter} />
            <Stop offset="0.42" stopColor={colors.bgMid} />
            <Stop offset="0.78" stopColor={colors.bgEdge} />
            <Stop offset="1" stopColor={colors.bgDeep} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="200" fill="url(#bg)" />
        {MARKS.map((mark, index) => (
          <G key={index} transform={`translate(${mark.x} ${mark.y}) rotate(${mark.rotate})`} opacity={mark.opacity}>
            <Path
              d={crossPath(mark.size)}
              stroke={colors.bgMark}
              strokeWidth={Math.max(1.4, mark.size * 0.2)}
              strokeLinecap="round"
              fill="none"
            />
          </G>
        ))}
      </Svg>
    </View>
  );
}

export const GameBackground = memo(GameBackgroundBase);
