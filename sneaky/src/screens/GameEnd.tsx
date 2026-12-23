import { Crown, RotateCcw } from 'lucide-react';
import { OwlArt, Pawn } from '../components/Art.tsx';
import { TopBar } from '../components/Chrome.tsx';
import { AwardIcon, ICON } from '../components/icons.tsx';
import { Avatar, ConfirmButton, SectionTitle } from '../components/ui.tsx';
import { useGame, useOnce, usePlayers } from '../lib/hooks.ts';
import { rankOf, winnerTitle } from '../lib/rank.ts';
import { sfx } from '../lib/sound.ts';
import { api } from '../net.ts';
import { Leaderboard } from './RoundEnd.tsx';

export function GameEnd() {
  const g = useGame();
  const end = g.gameEnd!;
  const players = usePlayers();
  const isHost = g.me?.id === g.hostId;
  const podium = end.ranking.slice(0, 3);
  const order = [podium[1], podium[0], podium[2]].filter(Boolean);
  const title = winnerTitle(end.ranking, Object.fromEntries(end.ranking.map((r) => [r.id, players[r.id]?.name])), g.me?.id);

  useOnce('game-end', () => sfx.success());

  return (
    <div className="screen gameend">
      <TopBar />
      <div className="confetti" aria-hidden>
        {Array.from({ length: 24 }).map((_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.25}s`, background: ['#a3152f', '#23376b', '#14543f', '#f1e7cf'][i % 4] }} />
        ))}
      </div>
      <div className="head">
        <h2 className="display display-xl">{title}</h2>
      </div>

      <div className="podium">
        {order.map((r) => {
          const rank = rankOf(r.score, end.ranking);
          const p = players[r.id];
          return (
            <div key={r.id} className={`podium-col podium-${rank}`}>
              <Pawn player={p} width={rank === 1 ? 104 : 80} badge={rank === 1 ? <Crown size={16} strokeWidth={2} aria-label="Vainqueur" /> : undefined} />
              <div className="podium-block">
                <span className="podium-rank">{rank}</span>
                <span className="podium-name">{p?.name}</span>
                <span className="podium-score">{r.score}</span>
              </div>
            </div>
          );
        })}
      </div>

      {end.awards.length > 0 && (
        <>
          <SectionTitle>Distinctions</SectionTitle>
          <div className="awards">
            {end.awards.map((a) => (
              <div key={a.id} className="award">
                <AwardIcon id={a.id} />
                <div className="award-body">
                  <strong>{a.title}</strong>
                  <small>
                    {players[a.playerId]?.name ?? 'Joueur parti'}, {a.value}
                  </small>
                </div>
                <Avatar player={players[a.playerId]} size={36} />
              </div>
            ))}
          </div>
        </>
      )}

      <SectionTitle>Les taupes de la partie</SectionTitle>
      <div className="moles-history">
        {end.rounds.map((r) => (
          <div key={r.round} className="mh-item">
            <span className="board-rank">{r.round}</span>
            <Avatar player={r.moleId ? players[r.moleId] : null} size={36} />
            <span className="mh-who">
              <strong>{(r.moleId && players[r.moleId]?.name) || 'Joueur parti'}</strong>
              {r.owlId && (
                <small>
                  <OwlArt width={16} /> {players[r.owlId]?.name ?? 'Joueur parti'}
                </small>
              )}
            </span>
            <span className={`mh-out ${r.outcome === 'escaped' ? 'bad' : 'good'}`}>
              {r.outcome === 'escaped' ? 'infiltrée' : r.outcome === 'caught' ? 'démasquée' : 'en fuite'}
            </span>
          </div>
        ))}
      </div>

      <SectionTitle>Classement final</SectionTitle>
      <Leaderboard />

      <div className="bottom-bar">
        {isHost ? (
          <button className="btn btn-primary btn-xl" onClick={() => api.lobby()}>
            <RotateCcw {...ICON} />
            Nouvelle opération
          </button>
        ) : (
          g.me && <p className="waiting">Le chef d’opération peut relancer une partie.</p>
        )}
        {g.me && (
          <ConfirmButton className="btn btn-link btn-sm" confirmText="Confirmer : quitter" onConfirm={() => api.leave()}>
            Quitter
          </ConfirmButton>
        )}
      </div>
    </div>
  );
}
