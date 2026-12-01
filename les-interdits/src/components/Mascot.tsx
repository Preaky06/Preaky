import type { ReactElement } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { colors } from '../constants/theme';

export type MascotMood = 'suspicious' | 'happy' | 'shocked' | 'sad';
export type MascotAccessory = 'none' | 'party' | 'glasses' | 'crown' | 'sweat';

interface MascotShapesProps {
  mood?: MascotMood;
  accessory?: MascotAccessory;
}

const INK = colors.ink;
const BODY = colors.cream;
const BODY_SHADE = '#D8D1FF';
const HAT = '#2A2466';
const LINE = 5;

/** Corps en bulle de dialogue (queue en bas à gauche). */
const BODY_PATH =
  'M 100 28 C 152 28 180 62 180 104 C 180 146 152 176 106 178 L 84 178 L 56 206 L 62 172 C 34 162 20 136 20 104 C 20 62 48 28 100 28 Z';
const SHADE_PATH = 'M 150 46 C 172 64 178 92 172 122 C 166 150 146 168 118 174 C 150 150 162 104 150 46 Z';

/** Chapeau mou d'espion, ruban jaune surligneur. */
function Fedora({ lift }: { lift: number }): ReactElement {
  return (
    <G transform={`translate(0 ${-lift}) rotate(-8 100 36)`}>
      <Path
        d="M 66 34 C 64 14 74 2 100 2 C 126 2 136 14 134 34 Z"
        fill={HAT}
        stroke={INK}
        strokeWidth={LINE}
        strokeLinejoin="round"
      />
      <Path d="M 88 6 Q 100 14 112 6" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Rect x={67} y={22} width={66} height={10} fill={colors.primary} stroke={INK} strokeWidth={3} />
      <Ellipse cx={100} cy={36} rx={64} ry={10} fill={HAT} stroke={INK} strokeWidth={LINE} />
    </G>
  );
}

function Eyes({ mood }: { mood: MascotMood }): ReactElement {
  if (mood === 'happy') {
    return (
      <G>
        <Path d="M 66 92 Q 78 76 90 92" stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none" />
        <Path d="M 110 92 Q 122 76 134 92" stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none" />
      </G>
    );
  }
  const shocked = mood === 'shocked';
  const pupil = shocked ? 4 : 6;
  const dx = mood === 'suspicious' ? -7 : 0;
  const dy = mood === 'sad' ? 5 : 2;
  return (
    <G>
      <Circle cx={78} cy={88} r={shocked ? 15 : 13} fill={colors.white} />
      <Circle cx={122} cy={88} r={shocked ? 15 : 13} fill={colors.white} />
      <Circle cx={78 + dx} cy={88 + dy} r={pupil} fill={INK} />
      <Circle cx={122 + dx} cy={88 + dy} r={pupil} fill={INK} />
      <Circle cx={80 + dx} cy={85 + dy} r={1.8} fill={colors.white} />
      <Circle cx={124 + dx} cy={85 + dy} r={1.8} fill={colors.white} />
    </G>
  );
}

/** Lunettes de déguisement : montures épaisses, gros nez rose, sourcils et moustache postiches. */
function Disguise({ mood, tinted }: { mood: MascotMood; tinted: boolean }): ReactElement {
  const browLeft =
    mood === 'suspicious'
      ? 'M 60 62 Q 78 52 94 62'
      : mood === 'sad'
        ? 'M 60 64 Q 78 68 94 60'
        : mood === 'shocked'
          ? 'M 60 58 Q 78 46 94 58'
          : 'M 60 64 Q 78 56 94 64';
  const browRight =
    mood === 'suspicious'
      ? 'M 106 68 Q 122 66 140 70'
      : mood === 'sad'
        ? 'M 106 60 Q 122 68 140 64'
        : mood === 'shocked'
          ? 'M 106 58 Q 122 46 140 58'
          : 'M 106 64 Q 122 56 140 64';
  const mustache =
    mood === 'happy'
      ? 'M 62 120 Q 80 108 100 118 Q 120 108 138 120 Q 124 132 100 126 Q 76 132 62 120 Z'
      : mood === 'sad'
        ? 'M 64 128 Q 82 114 100 122 Q 118 114 136 128 Q 120 132 100 128 Q 80 132 64 128 Z'
        : 'M 62 124 Q 80 112 100 121 Q 120 112 138 124 Q 122 134 100 128 Q 78 134 62 124 Z';
  return (
    <G>
      {tinted ? (
        <G opacity={0.55}>
          <Circle cx={78} cy={88} r={18} fill={colors.danger} />
          <Circle cx={122} cy={88} r={18} fill={colors.sky} />
        </G>
      ) : null}
      <Circle cx={78} cy={88} r={19} fill="none" stroke={INK} strokeWidth={6} />
      <Circle cx={122} cy={88} r={19} fill="none" stroke={INK} strokeWidth={6} />
      <Path d="M 96 86 Q 100 80 104 86" stroke={INK} strokeWidth={5} fill="none" />
      <Line x1={59} y1={84} x2={36} y2={78} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Line x1={141} y1={84} x2={164} y2={78} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Path d={browLeft} stroke={INK} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d={browRight} stroke={INK} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Ellipse cx={100} cy={106} rx={13} ry={11} fill={colors.blush} stroke={INK} strokeWidth={4} />
      <Ellipse cx={96} cy={102} rx={4} ry={3} fill={colors.white} opacity={0.7} />
      <Path d={mustache} fill={INK} />
    </G>
  );
}

/** Notes de musique : la mascotte siffle, l'air de rien. */
function Whistle(): ReactElement {
  return (
    <G>
      <Circle cx={112} cy={138} r={4.5} fill={colors.cream} stroke={INK} strokeWidth={3} />
      <G transform="translate(160 118) rotate(12)">
        <Ellipse cx={0} cy={14} rx={6} ry={4.5} fill={colors.primary} stroke={INK} strokeWidth={2.5} />
        <Path d="M 5 14 L 5 -6 Q 12 -2 14 6" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
      </G>
      <G transform="translate(178 92) rotate(-8) scale(0.8)">
        <Ellipse cx={0} cy={14} rx={6} ry={4.5} fill={colors.primary} stroke={INK} strokeWidth={2.5} />
        <Path d="M 5 14 L 5 -6 Q 12 -2 14 6" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
      </G>
    </G>
  );
}

function CrossedArms(): ReactElement {
  return (
    <G>
      <G transform="rotate(7 98 160)">
        <Rect x={36} y={148} width={124} height={24} rx={12} fill={BODY_SHADE} stroke={INK} strokeWidth={LINE} />
      </G>
      <Circle cx={160} cy={150} r={11} fill={BODY} stroke={INK} strokeWidth={LINE} />
      <G transform="rotate(-7 102 162)">
        <Rect x={40} y={150} width={124} height={24} rx={12} fill={BODY} stroke={INK} strokeWidth={LINE} />
      </G>
      <Circle cx={40} cy={152} r={11} fill={BODY} stroke={INK} strokeWidth={LINE} />
    </G>
  );
}

function Headwear({ accessory, mood }: { accessory: MascotAccessory; mood: MascotMood }): ReactElement {
  if (accessory === 'crown') {
    return (
      <G>
        <Path
          d="M 68 38 L 62 8 L 84 24 L 100 2 L 116 24 L 138 8 L 132 38 Z"
          fill={colors.gold}
          stroke={INK}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <Circle cx={100} cy={28} r={5} fill={colors.danger} stroke={INK} strokeWidth={2.5} />
      </G>
    );
  }
  if (accessory === 'party') {
    return (
      <G transform="rotate(14 120 20)">
        <Path d="M 96 40 L 120 -14 L 144 40 Z" fill={colors.purple} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <Path d="M 108 14 L 132 14 M 102 28 L 138 28" stroke={colors.primary} strokeWidth={5} />
        <Path d="M 96 40 L 120 -14 L 144 40 Z" fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <Circle cx={120} cy={-16} r={8} fill={colors.primary} stroke={INK} strokeWidth={3.5} />
      </G>
    );
  }
  return <Fedora lift={mood === 'shocked' ? 12 : 0} />;
}

/** Dessin de la mascotte dans un repère 200 x 230 (origine y = -20), réutilisable dans d'autres SVG. */
export function MascotShapes({ mood = 'suspicious', accessory = 'none' }: MascotShapesProps): ReactElement {
  return (
    <G>
      <Path d={BODY_PATH} fill={BODY} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <Path d={SHADE_PATH} fill={BODY_SHADE} />
      <Ellipse cx={58} cy={70} rx={12} ry={7} fill={colors.white} opacity={0.9} transform="rotate(-28 58 70)" />
      {mood === 'happy' ? (
        <G>
          <Ellipse cx={50} cy={112} rx={9} ry={5} fill={colors.blush} opacity={0.8} />
          <Ellipse cx={150} cy={112} rx={9} ry={5} fill={colors.blush} opacity={0.8} />
        </G>
      ) : null}
      <Eyes mood={mood} />
      <Disguise mood={mood} tinted={accessory === 'glasses'} />
      {mood === 'suspicious' ? <Whistle /> : null}
      {mood === 'sad' ? (
        <Path d="M 146 100 Q 138 112 146 118 Q 154 112 146 100 Z" fill={colors.sky} stroke={INK} strokeWidth={2.5} />
      ) : null}
      <CrossedArms />
      <Headwear accessory={accessory} mood={mood} />
      {accessory === 'sweat' ? (
        <G>
          <Path d="M 170 52 Q 160 68 170 75 Q 180 68 170 52 Z" fill={colors.sky} stroke={INK} strokeWidth={3.5} />
          <Path d="M 28 66 Q 20 78 28 83 Q 36 78 28 66 Z" fill={colors.sky} stroke={INK} strokeWidth={3} />
        </G>
      ) : null}
    </G>
  );
}

interface MascotProps extends MascotShapesProps {
  size?: number;
  testID?: string;
}

/** « Mine », la mascotte de Mine de rien : une bulle de dialogue déguisée qui siffle l'air de rien. */
export function Mascot({ size = 160, testID, ...shapes }: MascotProps): ReactElement {
  return (
    <Svg width={size} height={(size * 230) / 200} viewBox="0 -20 200 230" testID={testID}>
      <MascotShapes {...shapes} />
    </Svg>
  );
}
