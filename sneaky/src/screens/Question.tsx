import { Check, Lock, RadioTower, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { JAM_SECONDS } from '../../shared/constants.ts';
import { TopBar } from '../components/Chrome.tsx';
import { Dossier } from '../components/Dossier.tsx';
import { ICON } from '../components/icons.tsx';
import { MissionTrack } from '../components/Mission.tsx';
import { Avatar, CategoryTag, Level, TimerRing } from '../components/ui.tsx';
import { useGame, useOnce, usePhaseElapsed } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { typo } from '../lib/text.ts';
import { vibrate } from '../lib/device.ts';
import { api } from '../net.ts';

const LETTERS = 'ABCD';

export function Question() {
  const g = useGame();
  const q = g.question!;
  const [local, setLocal] = useState<number | null>(null);
  const elapsed = usePhaseElapsed();
  // Tout le monde a verrouillé : la question se ferme, l'effet du gadget aussi.
  const closing = g.players.every((p) => p.locked || !p.connected);
  const struck = q.strikeAt !== null && !closing && elapsed >= q.strikeAt - 250 && elapsed < q.strikeAt + JAM_SECONDS * 1000;
  const jamActive = q.jammed && struck;
  const selected = local ?? q.myAnswer;
  const locked = q.myLocked;
  const lockedCount = g.players.filter((p) => p.locked).length;
  const spectator = !g.me;
  // La taupe voit la bonne réponse en permanence ; les agents ont la même case avec « ? », pour qu'un voisin ne fasse pas la différence.
  const secret = g.me?.role === 'mole' && q.correct !== null ? LETTERS[q.correct] : null;

  useEffect(() => setLocal(null), [q.index]);
  // Le gadget frappe au début de la question ou en plein milieu : même son, au même instant, sur tous les téléphones.
  useOnce(`${g.round}-${q.index}-${q.strikeAt}`, () => {
    if (q.strikeAt !== null) {
      sfx.sabotage();
      vibrate([60, 40, 60]);
    } else sfx.pop();
  });

  const choose = (i: number) => {
    if (locked || spectator) return;
    sfx.tap();
    setLocal(i);
    api.select(q.index, i);
  };

  const lock = () => {
    if (selected === null || locked) return;
    sfx.lock();
    vibrate(25);
    api.lock(q.index);
  };

  return (
    <div className="screen question">
      <TopBar />
      {/* L'alerte prend la place du suivi : rien ne bouge sous les doigts quand le gadget frappe en pleine question. */}
      <div className={`q-status ${struck ? 'q-status-struck' : ''}`}>
        <MissionTrack />
        {struck && (
          <p className="strike" role="alert">
            {q.jammed ? <RadioTower {...ICON} /> : <Timer {...ICON} />}
            {q.jammed ? 'La taupe brouille les réponses' : 'La taupe coupe le chrono'}
          </p>
        )}
      </div>

      <div className="q-card paper">
        <div className="q-top">
          <div className="q-meta">
            <CategoryTag id={q.category} />
            <Level value={q.difficulty} />
          </div>
          <span className={struck && q.rushed ? 'ring-hit' : ''}>
            <TimerRing endsAt={g.phaseEndsAt} duration={g.phaseDuration} paused={g.paused} size={56} />
          </span>
        </div>
        <h2 className={`q-text ${q.text.length > 90 ? 'q-text-long' : ''}`}>{typo(q.text)}</h2>
      </div>

      <div className={`options ${jamActive ? 'options-jammed' : ''}`}>
        {q.options.map((o, i) => (
          <button
            key={i}
            className={`option ${selected === i ? 'option-on' : ''} ${locked ? 'option-locked' : ''} ${secret && i === q.correct ? 'option-secret' : ''}`}
            onClick={() => choose(i)}
            disabled={spectator || (locked && selected !== i)}
          >
            <span className="option-letter">{LETTERS[i]}</span>
            <span className="option-text">
              {jamActive ? (
                // La vraie réponse garde sa place, invisible : le bouton ne change pas de taille.
                <span className="jam">
                  <span className="jam-real">{typo(o)}</span>
                  <span className="jam-noise" aria-hidden>
                    {scramble(o)}
                  </span>
                </span>
              ) : (
                typo(o)
              )}
            </span>
            {locked && selected === i ? (
              <Lock {...ICON} aria-label="Verrouillée" />
            ) : secret && i === q.correct ? (
              <Check className="option-secret-mark" {...ICON} strokeWidth={2.5} />
            ) : null}
          </button>
        ))}
      </div>

      <div className="q-foot">
        <div className="q-locks">
          {g.players.length <= 6 ? (
            <>
              <span className="disc-row">
                {g.players.map((p) => (
                  <Avatar key={p.id} player={p} size={24} dim={!p.locked} done={p.locked} />
                ))}
              </span>
              <span aria-label={`${lockedCount} joueurs sur ${g.players.length} ont verrouillé`}>
                {lockedCount}/{g.players.length}
              </span>
            </>
          ) : (
            <span>
              {lockedCount} sur {g.players.length} ont verrouillé
            </span>
          )}
        </div>
        {!spectator && (
          <span className="secret" aria-label={secret ? `Bonne réponse : ${secret}` : 'Aucune réponse secrète'}>
            Réponse
            <span className={`secret-letter ${secret ? 'secret-letter-known' : ''}`}>{secret ?? '?'}</span>
          </span>
        )}
      </div>

      {!spectator && (
        <div className="bottom-bar bottom-row">
          <Dossier />
          <button className={`btn btn-xl ${locked ? 'btn-ghost' : 'btn-primary'}`} onClick={lock} disabled={selected === null || locked}>
            {locked ? 'Réponse verrouillée' : selected === null ? 'Choisis une réponse' : `Verrouiller ${LETTERS[selected]}`}
          </button>
        </div>
      )}
    </div>
  );
}

/** Aucune lettre d'origine ne passe, et une réponse courte (« 6 ») ne se devine pas à sa longueur. */
function scramble(s: string) {
  const glyphs = '█▓▒░#@%&$';
  return Array.from(s.padEnd(8, '·'), (c) => (c === ' ' ? ' ' : glyphs[Math.floor(Math.random() * glyphs.length)])).join('');
}
