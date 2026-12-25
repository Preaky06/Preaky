import { Check, X } from 'lucide-react';
import { useGame } from '../lib/hooks.ts';

/** Les questions de la série, et les indices gagnés. */
export function MissionTrack() {
  const g = useGame();
  const m = g.mission;
  if (!m) return null;
  const dots = Array.from({ length: m.total }, (_, i) => {
    const h = g.history.find((e) => e.index === i);
    if (h) return h.success ? 'ok' : 'ko';
    if (i === g.questionIndex && g.phase === 'question') return 'now';
    return 'todo';
  });
  return (
    <div className="mission">
      <div className={`mission-dots ${m.total > 6 ? 'mission-dots-many' : ''}`} aria-label={`${m.correct} missions réussies sur ${m.played}`}>
        {dots.map((d, i) => (
          <span key={i} className={`mdot mdot-${d}`}>
            {d === 'ok' ? <Check size={14} strokeWidth={2.5} aria-hidden /> : d === 'ko' ? <X size={14} strokeWidth={2.5} aria-hidden /> : i + 1}
          </span>
        ))}
      </div>
      <div className="mission-intel" title={`Un indice toutes les ${m.intelEvery} missions réussies`}>
        Indices {m.intelUnlocked}/{m.intelMax}
      </div>
    </div>
  );
}
