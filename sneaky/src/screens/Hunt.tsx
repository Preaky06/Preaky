import { useState, type CSSProperties } from 'react';
import { POINTS } from '../../shared/constants.ts';
import { gridCols, OwlArt, Pawn } from '../components/Art.tsx';
import { TopBar } from '../components/Chrome.tsx';
import { Stamp, TimerRing } from '../components/ui.tsx';
import { useGame, useOnce, usePlayers } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { vibrate } from '../lib/device.ts';
import { api } from '../net.ts';

/** « La taupe contre-attaque » : démasquée, la taupe a une dernière chance d'attraper la Chouette. */
export function Hunt() {
  const g = useGame();
  const h = g.hunt!;
  const players = usePlayers();
  const [choice, setChoice] = useState<string | null>(null);
  const mole = players[h.moleId];
  const iAmMole = g.me?.id === h.moleId;
  const target = h.targetId ? players[h.targetId] : null;

  useOnce(`${g.round}-hunt`, () => {
    sfx.siren();
    vibrate([120, 60, 120]);
  });
  useOnce(h.resolved ? `${g.round}-hunt-done` : null, () => {
    if (h.wasOwl) sfx.mole();
    else sfx.success();
  });

  return (
    <div className="screen hunt">
      <TopBar />
      <div className="head head-timer">
        <div>
          <h2 className="display display-tight">
            La taupe <span className="nowrap">contre-attaque</span>
          </h2>
          <p className="soft">
            {iAmMole
              ? `Trouve la Chouette et récupère ${POINTS.moleCatchOwl} points.`
              : `${mole?.name ?? 'La taupe'} est démasqué·e, mais peut encore attraper la Chouette.`}
          </p>
        </div>
        {!h.resolved && <TimerRing endsAt={g.phaseEndsAt} duration={g.phaseDuration} paused={g.paused} warnAt={8} />}
      </div>

      {!h.resolved && iAmMole && (
        <>
          <div className="vote-grid" style={{ '--cols': gridCols(h.candidates.length) } as CSSProperties}>
            {h.candidates.map((id) => (
              <button
                key={id}
                className={`vote-card hunt-card ${choice === id ? 'vote-on' : ''}`}
                onClick={() => {
                  sfx.tap();
                  setChoice(id);
                }}
              >
                <Pawn player={players[id]} width={h.candidates.length > 6 ? 64 : h.candidates.length > 4 ? 88 : 116} />
                <span className="vote-name">{players[id]?.name}</span>
              </button>
            ))}
          </div>
          <div className="bottom-bar">
            <button
              className="btn btn-primary btn-xl btn-hunt"
              disabled={!choice}
              onClick={() => {
                if (!choice) return;
                sfx.stamp();
                api.huntPick(choice);
              }}
            >
              {choice ? `${players[choice]?.name} est la Chouette` : 'Désigne un joueur'}
            </button>
          </div>
        </>
      )}

      {!h.resolved && !iAmMole && (
        <div className="stage">
          <OwlArt width={220} />
          <p className="stage-text">Restez impassibles</p>
          <p className="soft">Un regard de trop, et elle est trouvée.</p>
        </div>
      )}

      {h.resolved && (
        <div className="perch perch-on">
          <OwlArt width={150} className={h.wasOwl ? 'art-caught' : ''} />
          <div className="verdict-card hunt-verdict paper">
            {target ? (
              <>
                <div className="verdict-row">
                  <Pawn player={target} width={80} />
                  <div className="verdict-body">
                    <p className="soft">{iAmMole ? 'Tu as désigné' : `${mole?.name} a désigné`}</p>
                    <div className="verdict-name">{target.id === g.me?.id ? 'toi' : target.name}</div>
                    {h.wasOwl ? <Stamp tone="bad">Capturée</Stamp> : <Stamp tone="neutral">Raté</Stamp>}
                  </div>
                </div>
                <p className="soft">
                  {h.wasOwl
                    ? `C’était bien la Chouette. La taupe récupère ${POINTS.moleCatchOwl} points.`
                    : 'La Chouette s’est envolée et gagne son bonus de discrétion.'}
                </p>
              </>
            ) : (
              <>
                <div className="verdict-name">Personne n’a été désigné</div>
                <p className="soft">La Chouette s’est envolée.</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
