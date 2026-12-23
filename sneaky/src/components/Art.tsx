// Images rendues depuis les modèles 3D du film (docs/film/src/sprites.js).
import type { ReactNode } from 'react';
import { AVATARS, AVATAR_COLORS } from '../../shared/constants.ts';
import type { PublicPlayer } from '../../shared/types.ts';
import chip from '../art/chip.webp';
import hero from '../art/hero.webp';
import mole from '../art/mole.webp';
import owl from '../art/owl.webp';

const pawnFiles = import.meta.glob<string>('../art/pawn-*.webp', { eager: true, import: 'default' });
const PAWNS = AVATAR_COLORS.map((_, i) => pawnFiles[`../art/pawn-${i}.webp`]);

export function HeroArt() {
  return <img className="hero-art" src={hero} width={1242} height={900} alt="Sneaky" draggable={false} />;
}

/** La taupe : posée au-dessus d'une carte, ses griffes en dépassent le bord. */
export function MoleArt({ width = 200, className = '' }: { width?: number; className?: string }) {
  return <img className={`art-mole ${className}`} src={mole} style={{ width }} width={900} height={780} alt="La taupe" draggable={false} />;
}

export function OwlArt({ width = 160, className = '' }: { width?: number; className?: string }) {
  return <img className={`art-owl ${className}`} src={owl} style={{ width }} width={720} height={780} alt="La Chouette" draggable={false} />;
}

/** Jeton de vote. */
export function ChipArt({ width = 48, className = '' }: { width?: number; className?: string }) {
  return <img className={`art-chip ${className}`} src={chip} style={{ width }} width={256} height={220} alt="" draggable={false} />;
}

interface PawnProps {
  player?: Pick<PublicPlayer, 'avatar' | 'color' | 'name' | 'connected'> | null;
  avatar?: number;
  /** Largeur en pixels ; la hauteur suit (rapport 7/9). */
  width?: number;
  badge?: ReactNode;
  empty?: boolean;
}

/** Un joueur debout sur la nappe : le pion de sa couleur, coiffé de son animal. */
export function Pawn({ player, avatar, width = 72, badge, empty }: PawnProps) {
  const a = player?.avatar ?? avatar ?? 0;
  const off = player && !player.connected;
  return (
    <span className={`pawn ${off ? 'pawn-off' : ''} ${empty ? 'pawn-empty' : ''}`} style={{ width, fontSize: width * 0.48 }} title={player?.name}>
      <img src={PAWNS[(player?.color ?? a) % PAWNS.length]} width={336} height={432} alt="" draggable={false} />
      {!empty && <span className="pawn-face">{AVATARS[a % AVATARS.length]}</span>}
      {badge && <span className="pawn-badge">{badge}</span>}
    </span>
  );
}

/** Colonnes d'une grille de pions : trois au plus, pour que les prénoms tiennent. La dernière rangée est centrée. */
export function gridCols(n: number, dense = false): number {
  if (n <= 3) return Math.max(2, n);
  if (n === 4) return dense ? 4 : 2;
  return 3;
}
