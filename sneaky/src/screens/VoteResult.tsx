import { useEffect, useState } from 'react';
import { MoleArt, Pawn } from '../components/Art.tsx';
import { TopBar } from '../components/Chrome.tsx';
import { Avatar, Countdown, Stamp } from '../components/ui.tsx';
import { useGame, useOnce, usePlayers } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { vibrate } from '../lib/device.ts';

export function VoteResult() {
  const g = useGame();
  const vr = g.voteResult!;
  const players = usePlayers();
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    const t1 = setTimeout(() => setStep(1), 2200);
    const t2 = setTimeout(() => setStep(2), 4000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [vr.accusedId, vr.kind]);

  useOnce(step === 2 ? `${g.round}-${g.questionIndex}-${vr.kind}` : null, () => {
    if (vr.accusedWasMole) {
      sfx.mole();
      vibrate([100, 50, 100, 50, 300]);
    } else if (vr.accusedId) {
      sfx.fail();
      vibrate([60, 40, 60]);
    }
  });

  const rows = Object.entries(vr.tally).sort((a, b) => b[1] - a[1]);
  const accused = vr.accusedId ? players[vr.accusedId] : null;
  const isMe = !!vr.accusedId && vr.accusedId === g.me?.id;
  const caught = step >= 2 && vr.accusedWasMole;
  // La taupe se montre quand elle est démasquée, ou quand personne ne l'est : dans les deux cas, rien n'est dévoilé trop tôt.
  const peek = caught || !accused;

  return (
    <div className="screen vresult">
      <TopBar />
      <div className="head">
        <h2 className="display display-xl">Le verdict</h2>
      </div>

      <div className="tally">
        {rows.map(([id, n], i) => (
          <div key={id} className={`tally-row ${id === vr.accusedId && step >= 1 ? 'tally-top' : ''}`} style={{ animationDelay: `${i * 0.12}s` }}>
            <Avatar player={players[id]} size={36} />
            <span className="tally-name">{players[id]?.name ?? 'Joueur parti'}</span>
            <span className="tally-voters">
              {vr.votes
                .filter((v) => v.target === id)
                .map((v) => (
                  <Avatar key={v.voter} player={players[v.voter]} size={24} />
                ))}
            </span>
            <span className="tally-count">{n}</span>
          </div>
        ))}
        {vr.skipCount > 0 && (
          <div className="tally-row tally-skip">
            <span className="tally-name">Abstention</span>
            <span className="tally-count">{vr.skipCount}</span>
          </div>
        )}
      </div>

      {step >= 1 && (
        <div className={`perch ${peek ? 'perch-on' : ''}`}>
          {peek && <MoleArt width={210} />}
          <div className="verdict-card paper">
            {accused ? (
              <>
                <div className="verdict-row">
                  <Pawn player={accused} width={80} />
                  <div className="verdict-body">
                    <div className="verdict-name">{isMe ? 'Toi' : accused.name}</div>
                    {step < 2 ? (
                      <p className="soft">Le plus de votes. Verdict dans un instant…</p>
                    ) : (
                      <Stamp tone={vr.accusedWasMole ? 'bad' : 'neutral'}>{vr.accusedWasMole ? 'La taupe' : 'Innocent·e'}</Stamp>
                    )}
                  </div>
                </div>
                {step >= 2 && !vr.accusedWasMole && <p className="soft">Écarté·e pour le reste de la série. La taupe court toujours.</p>}
              </>
            ) : (
              <>
                <div className="verdict-name">Personne n’est démasqué</div>
                <p className="soft">{vr.kind === 'final' ? 'La taupe va pouvoir se dévoiler.' : 'La taupe court toujours. Les questions reprennent.'}</p>
              </>
            )}
          </div>
        </div>
      )}

      <div className="bottom-bar bottom-bar-plain">
        <Countdown endsAt={g.phaseEndsAt} prefix={vr.accusedWasMole || vr.kind === 'final' ? 'Fin de série dans' : 'Reprise des questions dans'} />
      </div>
    </div>
  );
}
