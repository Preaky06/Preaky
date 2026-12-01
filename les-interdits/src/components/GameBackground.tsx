import { memo, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../constants/theme';

type MarkKind = 'bubble' | 'dots';

/** Bulles de dialogue et points de suspension en filigrane (viewBox 100 x 200). */
const MARKS: { kind: MarkKind; x: number; y: number; size: number; rotate: number; flip: boolean; opacity: number }[] = [
  { kind: 'bubble', x: 13, y: 10, size: 11, rotate: -8, flip: false, opacity: 0.36 },
  { kind: 'dots', x: 62, y: 6, size: 6, rotate: 0, flip: false, opacity: 0.32 },
  { kind: 'bubble', x: 86, y: 22, size: 14, rotate: 10, flip: true, opacity: 0.28 },
  { kind: 'dots', x: 92, y: 66, size: 5, rotate: 0, flip: false, opacity: 0.26 },
  { kind: 'bubble', x: 6, y: 88, size: 12, rotate: 6, flip: false, opacity: 0.26 },
  { kind: 'bubble', x: 80, y: 120, size: 8, rotate: -12, flip: true, opacity: 0.24 },
  { kind: 'dots', x: 24, y: 142, size: 6, rotate: 0, flip: false, opacity: 0.26 },
  { kind: 'bubble', x: 88, y: 170, size: 15, rotate: -6, flip: true, opacity: 0.3 },
  { kind: 'bubble', x: 30, y: 188, size: 10, rotate: 8, flip: false, opacity: 0.32 },
];

/** Bulle arrondie avec sa queue, centrée sur l'origine. */
function bubblePath(size: number, flip: boolean): string {
  const w = size * 1.4;
  const h = size;
  const r = size * 0.38;
  const x0 = -w / 2;
  const y0 = -h / 2;
  const tailX = flip ? w / 2 - r - size * 0.15 : x0 + r + size * 0.15;
  const tailDir = flip ? 1 : -1;
  return [
    `M ${x0 + r} ${y0}`,
    `L ${x0 + w - r} ${y0}`,
    `Q ${x0 + w} ${y0} ${x0 + w} ${y0 + r}`,
    `L ${x0 + w} ${y0 + h - r}`,
    `Q ${x0 + w} ${y0 + h} ${x0 + w - r} ${y0 + h}`,
    flip ? `L ${tailX + size * 0.1} ${y0 + h}` : `L ${tailX + size * 0.3} ${y0 + h}`,
    `L ${tailX + tailDir * size * 0.25} ${y0 + h + size * 0.35}`,
    flip ? `L ${tailX - size * 0.3} ${y0 + h}` : `L ${tailX - size * 0.1} ${y0 + h}`,
    `L ${x0 + r} ${y0 + h}`,
    `Q ${x0} ${y0 + h} ${x0} ${y0 + h - r}`,
    `L ${x0} ${y0 + r}`,
    `Q ${x0} ${y0} ${x0 + r} ${y0}`,
    'Z',
  ].join(' ');
}

/** Fond commun : dégradé radial indigo nuit, bulles de dialogue en filigrane. */
function GameBackgroundBase(): ReactElement {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="bg" cx="50%" cy="30%" rx="80%" ry="62%" fx="50%" fy="30%">
            <Stop offset="0" stopColor={colors.bgCenter} />
            <Stop offset="0.42" stopColor={colors.bgMid} />
            <Stop offset="0.78" stopColor={colors.bgEdge} />
            <Stop offset="1" stopColor={colors.bgDeep} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="200" fill="url(#bg)" />
        {MARKS.map((mark, index) => (
          <G key={index} transform={`translate(${mark.x} ${mark.y}) rotate(${mark.rotate})`} opacity={mark.opacity}>
            {mark.kind === 'bubble' ? (
              <Path
                d={bubblePath(mark.size, mark.flip)}
                stroke={colors.bgMark}
                strokeWidth={1.3}
                strokeLinejoin="round"
                fill="none"
              />
            ) : (
              <G>
                <Circle cx={-mark.size} cy={0} r={mark.size * 0.28} fill={colors.bgMark} />
                <Circle cx={0} cy={0} r={mark.size * 0.28} fill={colors.bgMark} />
                <Circle cx={mark.size} cy={0} r={mark.size * 0.28} fill={colors.bgMark} />
              </G>
            )}
          </G>
        ))}
      </Svg>
    </View>
  );
}

export const GameBackground = memo(GameBackgroundBase);
