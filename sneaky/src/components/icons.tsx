import {
  BookOpen,
  Bird,
  Brain,
  ChartNoAxesColumn,
  Clapperboard,
  Dices,
  FilePen,
  FlaskConical,
  Gamepad2,
  Ghost,
  Globe,
  House,
  Landmark,
  Music,
  Palette,
  PawPrint,
  RadioTower,
  ScanEye,
  Search,
  ShieldCheck,
  Siren,
  Target,
  Timer,
  Trophy,
  Users,
  Utensils,
  VenetianMask,
  Zap,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import type { CategoryId, Intel, SabotageKind } from '../../shared/types.ts';

const CATEGORY: Record<CategoryId, LucideIcon> = {
  histoire: Landmark,
  geo: Globe,
  sciences: FlaskConical,
  nature: PawPrint,
  arts: Palette,
  cinema: Clapperboard,
  musique: Music,
  sport: Trophy,
  gastro: Utensils,
  tech: Gamepad2,
  langue: BookOpen,
  insolite: Dices,
  perso: House,
};

const SABOTAGE: Record<SabotageKind, LucideIcon> = { jam: RadioTower, rush: Timer, falsify: FilePen };

const INTEL: Record<Intel['kind'], LucideIcon> = {
  innocent: ShieldCheck,
  intercept: RadioTower,
  circle: Users,
  accuracy: ChartNoAxesColumn,
  tempo: Timer,
};

const AWARD: Record<string, LucideIcon> = {
  brain: Brain,
  sleuth: Search,
  bluff: VenetianMask,
  ghost: Ghost,
  paranoid: ScanEye,
  scapegoat: Target,
  whistle: Siren,
  owl: Bird,
  flash: Zap,
};

/** Une seule taille et un seul trait dans toute l'interface. */
export const ICON: LucideProps = { size: 18, strokeWidth: 1.75, 'aria-hidden': true };

export function CategoryIcon({ id }: { id: CategoryId }) {
  const I = CATEGORY[id] ?? Dices;
  return <I {...ICON} />;
}
export function SabotageIcon({ kind }: { kind: SabotageKind }) {
  const I = SABOTAGE[kind];
  return <I {...ICON} />;
}
export function IntelIcon({ kind }: { kind: Intel['kind'] }) {
  const I = INTEL[kind];
  return <I {...ICON} />;
}
export function AwardIcon({ id }: { id: string }) {
  const I = AWARD[id] ?? Trophy;
  return <I {...ICON} />;
}
