import type { ReactElement } from 'react';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { colors } from '../constants/theme';
import type { TopicOrigin } from '../types/game';
import { MascotShapes, type MascotAccessory, type MascotMood } from './Mascot';

const INK = colors.ink;

interface ArtSpec {
  background: string;
  mood: MascotMood;
  accessory: MascotAccessory;
}

/** Fonds contrastés pour que la mascotte (bulle claire) ressorte. */
const ART: Record<TopicOrigin, ArtSpec> = {
  essentiels: { background: colors.sky, mood: 'happy', accessory: 'none' },
  pack_nature: { background: colors.green, mood: 'happy', accessory: 'none' },
  pack_entre_potes: { background: colors.purple, mood: 'happy', accessory: 'party' },
  pack_culture_pop: { background: colors.navy, mood: 'shocked', accessory: 'glasses' },
  pack_monde: { background: '#2E6FD8', mood: 'suspicious', accessory: 'glasses' },
  pack_piege_absolu: { background: '#2A2A3A', mood: 'shocked', accessory: 'sweat' },
  custom: { background: '#E6A91C', mood: 'happy', accessory: 'crown' },
};

function CoffeeMug(): ReactElement {
  return (
    <G transform="translate(116 62)">
      <Path d="M 8 -6 Q 2 -14 8 -22 M 18 -6 Q 12 -14 18 -22" stroke={colors.steelShade} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M 28 8 Q 40 8 40 20 Q 40 30 28 30" stroke={INK} strokeWidth={4} fill="none" />
      <Rect x={0} y={0} width={30} height={36} rx={5} fill={colors.white} stroke={INK} strokeWidth={3.5} />
      <Rect x={0} y={12} width={30} height={7} fill={colors.danger} />
      <Rect x={0} y={0} width={30} height={36} rx={5} fill="none" stroke={INK} strokeWidth={3.5} />
    </G>
  );
}

function Confetti(): ReactElement {
  const bits = [
    { x: 14, y: 16, c: colors.gold, r: 20 },
    { x: 30, y: 44, c: colors.green, r: -30 },
    { x: 128, y: 14, c: colors.danger, r: 40 },
    { x: 146, y: 46, c: colors.gold, r: -10 },
    { x: 18, y: 78, c: colors.sky, r: 60 },
    { x: 140, y: 86, c: colors.green, r: 15 },
  ];
  return (
    <G>
      {bits.map((bit) => (
        <Rect
          key={`${bit.x}-${bit.y}`}
          x={bit.x}
          y={bit.y}
          width={9}
          height={5}
          fill={bit.c}
          stroke={INK}
          strokeWidth={1.5}
          transform={`rotate(${bit.r} ${bit.x} ${bit.y})`}
        />
      ))}
    </G>
  );
}

function Popcorn(): ReactElement {
  return (
    <G transform="translate(116 56)">
      <Circle cx={8} cy={2} r={8} fill="#FFF3C4" stroke={INK} strokeWidth={2.5} />
      <Circle cx={20} cy={-4} r={8} fill="#FFF3C4" stroke={INK} strokeWidth={2.5} />
      <Circle cx={32} cy={2} r={8} fill="#FFF3C4" stroke={INK} strokeWidth={2.5} />
      <Path d="M 0 6 L 40 6 L 34 54 L 6 54 Z" fill={colors.white} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      <Path d="M 10 6 L 13 54 M 20 6 L 20 54 M 30 6 L 27 54" stroke={colors.danger} strokeWidth={5} />
      <Path d="M 0 6 L 40 6 L 34 54 L 6 54 Z" fill="none" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
    </G>
  );
}

function Spotlights(): ReactElement {
  return (
    <G opacity={0.3}>
      <Path d="M 6 0 L 34 0 L 70 120 L 12 120 Z" fill={colors.gold} />
      <Path d="M 126 0 L 154 0 L 150 120 L 96 120 Z" fill={colors.white} />
    </G>
  );
}

function Bomb(): ReactElement {
  return (
    <G transform="translate(132 80)">
      <Path d="M 6 -18 Q 12 -30 22 -28" stroke={colors.white} strokeWidth={3} fill="none" />
      <Path d="M 22 -34 L 25 -28 L 31 -30 L 27 -25 L 32 -21 L 25 -22 L 23 -16 L 21 -22 L 15 -21 L 19 -26 Z" fill={colors.gold} stroke={INK} strokeWidth={1.5} />
      <Rect x={0} y={-22} width={12} height={9} rx={2} fill="#4A4A4A" stroke={INK} strokeWidth={2.5} />
      <Circle cx={6} cy={0} r={18} fill="#3A3A3A" stroke={colors.white} strokeWidth={2.5} />
      <Circle cx={0} cy={-6} r={4} fill={colors.white} opacity={0.5} />
    </G>
  );
}

function HazardStripes(): ReactElement {
  return (
    <G opacity={0.9}>
      <Rect x={0} y={104} width={160} height={16} fill={colors.gold} />
      {[-10, 14, 38, 62, 86, 110, 134, 158].map((x) => (
        <Path key={x} d={`M ${x} 120 L ${x + 10} 120 L ${x + 22} 104 L ${x + 12} 104 Z`} fill={INK} />
      ))}
    </G>
  );
}

/** Feuilles et fleur : collection Nature. */
function Leaves(): ReactElement {
  const leaf = (x: number, y: number, r: number) => (
    <Path
      key={`${x}-${y}`}
      d="M 0 0 Q 10 -14 24 -4 Q 12 8 0 0 Z"
      fill={colors.greenShade}
      stroke={INK}
      strokeWidth={2}
      transform={`translate(${x} ${y}) rotate(${r})`}
    />
  );
  return (
    <G>
      {[leaf(8, 24, -20), leaf(128, 18, 30), leaf(134, 96, -10), leaf(10, 98, 15)]}
      <G transform="translate(140 60)">
        {[0, 72, 144, 216, 288].map((angle) => (
          <Circle key={angle} cx={0} cy={-7} r={5} fill={colors.blush} stroke={INK} strokeWidth={1.5} transform={`rotate(${angle})`} />
        ))}
        <Circle cx={0} cy={0} r={4.5} fill={colors.primary} stroke={INK} strokeWidth={1.5} />
      </G>
    </G>
  );
}

/** Globe avec méridiens et avion de papier : collection Tour du monde. */
function Globe(): ReactElement {
  return (
    <G>
      <G transform="translate(134 82)">
        <Circle cx={0} cy={0} r={20} fill={colors.sky} stroke={INK} strokeWidth={3} />
        <Path d="M -12 -8 Q -4 -14 2 -8 Q 6 -2 -2 2 Q -10 4 -12 -8 Z" fill={colors.green} stroke={INK} strokeWidth={1.5} />
        <Path d="M 6 6 Q 14 4 14 12 Q 8 16 4 12 Z" fill={colors.green} stroke={INK} strokeWidth={1.5} />
        <Path d="M -20 0 L 20 0 M 0 -20 Q 12 0 0 20 M 0 -20 Q -12 0 0 20" stroke={INK} strokeWidth={1.2} fill="none" opacity={0.6} />
      </G>
      <G transform="translate(14 20) rotate(-12)">
        <Path d="M 0 8 L 30 0 L 14 14 Z" fill={colors.white} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        <Path d="M 14 14 L 16 6 L 30 0" fill="none" stroke={INK} strokeWidth={1.5} />
      </G>
    </G>
  );
}

function Sparkles(): ReactElement {
  const star = (x: number, y: number, s: number) => (
    <Path
      key={`${x}-${y}`}
      d={`M ${x} ${y - s} Q ${x} ${y} ${x + s} ${y} Q ${x} ${y} ${x} ${y + s} Q ${x} ${y} ${x - s} ${y} Q ${x} ${y} ${x} ${y - s} Z`}
      fill={colors.white}
      stroke={INK}
      strokeWidth={1.5}
    />
  );
  return <G>{[star(20, 22, 9), star(140, 28, 11), star(134, 92, 7), star(26, 92, 6)]}</G>;
}

function Decor({ origin }: { origin: TopicOrigin }): ReactElement {
  switch (origin) {
    case 'essentiels':
      return <CoffeeMug />;
    case 'pack_nature':
      return <Leaves />;
    case 'pack_monde':
      return <Globe />;
    case 'pack_entre_potes':
      return <Confetti />;
    case 'pack_culture_pop':
      return (
        <G>
          <Spotlights />
          <Popcorn />
        </G>
      );
    case 'pack_piege_absolu':
      return (
        <G>
          <HazardStripes />
          <Bomb />
        </G>
      );
    case 'custom':
      return <Sparkles />;
  }
}

/** Illustration d'un pack (photo du polaroïd) : la mascotte mise en scène selon le thème. */
export function PackArt({ origin, width, locked = false }: { origin: TopicOrigin; width: number; locked?: boolean }): ReactElement {
  const spec = ART[origin];
  return (
    <Svg width={width} height={(width * 120) / 160} viewBox="0 0 160 120">
      <Rect x={0} y={0} width={160} height={120} fill={spec.background} />
      <Decor origin={origin} />
      <G transform="translate(32 15) scale(0.48)">
        <MascotShapes mood={spec.mood} accessory={spec.accessory} />
      </G>
      {locked ? (
        <G>
          <Rect x={0} y={0} width={160} height={120} fill={INK} opacity={0.5} />
          <G transform="translate(80 62)">
            <Path d="M -12 -8 L -12 -18 Q -12 -32 0 -32 Q 12 -32 12 -18 L 12 -8" stroke={INK} strokeWidth={9} fill="none" />
            <Path d="M -12 -8 L -12 -18 Q -12 -32 0 -32 Q 12 -32 12 -18 L 12 -8" stroke={colors.cream} strokeWidth={4} fill="none" />
            <Rect x={-20} y={-10} width={40} height={32} rx={6} fill={colors.gold} stroke={INK} strokeWidth={3.5} />
            <Circle cx={0} cy={4} r={4} fill={INK} />
            <Line x1={0} y1={4} x2={0} y2={13} stroke={INK} strokeWidth={3} />
          </G>
        </G>
      ) : null}
    </Svg>
  );
}
