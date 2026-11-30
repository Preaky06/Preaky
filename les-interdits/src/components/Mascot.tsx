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
const FACE = colors.red;
const ARM = colors.cream;
const LINE = 5;

/** Yeux dans la moitié haute du disque rouge ; les paupières sont de la couleur du panneau. */
function Eyes({ mood }: { mood: MascotMood }): ReactElement {
  if (mood === 'happy') {
    return (
      <G>
        <Path d="M 60 68 Q 74 46 88 68" stroke={INK} strokeWidth={6} strokeLinecap="round" fill="none" />
        <Path d="M 112 68 Q 126 46 140 68" stroke={INK} strokeWidth={6} strokeLinecap="round" fill="none" />
        <Ellipse cx={52} cy={78} rx={9} ry={5} fill="#FF8A90" opacity={0.75} />
        <Ellipse cx={148} cy={78} rx={9} ry={5} fill="#FF8A90" opacity={0.75} />
      </G>
    );
  }
  const shocked = mood === 'shocked';
  const ry = shocked ? 21 : 18;
  const pupil = shocked ? 4.5 : 6.5;
  const dx = mood === 'suspicious' ? -7 : 0;
  const dy = mood === 'sad' ? 6 : shocked ? 0 : 4;
  return (
    <G>
      <Ellipse cx={74} cy={62} rx={15} ry={ry} fill={colors.white} stroke={INK} strokeWidth={LINE} />
      <Ellipse cx={126} cy={62} rx={15} ry={ry} fill={colors.white} stroke={INK} strokeWidth={LINE} />
      <Circle cx={74 + dx} cy={62 + dy} r={pupil} fill={INK} />
      <Circle cx={126 + dx} cy={62 + dy} r={pupil} fill={INK} />
      <Circle cx={76 + dx} cy={59 + dy} r={2} fill={colors.white} />
      <Circle cx={128 + dx} cy={59 + dy} r={2} fill={colors.white} />
      {mood === 'suspicious' ? (
        <G>
          {/* Paupières lourdes, la droite plus fermée : regard soupçonneux. */}
          <Path d="M 54 38 L 96 38 L 96 57 L 54 61 Z" fill={FACE} />
          <Path d="M 104 38 L 146 38 L 146 63 L 104 59 Z" fill={FACE} />
          <Line x1={57} y1={60} x2={93} y2={56} stroke={INK} strokeWidth={LINE} strokeLinecap="round" />
          <Line x1={107} y1={58} x2={143} y2={62} stroke={INK} strokeWidth={LINE} strokeLinecap="round" />
          <Path d="M 58 34 Q 74 24 90 32" stroke={INK} strokeWidth={6} strokeLinecap="round" fill="none" />
          <Line x1={108} y1={42} x2={142} y2={48} stroke={INK} strokeWidth={6} strokeLinecap="round" />
        </G>
      ) : null}
      {shocked ? (
        <G>
          <Path d="M 58 32 Q 74 20 90 30" stroke={INK} strokeWidth={6} strokeLinecap="round" fill="none" />
          <Path d="M 110 30 Q 126 20 142 32" stroke={INK} strokeWidth={6} strokeLinecap="round" fill="none" />
        </G>
      ) : null}
      {mood === 'sad' ? (
        <G>
          <Path d="M 54 38 L 96 38 L 96 47 L 54 58 Z" fill={FACE} />
          <Path d="M 104 38 L 146 38 L 146 58 L 104 47 Z" fill={FACE} />
          <Line x1={57} y1={57} x2={93} y2={47} stroke={INK} strokeWidth={LINE} strokeLinecap="round" />
          <Line x1={107} y1={47} x2={143} y2={57} stroke={INK} strokeWidth={LINE} strokeLinecap="round" />
          <Path d="M 150 70 Q 143 80 150 85 Q 157 80 150 70 Z" fill={colors.sky} stroke={INK} strokeWidth={2.5} />
        </G>
      ) : null}
    </G>
  );
}

function CrossedArms(): ReactElement {
  return (
    <G>
      <G transform="rotate(7 100 137)">
        <Rect x={40} y={126} width={120} height={22} rx={11} fill={colors.creamShade} stroke={INK} strokeWidth={LINE} />
      </G>
      <Circle cx={158} cy={128} r={10} fill={ARM} stroke={INK} strokeWidth={LINE} />
      <G transform="rotate(-7 102 141)">
        <Rect x={42} y={130} width={120} height={22} rx={11} fill={ARM} stroke={INK} strokeWidth={LINE} />
      </G>
      <Circle cx={42} cy={132} r={10} fill={ARM} stroke={INK} strokeWidth={LINE} />
    </G>
  );
}

function Accessory({ kind }: { kind: MascotAccessory }): ReactElement | null {
  switch (kind) {
    case 'crown':
      return (
        <G>
          <Path
            d="M 70 22 L 64 -8 L 85 8 L 100 -14 L 115 8 L 136 -8 L 130 22 Z"
            fill={colors.gold}
            stroke={INK}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <Circle cx={100} cy={12} r={5} fill={colors.red} stroke={INK} strokeWidth={2.5} />
        </G>
      );
    case 'party':
      return (
        <G transform="rotate(20 136 14)">
          <Path d="M 114 28 L 136 -22 L 158 28 Z" fill={colors.purple} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M 125 4 L 147 4 M 119 16 L 153 16" stroke={colors.gold} strokeWidth={5} />
          <Path d="M 114 28 L 136 -22 L 158 28 Z" fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <Circle cx={136} cy={-24} r={8} fill={colors.gold} stroke={INK} strokeWidth={3.5} />
        </G>
      );
    case 'glasses':
      return (
        <G>
          <Rect x={52} y={46} width={44} height={32} rx={9} fill={colors.sky} fillOpacity={0.65} stroke={INK} strokeWidth={4.5} />
          <Rect x={104} y={46} width={44} height={32} rx={9} fill={colors.gold} fillOpacity={0.65} stroke={INK} strokeWidth={4.5} />
          <Line x1={96} y1={60} x2={104} y2={60} stroke={INK} strokeWidth={4.5} />
          <Line x1={28} y1={56} x2={52} y2={58} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
          <Line x1={148} y1={58} x2={172} y2={56} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
        </G>
      );
    case 'sweat':
      return (
        <G>
          <Path d="M 186 30 Q 175 47 186 55 Q 197 47 186 30 Z" fill={colors.sky} stroke={INK} strokeWidth={3.5} />
          <Path d="M 14 46 Q 6 58 14 63 Q 22 58 14 46 Z" fill={colors.sky} stroke={INK} strokeWidth={3} />
        </G>
      );
    case 'none':
      return null;
  }
}

/**
 * Dessin de la mascotte dans un repère 200 x 262 (origine y = -14), réutilisable dans d'autres SVG :
 * un panneau « sens interdit » planté sur son poteau. La barre blanche lui sert de bâillon.
 */
export function MascotShapes({ mood = 'suspicious', accessory = 'none' }: MascotShapesProps): ReactElement {
  return (
    <G>
      {/* Ombre au sol et poteau */}
      <Ellipse cx={100} cy={242} rx={36} ry={7} fill={INK} opacity={0.45} />
      <Rect x={90} y={160} width={20} height={82} rx={3} fill={colors.steel} stroke={INK} strokeWidth={LINE} />
      <Rect x={94} y={166} width={4} height={70} rx={2} fill={colors.white} opacity={0.45} />
      {/* Panneau : liseré blanc, disque rouge, reflets */}
      <Circle cx={100} cy={92} r={82} fill={colors.paper} stroke={INK} strokeWidth={6} />
      <Circle cx={100} cy={92} r={71} fill={FACE} stroke={INK} strokeWidth={2.5} />
      <Path d="M 152 44 A 71 71 0 0 1 120 160 A 80 80 0 0 0 152 44 Z" fill={colors.redShade} opacity={0.55} />
      <Ellipse cx={62} cy={42} rx={16} ry={8} fill={colors.white} opacity={0.32} transform="rotate(-35 62 42)" />
      <Circle cx={100} cy={16} r={4} fill={colors.steel} stroke={INK} strokeWidth={2} />
      <Circle cx={100} cy={168} r={4} fill={colors.steel} stroke={INK} strokeWidth={2} />
      <Eyes mood={mood} />
      {/* Barre du sens interdit = bâillon */}
      <Rect x={33} y={84} width={134} height={30} rx={6} fill={colors.white} stroke={INK} strokeWidth={LINE} />
      <Rect x={40} y={89} width={120} height={4} rx={2} fill="#E9E4DD" />
      <CrossedArms />
      <Accessory kind={accessory} />
    </G>
  );
}

interface MascotProps extends MascotShapesProps {
  size?: number;
  testID?: string;
}

/** « Stop », la mascotte des Interdits : un panneau sens interdit bâillonné, bras croisés. */
export function Mascot({ size = 160, testID, ...shapes }: MascotProps): ReactElement {
  return (
    <Svg width={size} height={(size * 262) / 200} viewBox="0 -14 200 262" testID={testID}>
      <MascotShapes {...shapes} />
    </Svg>
  );
}
