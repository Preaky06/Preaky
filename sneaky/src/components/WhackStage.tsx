import { useEffect, useRef, useState } from 'react';
import bird from '../art/bird.webp';
import star from '../art/star.webp';
import { audioReady, onAudioReady, playScene, stopScene, unlockAudio } from '../lib/sound.ts';
import { BOX, EYES, FACES, HAMMER_REST, ORBIT, ORIGIN, choreograph, nextOutcome, place, type Sequence } from '../lib/whack.ts';

const files = import.meta.glob<string>('../art/stage/*.webp', { eager: true, import: 'default' });
const src = (n: string) => files[`../art/stage/${n}.webp`];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Spirale d'Archimède : l'œil d'une taupe sonnée. */
const SPIRAL = Array.from({ length: 61 }, (_, i) => {
  const a = (i / 60) * Math.PI * 2 * 2.6;
  const r = 3 + (i / 60) * 39;
  return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`;
}).join('');
const BURST = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  const r = i % 2 ? 30 : 40 + ((i * 7) % 5) * 2.2;
  return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`;
}).join(' ');

function Layer({ n, art = n }: { n: string; art?: string }) {
  return <img data-l={n} src={src(art)} style={{ ...place(BOX[n]), transformOrigin: ORIGIN[n], transform: n === 'hammer' ? HAMMER_REST : undefined }} alt="" draggable={false} />;
}

/** Accueil : un maillet essaie d'assommer la taupe, qui rentre dans son trou. Il réussit une fois sur deux. */
export function WhackStage({ paused }: { paused: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const ctl = useRef<{ tap: () => void; hold: (v: boolean) => void } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = root.current!;
    let alive = true;
    let anims: Animation[] = [];
    let seq: Sequence | null = null;
    let cue = 0;
    let raf = 0;
    let missed = 0;
    let queued = false;
    let held = false;
    let hidden = false;
    let seen = true;
    let halted = false;
    const parts = new Map([...el.querySelectorAll<HTMLElement>('[data-l]')].map((e) => [e.dataset.l!, e]));

    const start = (idle: number) => {
      const outcome = nextOutcome(missed);
      missed = outcome === 'hit' ? 0 : missed + 1;
      seq = choreograph(outcome, idle);
      cue = 0;
      const next = Object.entries(seq.tracks).map(([n, k]) => parts.get(n)!.animate(k, { duration: seq!.duration, fill: 'both' }));
      anims.forEach((a) => a.cancel());
      anims = next;
      anims[0].onfinish = () => {
        if (!alive) return;
        start(queued ? 60 : 900 + Math.random() * 1100);
        queued = false;
      };
      sync();
    };
    const time = () => Number(anims[0]?.currentTime ?? 0);
    /** Reprend les oisillons là où ils en sont ; faux si la taupe n'a pas le tournis. */
    const birds = () => {
      const d = seq?.cues.slice(0, cue).find(([at, n]) => n === 'dizzy' && time() - at < 2300);
      if (!d) return false;
      if (audioReady()) playScene('dizzy', (time() - d[0]) / 1000);
      return true;
    };
    // Le son vient d'être débloqué : on doit l'entendre tout de suite, sans attendre le prochain coup.
    const wake = () => {
      if (!seq || halted || birds()) return;
      const next = seq.cues[cue]?.[0] ?? Infinity;
      if (next - time() > 700) ctl.current?.tap();
    };
    const sync = () => {
      const stop = held || hidden || !seen;
      anims.forEach((a) => (stop ? a.pause() : a.playState === 'paused' && a.play()));
      cancelAnimationFrame(raf);
      if (stop) stopScene();
      else {
        if (halted) birds();
        raf = requestAnimationFrame(tick);
      }
      halted = stop;
    };
    // Les bruitages suivent l'horloge de l'animation : ils restent calés quand elle s'arrête ou accélère.
    const tick = () => {
      const now = time();
      while (seq && cue < seq.cues.length && seq.cues[cue][0] <= now + 12) {
        const [at, name] = seq.cues[cue++];
        if (now - at < 140 && audioReady()) playScene(name);
      }
      raf = requestAnimationFrame(tick);
    };

    const vis = () => {
      hidden = document.hidden;
      sync();
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });

    const off = onAudioReady(wake);
    // Certains navigateurs laissent sonner sans geste (application installée, site souvent visité) : on tente.
    unlockAudio();

    // Tout apparaît d'un bloc, une fois les calques décodés.
    Promise.all([...el.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))).then(() => {
      if (!alive) return;
      setReady(true);
      if (still()) return;
      start(1100);
      document.addEventListener('visibilitychange', vis);
      io.observe(el);
      ctl.current = {
        tap: () => {
          if (!seq || held) return;
          if (time() < seq.strike - 650) start(40);
          else if (time() > seq.strike + 500) {
            queued = true;
            anims.forEach((a) => a.updatePlaybackRate(1.7));
          }
        },
        hold: (v) => {
          held = v;
          sync();
        },
      };
    });
    return () => {
      alive = false;
      ctl.current = null;
      off();
      stopScene();
      cancelAnimationFrame(raf);
      anims.forEach((a) => a.cancel());
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  useEffect(() => ctl.current?.hold(paused), [paused, ready]);

  return (
    <div
      ref={root}
      className={`whack ${ready ? 'whack-ready' : ''}`}
      aria-hidden
      onPointerDown={() => {
        unlockAudio();
        ctl.current?.tap();
      }}
    >
      {[2, 1, 5, 4].map((i) => (
        <Layer key={i} n={`crowd-${i}`} />
      ))}
      <svg className="whack-burst whack-off" data-l="burst" viewBox="0 0 100 100" style={place(BOX.burst)}>
        <polygon points={BURST} />
      </svg>
      <Layer n="stack" />
      <Layer n="crowd-0" />
      <Layer n="crowd-3" />
      {ORBIT.map((k, i) => (
        <img key={i} className="whack-off" data-l={`back-${i}`} src={k === 'star' ? star : bird} style={place(BOX[`back-${i}`])} alt="" draggable={false} />
      ))}
      <div className="whack-hole" style={place(BOX.hole)}>
        <div data-l="mole" style={{ ...place(BOX.mole, BOX.hole), transformOrigin: ORIGIN.mole }}>
          {FACES.map((f) => (
            <img key={f} className={f === 'cool' ? '' : 'whack-off'} data-l={`mole-${f}`} src={src(`mole-${f}`)} style={place(BOX[`mole-${f}`], BOX.mole)} alt="" draggable={false} />
          ))}
          <div data-l="eyes" className="whack-eyes whack-off">
            {EYES.map((b, i) => (
              <svg key={i} viewBox="0 0 100 100" style={place(b, BOX.mole)}>
                <path d={SPIRAL} />
              </svg>
            ))}
          </div>
        </div>
      </div>
      <Layer n="rim" />
      <Layer n="paws" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Layer key={i} n={`letter-${i}`} />
      ))}
      <Layer n="owl" />
      {Array.from({ length: 7 }, (_, i) => (
        <i key={i} className="whack-puff whack-off" data-l={`puff-${i}`} style={place(BOX[`puff-${i}`])} />
      ))}
      <img className="whack-off" data-l="glasses" src={src('glasses')} style={place(BOX.glasses)} alt="" draggable={false} />
      {ORBIT.map((k, i) => (
        <img key={i} className="whack-off" data-l={`front-${i}`} src={k === 'star' ? star : bird} style={place(BOX[`front-${i}`])} alt="" draggable={false} />
      ))}
      <Layer n="hammer" />
      <b className="whack-word whack-off" data-l="bonk" style={place(BOX.bonk)}>
        Bonk
      </b>
      <b className="whack-word whack-word-s whack-off" data-l="toc" style={place(BOX.toc)}>
        Toc
      </b>
    </div>
  );
}
