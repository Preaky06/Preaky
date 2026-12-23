import { Check, Minus, X } from 'lucide-react';
import type { AnswerStatus, RoundLogEntry } from '../../shared/types.ts';
import { useGame, usePlayers } from '../lib/hooks.ts';
import { Avatar, SectionTitle } from './ui.tsx';

const LETTERS = 'ABCD';
const VERDICT: Record<AnswerStatus, string> = { ok: 'Juste', ko: 'Faux', none: 'Sans réponse' };

function Mark({ status, size = 18 }: { status: AnswerStatus; size?: number }) {
  const I = status === 'ok' ? Check : status === 'ko' ? X : Minus;
  return <I size={size} strokeWidth={2.5} aria-hidden />;
}

/** Tableau public « qui a eu juste ? » affiché après chaque question. */
export function AnswersBoard({
  results,
  picks,
  lockOrder,
}: {
  results: Record<string, AnswerStatus>;
  picks: Record<string, number | null> | null;
  lockOrder: string[];
}) {
  const g = useGame();
  const players = usePlayers();
  const ids = g.players.map((p) => p.id).filter((id) => id in results);
  const good = ids.filter((id) => results[id] === 'ok').length;
  return (
    <section className="answers">
      <SectionTitle right={`${good} juste${good > 1 ? 's' : ''} sur ${ids.length}`}>Qui a eu juste ?</SectionTitle>
      <div className="answers-grid">
        {ids.map((id) => {
          const status = results[id];
          const pick = picks?.[id];
          const rank = lockOrder.indexOf(id);
          return (
            <div key={id} className={`ans-card ans-${status}`}>
              <Avatar player={players[id]} size={36} />
              <span className="ans-body">
                <span className="ans-name">{id === g.me?.id ? 'Toi' : players[id]?.name}</span>
                <span className="ans-verdict">
                  {VERDICT[status]}
                  {pick !== undefined && pick !== null ? ` : ${LETTERS[pick]}` : ''}
                  {rank >= 0 && <span title="Ordre de verrouillage"> · {rank === 0 ? '1er' : `${rank + 1}e`}</span>}
                </span>
              </span>
              <span className="ans-mark">
                <Mark status={status} />
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Ligne compacte de résultats pour le journal. */
export function AnswersRow({ entry }: { entry: RoundLogEntry }) {
  const g = useGame();
  const players = usePlayers();
  const ids = g.players.map((p) => p.id).filter((id) => id in entry.results);
  return (
    <div className="ans-row">
      {ids.map((id) => {
        const status = entry.results[id];
        const pick = entry.picks?.[id];
        return (
          <span key={id} className={`ans-chip ans-${status}`} title={players[id]?.name}>
            <Avatar player={players[id]} size={22} />
            {pick !== undefined && pick !== null ? <b>{LETTERS[pick]}</b> : <Mark status={status} size={14} />}
          </span>
        );
      })}
    </div>
  );
}

/** Nombre de bonnes réponses de chaque joueur sur la série en cours (public). */
export function useRoundScores(history: RoundLogEntry[]): Record<string, { good: number; played: number }> {
  const out: Record<string, { good: number; played: number }> = {};
  for (const e of history) {
    for (const [id, status] of Object.entries(e.results)) {
      out[id] ??= { good: 0, played: 0 };
      out[id].played++;
      if (status === 'ok') out[id].good++;
    }
  }
  return out;
}
