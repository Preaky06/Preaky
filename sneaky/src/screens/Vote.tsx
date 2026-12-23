import { useEffect, useState, type CSSProperties } from 'react';
import { ChipArt, gridCols, Pawn } from '../components/Art.tsx';
import { TopBar } from '../components/Chrome.tsx';
import { NoteTag } from '../components/Dossier.tsx';
import { Avatar, TimerRing } from '../components/ui.tsx';
import { useGame, useNotes, useOnce } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { vibrate } from '../lib/device.ts';
import { api } from '../net.ts';

export function Vote() {
  const g = useGame();
  const v = g.vote!;
  const [notes] = useNotes(g.code, g.round);
  const [choice, setChoice] = useState<string | null>(v.myVote);
  const eligible = g.me ? v.eligible.includes(g.me.id) : false;
  const candidates = g.players.filter((p) => v.eligible.includes(p.id) && p.id !== g.me?.id);

  useEffect(() => setChoice(v.myVote), [v.myVote]);
  useOnce(`${g.round}-${g.questionIndex}-vote`, () => {
    sfx.drumroll();
    vibrate(60);
  });

  const cast = (id: string) => {
    sfx.lock();
    vibrate(25);
    setChoice(id);
    api.vote(id);
  };

  return (
    <div className="screen vote">
      <TopBar />
      <div className="head head-timer">
        <div>
          <h2 className="display display-xl">Qui est la taupe ?</h2>
          <p className="soft">{!g.me || !eligible ? 'Le vote est en cours.' : choice ? 'Vote enregistré. Tu peux encore en changer.' : 'Pose ton jeton devant un suspect.'}</p>
        </div>
        <TimerRing endsAt={g.phaseEndsAt} duration={g.phaseDuration} paused={g.paused} />
      </div>

      {!g.me ? (
        <div className="vote-grid" style={{ '--cols': gridCols(v.eligible.length, true) } as CSSProperties}>
          {g.players
            .filter((p) => v.eligible.includes(p.id))
            .map((p) => (
              <div key={p.id} className="vote-card">
                <Pawn player={p} width={96} />
                <span className="vote-name">{p.name}</span>
              </div>
            ))}
        </div>
      ) : !eligible ? (
        <div className="card">
          <p>Tu as été écarté·e cette série : tu ne votes pas.</p>
          <p className="hint">Rien ne t’empêche de convaincre les autres à voix haute.</p>
        </div>
      ) : (
        <div className="vote-grid" style={{ '--cols': gridCols(candidates.length) } as CSSProperties}>
          {candidates.map((p) => {
            const note = notes[p.id];
            return (
              <button key={p.id} className={`vote-card ${choice === p.id ? 'vote-on' : ''}`} onClick={() => cast(p.id)}>
                <span className="vote-pawn">
                  <Pawn player={p} width={candidates.length > 6 ? 72 : candidates.length > 4 ? 92 : 120} />
                  {choice === p.id && <ChipArt width={64} className="vote-chip" />}
                </span>
                <span className="vote-name">{p.name}</span>
                {note && <NoteTag note={note} />}
              </button>
            );
          })}
        </div>
      )}

      <div className="bottom-bar">
        <div className="ready-row">
          {g.players
            .filter((p) => v.eligible.includes(p.id))
            .map((p) => (
              <Avatar key={p.id} player={p} size={28} dim={!p.hasVoted} done={p.hasVoted} />
            ))}
          <span>
            {v.votedIds.length} sur {v.eligible.length} ont voté
          </span>
        </div>
        {g.me && eligible && (
          <button className={`btn btn-xl ${choice === 'skip' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => cast('skip')}>
            Je passe, pas assez de preuves
          </button>
        )}
      </div>
    </div>
  );
}
