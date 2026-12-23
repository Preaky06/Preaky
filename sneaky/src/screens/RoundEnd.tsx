import { useState } from 'react';
import { SABOTAGES } from '../../shared/constants.ts';
import { MoleArt, OwlArt, Pawn } from '../components/Art.tsx';
import { TopBar } from '../components/Chrome.tsx';
import { Journal } from '../components/Intel.tsx';
import { Avatar, Countdown, ProgressBar, SectionTitle, Stamp } from '../components/ui.tsx';
import { useGame, useOnce, usePlayers } from '../lib/hooks.ts';
import { rankOf } from '../lib/rank.ts';
import { sfx } from '../lib/sound.ts';
import { api } from '../net.ts';

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export function Leaderboard({ deltas, limit }: { deltas?: Record<string, number>; limit?: number }) {
  const g = useGame();
  const sorted = [...g.players].sort((a, b) => b.score - a.score);
  return (
    <ol className="board">
      {sorted.slice(0, limit ?? sorted.length).map((p) => {
        const d = deltas?.[p.id] ?? 0;
        return (
          <li key={p.id} className={`board-row ${p.id === g.me?.id ? 'board-me' : ''}`}>
            <span className="board-rank">{rankOf(p.score, sorted)}</span>
            <Avatar player={p} size={34} />
            <span className="board-name">{p.id === g.me?.id ? 'Toi' : p.name}</span>
            {deltas && d !== 0 && <span className={`board-delta ${d > 0 ? 'good' : 'bad'}`}>{signed(d)}</span>}
            <span className="board-score">{p.score}</span>
          </li>
        );
      })}
    </ol>
  );
}

function OwlReveal() {
  const g = useGame();
  const re = g.roundEnd!;
  const players = usePlayers();
  const owl = players[re.owlId!];
  const peeked = re.owlPeek ? players[re.owlPeek.targetId] : null;
  const status = re.owlCaptured
    ? 'Capturée par la taupe.'
    : re.outcome === 'caught'
      ? 'Restée dans l’ombre.'
      : re.outcome === 'escaped'
        ? 'La taupe lui a échappé.'
        : 'Série interrompue.';
  return (
    <div className="card owl-reveal">
      <OwlArt width={76} />
      <div>
        <strong>{owl?.id === g.me?.id ? 'Tu étais la Chouette' : `${owl?.name ?? 'Un joueur parti'} était la Chouette`}</strong>
        <p className="soft">
          {status} {peeked ? `Elle a observé ${peeked.name}, ${re.owlPeek!.isMole ? 'la taupe.' : 'innocent·e.'}` : 'Elle n’a observé personne.'}
        </p>
      </div>
    </div>
  );
}

export function RoundEnd() {
  const g = useGame();
  const re = g.roundEnd!;
  const players = usePlayers();
  const [showLog, setShowLog] = useState(false);
  const mole = re.moleId ? players[re.moleId] : null;
  const iWasMole = !!re.moleId && re.moleId === g.me?.id;
  const meReady = g.players.find((p) => p.id === g.me?.id)?.ready;
  const myTotal = re.myLines.reduce((a, l) => a + l.points, 0);
  const last = g.round >= g.totalRounds;

  useOnce(`${re.round}-end`, () => (re.outcome === 'escaped' ? sfx.mole() : sfx.success()));

  return (
    <div className="screen roundend">
      <TopBar />
      <ProgressBar endsAt={g.phaseEndsAt} duration={g.phaseDuration} />
      <div className="head">
        <h2 className="display display-xl">La taupe était…</h2>
      </div>

      <div className="perch perch-on">
        <MoleArt width={210} />
        <div className="mole-reveal verdict-card paper">
          <div className="verdict-row">
            <Pawn player={mole} width={80} />
            <div className="verdict-body">
              <div className="verdict-name">{iWasMole ? 'Toi' : (mole?.name ?? re.moleName)}</div>
              <Stamp tone={re.outcome === 'escaped' ? 'bad' : re.outcome === 'left' ? 'neutral' : 'good'} delay={0.4}>
                {re.outcome === 'escaped' ? 'Infiltrée' : re.outcome === 'left' ? 'En fuite' : 'Démasquée'}
              </Stamp>
            </div>
          </div>
          <p className="soft">
            {re.outcome === 'caught'
              ? `Démasquée ${re.caughtIn === 'emergency' ? 'lors d’une réunion d’urgence' : 'au vote final'}.`
              : re.outcome === 'escaped'
                ? 'Elle a échappé à tous les soupçons.'
                : 'Elle a quitté la partie.'}
          </p>
        </div>
      </div>

      {re.owlId && <OwlReveal />}

      <dl className="card summary">
        <div>
          <dt>Missions réussies</dt>
          <dd>
            {re.teamCorrect} sur {re.played}
          </dd>
        </div>
        <div>
          <dt>Bonnes réponses de la taupe</dt>
          <dd>
            {re.moleAnswers.filter((a, i) => a !== null && a === re.log[i]?.correct).length} sur {re.played}
          </dd>
        </div>
        <div>
          <dt>Gadget utilisé</dt>
          <dd>{re.sabotagesUsed.length ? re.sabotagesUsed.map((s) => SABOTAGES[s.kind].label).join(', ') : 'aucun'}</dd>
        </div>
      </dl>

      {g.me && (
        <>
          <SectionTitle right={<span className={myTotal >= 0 ? 'good' : 'bad'}>{signed(myTotal)}</span>}>Tes points</SectionTitle>
          <dl className="card summary">
            {re.myLines.length === 0 ? (
              <p className="hint">Aucun point cette série.</p>
            ) : (
              re.myLines.map((l) => (
                <div key={l.label}>
                  <dt>{l.label}</dt>
                  <dd>{signed(l.points)}</dd>
                </div>
              ))
            )}
          </dl>
        </>
      )}

      <SectionTitle>Classement</SectionTitle>
      <Leaderboard deltas={re.deltas} />

      <button className="btn btn-ghost" onClick={() => setShowLog(!showLog)}>
        {showLog ? 'Masquer les réponses de la taupe' : 'Voir les réponses de la taupe'}
      </button>
      {showLog && <Journal history={re.log} moleAnswers={re.moleAnswers} />}

      <div className="bottom-bar">
        <Countdown endsAt={g.phaseEndsAt} prefix="Suite dans" />
        {g.me && (
          <button className="btn btn-primary btn-xl" disabled={meReady} onClick={() => api.ready()}>
            {meReady ? 'En attente des autres' : last ? 'Voir le débriefing final' : 'Série suivante'}
          </button>
        )}
      </div>
    </div>
  );
}
