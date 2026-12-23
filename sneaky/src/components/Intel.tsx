import type { Intel, RoundLogEntry } from '../../shared/types.ts';
import { FilePen, RadioTower, Timer } from 'lucide-react';
import { usePlayers } from '../lib/hooks.ts';
import { typo } from '../lib/text.ts';
import { AnswersRow } from './Answers.tsx';
import { ICON, IntelIcon } from './icons.tsx';
import { Avatar, CategoryTag, Empty, SectionTitle } from './ui.tsx';

export function IntelCard({ intel, index }: { intel: Intel; index: number }) {
  const players = usePlayers();
  return (
    <div className="intel-card paper" style={{ animationDelay: `${0.1 + index * 0.12}s` }}>
      <div className="intel-card-head">
        <IntelIcon kind={intel.kind} />
        <span className="intel-title">{intel.title}</span>
        <span className="intel-ref">Pièce {index + 1}</span>
      </div>
      <p className="intel-text">{typo(intel.text)}</p>
      {intel.playerIds.length > 0 && (
        <div className="intel-players">
          {intel.playerIds.map((id) => (
            <Avatar key={id} player={players[id]} size={30} />
          ))}
        </div>
      )}
    </div>
  );
}

export function IntelList({ intel, falsified, archive }: { intel: Intel[]; falsified: boolean; archive: { intel: Intel[]; falsified: boolean }[] }) {
  return (
    <div className="intel-list">
      {falsified && (
        <div className="notice notice-bad">
          <FilePen {...ICON} />
          <span>
            <strong>Une pièce de ce dossier est fausse</strong>
            <small>La taupe a falsifié l’un des indices ci-dessous.</small>
          </span>
        </div>
      )}
      {intel.length === 0 ? (
        <Empty>Aucun nouvel indice. Il en tombe un toutes les deux missions réussies.</Empty>
      ) : (
        intel.map((it, i) => <IntelCard key={it.id} intel={it} index={i} />)
      )}
      {archive.length > 0 && (
        <>
          <SectionTitle>Réunions précédentes</SectionTitle>
          {archive.map((a, k) => (
            <div key={k} className="archive">
              {a.falsified && <p className="hint bad">Ce lot contenait une pièce falsifiée.</p>}
              {a.intel.map((it, i) => (
                <IntelCard key={it.id} intel={it} index={i} />
              ))}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

const LETTERS = 'ABCD';

export function Journal({ history, moleAnswers }: { history: RoundLogEntry[]; moleAnswers?: (number | null)[] }) {
  const players = usePlayers();
  if (!history.length) return <Empty>Aucune question jouée pour l’instant.</Empty>;
  return (
    <div className="journal">
      {history.map((h, idx) => {
        const total = h.distribution.reduce((a, b) => a + b, 0) || 1;
        const ma = moleAnswers?.[idx];
        return (
          <div key={h.index} className="journal-item">
            <div className="journal-head">
              <CategoryTag id={h.category} />
              {h.jammed && <RadioTower {...ICON} aria-label="Brouillage" />}
              {h.rushed && <Timer {...ICON} aria-label="Coupe-chrono" />}
              <span className={`journal-res ${h.success ? 'good' : 'bad'}`}>{h.success ? 'Réussie' : 'Échouée'}</span>
            </div>
            <p className="journal-q">
              {h.index + 1}. {typo(h.text)}
            </p>
            <div className="journal-dist">
              {h.options.map((o, i) => (
                <div key={i} className={`jd-row ${i === h.correct ? 'jd-correct' : ''}`}>
                  <span className="jd-letter">{LETTERS[i]}</span>
                  <span className="jd-text">{typo(o)}</span>
                  <span className="jd-bar">
                    <span style={{ transform: `scaleX(${h.distribution[i] / total})` }} />
                  </span>
                  <span className="jd-count">{h.distribution[i]}</span>
                  {moleAnswers && ma === i && <span className="jd-mole">taupe</span>}
                </div>
              ))}
            </div>
            {moleAnswers && ma === null && <p className="hint">La taupe n’a pas répondu.</p>}
            <AnswersRow entry={h} />
            {h.lockOrder.length > 0 && (
              <div className="journal-locks">
                <span>Ordre de verrouillage</span>
                {h.lockOrder.map((id) => (
                  <Avatar key={id} player={players[id]} size={22} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
