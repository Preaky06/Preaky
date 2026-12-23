import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Pause, Plus, X } from 'lucide-react';
import { AVATARS, AVATAR_COLORS, categoryOf } from '../../shared/constants.ts';
import type { CategoryId, PublicPlayer } from '../../shared/types.ts';
import { useCountdown } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { CategoryIcon } from './icons.tsx';

export function avatarColor(i: number) {
  return AVATAR_COLORS[i % AVATAR_COLORS.length];
}

interface AvatarProps {
  player?: Pick<PublicPlayer, 'avatar' | 'color' | 'name' | 'connected'> | null;
  avatar?: number;
  size?: number;
  /** Coche « a répondu », « est prêt », « a voté ». */
  done?: boolean;
  dim?: boolean;
}

/** Le pion vu du dessus : disque de couleur et animal. Pour les listes ; en grand, utiliser Pawn. */
export function Avatar({ player, avatar, size = 40, done, dim }: AvatarProps) {
  const a = player?.avatar ?? avatar ?? 0;
  const off = player && !player.connected;
  return (
    <span className={`avatar ${dim || off ? 'avatar-dim' : ''}`} style={{ width: size, height: size, fontSize: size * 0.6 }} title={player?.name}>
      <span className="avatar-disc" style={{ background: avatarColor(player?.color ?? a) }}>
        {AVATARS[a % AVATARS.length]}
      </span>
      {done && (
        <span className="avatar-done">
          <Check size={11} strokeWidth={3} aria-hidden />
        </span>
      )}
    </span>
  );
}

export function TimerRing({
  endsAt,
  duration,
  size = 64,
  paused,
  warnAt = 5,
  silent,
}: {
  endsAt: number | null;
  duration: number | null;
  size?: number;
  paused?: boolean;
  warnAt?: number;
  silent?: boolean;
}) {
  const { seconds, ratio, active } = useCountdown(endsAt, duration);
  const last = useRef(seconds);
  useEffect(() => {
    if (!silent && active && seconds !== last.current && seconds > 0 && seconds <= warnAt) sfx.tick();
    last.current = seconds;
  }, [seconds, active, warnAt, silent]);
  const r = 26;
  const c = 2 * Math.PI * r;
  const warn = active && seconds <= warnAt;
  return (
    <div className={`timer ${warn ? 'timer-warn' : ''} ${paused ? 'timer-paused' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <circle cx="32" cy="32" r={r} className="timer-bg" />
        <circle
          cx="32"
          cy="32"
          r={r}
          className="timer-fg"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - (active ? ratio : paused ? ratio : 0))}
        />
      </svg>
      <span className="timer-text">{paused ? <Pause size={20} aria-label="En pause" /> : active ? seconds : '–'}</span>
    </div>
  );
}

export function Countdown({ endsAt, prefix }: { endsAt: number | null; prefix: string }) {
  const { seconds, active } = useCountdown(endsAt);
  if (!active) return null;
  return (
    <span className="countdown">
      {prefix} {seconds} s
    </span>
  );
}

export function ProgressBar({ endsAt, duration }: { endsAt: number | null; duration: number | null }) {
  const { ratio, active } = useCountdown(endsAt, duration);
  return (
    <div className="pbar">
      <div className="pbar-fill" style={{ transform: `scaleX(${active ? ratio : 0})` }} />
    </div>
  );
}

export type Tone = 'good' | 'bad' | 'neutral';

/** Verdict tamponné sur une carte. */
export function Stamp({ children, tone = 'bad', delay = 0 }: { children: ReactNode; tone?: Tone; delay?: number }) {
  useEffect(() => {
    const t = setTimeout(() => sfx.stamp(), delay * 1000 + 120);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div className={`stamp stamp-${tone}`} style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

export function CategoryTag({ id }: { id: CategoryId }) {
  return (
    <span className="cat-tag">
      <CategoryIcon id={id} />
      {categoryOf(id).label}
    </span>
  );
}

export function Level({ value }: { value: number }) {
  const n = Math.max(1, Math.min(3, Math.round(value)));
  return (
    <span className="level" aria-label={`Niveau ${n} sur 3`}>
      Niveau
      {[1, 2, 3].map((i) => (
        <i key={i} className={i <= n ? 'on' : ''} />
      ))}
    </span>
  );
}

export function Sheet({ open, onClose, children, title, paper }: { open: boolean; onClose: () => void; children: ReactNode; title?: ReactNode; paper?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  // Portail vers <body> : la feuille couvre tout l'écran quel que soit son parent.
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet ${paper ? 'paper' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="sheet-head">
          <div className="sheet-title">{title}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  const set = (v: number) => {
    sfx.tap();
    onChange(Math.min(max, Math.max(min, v)));
  };
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <div className="stepper-ctrl">
        <button className="stepper-btn" disabled={disabled || value <= min} onClick={() => set(value - step)} aria-label={`Moins ${label}`}>
          <Minus size={18} strokeWidth={1.75} aria-hidden />
        </button>
        <span className="stepper-value">
          {value}
          {unit && <small> {unit}</small>}
        </span>
        <button className="stepper-btn" disabled={disabled || value >= max} onClick={() => set(value + step)} aria-label={`Plus ${label}`}>
          <Plus size={18} strokeWidth={1.75} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function Toggle({ label, hint, value, onChange, disabled }: { label: ReactNode; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      className={`toggle ${value ? 'toggle-on' : ''}`}
      disabled={disabled}
      onClick={() => {
        sfx.tap();
        onChange(!value);
      }}
      role="switch"
      aria-checked={value}
    >
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <span className="toggle-track">
        <span className="toggle-thumb" />
      </span>
    </button>
  );
}

/** Bouton qui demande une seconde pression pour confirmer. */
export function ConfirmButton({ children, confirmText, onConfirm, className = '', disabled }: { children: ReactNode; confirmText: ReactNode; onConfirm: () => void; className?: string; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      className={`${className} ${armed ? 'armed' : ''}`}
      disabled={disabled}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          sfx.tap();
          setArmed(true);
        }
      }}
    >
      {armed ? confirmText : children}
    </button>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="section-title">
      <h3>{children}</h3>
      {right && <span className="section-right">{right}</span>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
