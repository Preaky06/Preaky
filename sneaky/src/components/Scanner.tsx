import { Fingerprint } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { sfx } from '../lib/sound.ts';
import { vibrate } from '../lib/device.ts';

const HOLD_MS = 700;

/** Il faut maintenir le doigt sur l'empreinte pour ouvrir le dossier ; il se referme dès qu'on relâche. */
export function useScanner() {
  const [holding, setHolding] = useState(false);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const timer = useRef<number | null>(null);

  const start = (e: PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setHolding(true);
    sfx.scan();
    timer.current = window.setTimeout(() => {
      setOpen(true);
      setSeen(true);
      vibrate([30, 40, 60]);
      sfx.reveal();
    }, HOLD_MS);
  };
  const stop = () => {
    setHolding(false);
    setOpen(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return { holding, open, seen, start, stop };
}

/** Bouton empreinte, placé sous le pouce. */
export function FingerButton({ scanner }: { scanner: ReturnType<typeof useScanner> }) {
  return (
    <button
      className={`scanner ${scanner.holding ? 'scanner-holding' : ''}`}
      onPointerDown={scanner.start}
      onPointerUp={scanner.stop}
      onPointerCancel={scanner.stop}
      onPointerLeave={scanner.stop}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Maintiens ton doigt pour ouvrir ton dossier"
    >
      <svg viewBox="0 0 88 88" className="scanner-ring" aria-hidden>
        <circle cx="44" cy="44" r="41" />
      </svg>
      <Fingerprint size={40} strokeWidth={1.5} aria-hidden />
    </button>
  );
}

/** Même papier et même mise en page pour tous les rôles : de loin, rien ne les distingue. */
export function Folder({ open, code, children }: { open: boolean; code: string; children: ReactNode }) {
  return (
    <div className={`folder paper ${open ? 'folder-open' : ''}`}>
      <div aria-hidden={!open}>{children}</div>
      <div className="folder-cover">
        <span className="folder-ref">Dossier {code}</span>
        <span className="folder-stamp">Confidentiel</span>
      </div>
    </div>
  );
}
