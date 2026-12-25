import { Check, FolderOpen, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SABOTAGES } from '../../shared/constants.ts';
import type { SabotageKind } from '../../shared/types.ts';
import { api, toast } from '../net.ts';
import { useGame, useNotes, usePlayers } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { typo } from '../lib/text.ts';
import { vibrate, type Note } from '../lib/device.ts';
import { ICON, SabotageIcon } from './icons.tsx';
import { Avatar, Sheet } from './ui.tsx';

const NOTE_LABEL: Record<Note, string> = { trust: 'Confiance', doubt: 'Doute', suspect: 'Suspect' };

/** Note privée du carnet : une pastille et un mot. */
export function NoteTag({ note }: { note: Note }) {
  return <span className={`note-tag note-${note}`}>{NOTE_LABEL[note]}</span>;
}

export function NotePicker({ playerId }: { playerId: string }) {
  const g = useGame();
  const [notes, setNote] = useNotes(g.code, g.round);
  const cur = notes[playerId];
  return (
    <div className="note-picker">
      {(Object.keys(NOTE_LABEL) as Note[]).map((n) => (
        <button
          key={n}
          className={`note-btn note-${n} ${cur === n ? 'on' : ''}`}
          aria-pressed={cur === n}
          onClick={() => {
            sfx.tap();
            setNote(playerId, cur === n ? null : n);
          }}
        >
          {NOTE_LABEL[n]}
        </button>
      ))}
    </div>
  );
}

function Carnet() {
  const g = useGame();
  const [notes, setNote] = useNotes(g.code, g.round);
  const others = g.players.filter((p) => p.id !== g.me?.id);
  const cycle: (Note | null)[] = [null, 'trust', 'doubt', 'suspect'];
  return (
    <div className="carnet">
      {others.map((p) => {
        const n = notes[p.id] ?? null;
        return (
          <button
            key={p.id}
            className="carnet-item"
            onClick={() => {
              sfx.tap();
              setNote(p.id, cycle[(cycle.indexOf(n) + 1) % cycle.length]);
            }}
          >
            <Avatar player={p} size={30} />
            <span className="carnet-name">{p.name}</span>
            {n ? <NoteTag note={n} /> : <span className="note-tag">à noter</span>}
          </button>
        );
      })}
    </div>
  );
}

/** « Œil de nuit » : le pouvoir de la Chouette, verrouillé pour les autres. */
function OwlEye() {
  const g = useGame();
  const players = usePlayers();
  const [busy, setBusy] = useState(false);
  const owl = g.owl;
  if (!owl) {
    return (
      <div className="gadget gadget-locked owl-locked" aria-hidden>
        <Lock {...ICON} />
        <span className="gadget-body">
          <strong>Œil de nuit</strong>
          <small>Réservé à la Chouette, qui joue cette série en secret.</small>
        </span>
      </div>
    );
  }
  if (owl.result) {
    const t = players[owl.result.targetId];
    return (
      <div className="owl-result">
        <Avatar player={t} size={40} />
        <span>
          <strong>{t?.name ?? '???'}</strong> {owl.result.isMole ? 'EST la taupe.' : 'n’est PAS la taupe.'}
          <small>Toi seule le sais. Reste discrète.</small>
        </span>
      </div>
    );
  }
  const peek = async (id: string) => {
    if (busy) return;
    setBusy(true);
    const r = await api.owlPeek(id);
    setBusy(false);
    if (!r.ok) return toast(r.error ?? 'Impossible.', 'bad');
    sfx.reveal();
    vibrate([30, 40, 30]);
  };
  return (
    <div className="owl-eye">
      <p className="paper-text">
        {owl.canPeek ? 'Choisis un joueur : tu sauras s’il est la taupe. Une seule fois par série.' : 'Ton œil s’ouvre après la première question.'}
      </p>
      <div className="owl-targets">
        {g.players
          .filter((p) => p.id !== g.me?.id)
          .map((p) => (
            <button key={p.id} className="owl-target" disabled={!owl.canPeek || busy} onClick={() => peek(p.id)}>
              <Avatar player={p} size={30} />
              <span>{p.name}</span>
            </button>
          ))}
      </div>
    </div>
  );
}

/** Bouton « Dossier » : même apparence pour tout le monde, contenu différent pour la taupe et la Chouette. */
export function Dossier() {
  const g = useGame();
  const [open, setOpen] = useState(false);
  const mole = g.me?.role === 'mole';
  const q = g.question;

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(false), 20000);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [g.phase, g.questionIndex]);

  if (!g.me) return null;

  const fire = async (kind: SabotageKind) => {
    // Même son et même bandeau que pour tout le monde : autour de la table, rien ne doit désigner la taupe.
    sfx.tap();
    const r = await api.sabotage(kind);
    if (!r.ok) return toast(r.error ?? 'Impossible.');
    setOpen(false);
    toast(
      r.when === 'now'
        ? 'C’est lancé : effet dans quelques secondes.'
        : r.when === 'meeting'
          ? 'C’est prêt pour la prochaine réunion.'
          : `C’est prêt pour la question ${g.questionIndex + 2}.`,
    );
  };
  // Seulement pendant une question : ailleurs, ce mot trahirait la taupe alors qu'aucune réponse verte n'est affichée.
  const armed = mole && g.phase === 'question' && !!g.mole?.available.length;

  return (
    <>
      <button
        className={`dossier-fab ${armed ? 'dossier-armed' : ''}`}
        onClick={() => {
          sfx.tap();
          setOpen(true);
        }}
      >
        <FolderOpen {...ICON} />
        <span>{armed ? 'Gadgets' : 'Dossier'}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Ton dossier" paper>
        <div className="dossier">
          <div className="paper-head">
            <h3>Bonne réponse</h3>
          </div>
          {/* Même encadré pour tout le monde : de loin, impossible de distinguer la taupe. */}
          {mole && q && q.correct !== null && g.phase === 'question' ? (
            <div className="intel-answer">
              <span className="intel-answer-letter">{'ABCD'[q.correct]}</span>
              <span className="intel-answer-text">{typo(q.options[q.correct])}</span>
            </div>
          ) : (
            <div className="intel-answer intel-answer-empty">
              <span className="intel-answer-letter">?</span>
              <span className="intel-answer-text">
                {mole ? 'La réponse s’affichera ici pendant chaque question.' : 'Aucune réponse transmise. Fie-toi à ta culture et à ton flair.'}
              </span>
            </div>
          )}

          <div className="paper-head">
            <h3>Gadgets</h3>
            <small>un au choix par série</small>
          </div>
          {mole && g.mole && g.settings.sabotages ? (
            <div className="gadgets">
              {(Object.keys(SABOTAGES) as SabotageKind[]).map((k) => {
                const s = SABOTAGES[k];
                const { chosen, pending, queued, available, blocked } = g.mole!;
                const usable = available.includes(k);
                const waiting = queued.includes(k) || pending === k;
                return (
                  <button key={k} className={`gadget ${waiting ? 'gadget-queued' : ''}`} disabled={!usable} onClick={() => fire(k)}>
                    {chosen === k ? <Check {...ICON} /> : <SabotageIcon kind={k} />}
                    <span className="gadget-body">
                      <strong>{s.label}</strong>
                      <small>
                        {pending === k
                          ? 'Effet dans quelques secondes'
                          : waiting
                            ? k === 'falsify'
                              ? 'Prêt pour la prochaine réunion'
                              : `Prêt pour la question ${g.questionIndex + 2}`
                            : chosen === k
                              ? 'Utilisé'
                              : chosen
                                ? 'Un seul gadget par série'
                                : (blocked[k] ?? s.short)}
                      </small>
                    </span>
                    {usable && <span className="gadget-use">Utiliser</span>}
                  </button>
                );
              })}
              {!g.mole.chosen && g.mole.available.length > 0 && (
                <p className="paper-text gadget-when">
                  {g.phase === 'question'
                    ? 'Brouillage et coupe-chrono frappent quelques secondes après, le temps de refermer ton dossier.'
                    : 'Brouillage et coupe-chrono frapperont à la prochaine question.'}
                </p>
              )}
            </div>
          ) : (
            // Agents (ou partie sans gadgets) : des emplacements verrouillés, pour que le dossier ait la même allure que celui de la taupe.
            <div className="gadgets">
              {(Object.keys(SABOTAGES) as SabotageKind[]).map((k) => (
                <div key={k} className="gadget gadget-locked" aria-hidden>
                  <Lock {...ICON} />
                  <span className="gadget-body">
                    <strong>{SABOTAGES[k].label}</strong>
                    <small>{mole ? 'Gadgets désactivés pour cette partie.' : 'Réservé à la taupe.'}</small>
                  </span>
                </div>
              ))}
            </div>
          )}

          {g.mission?.owl && (
            <>
              <div className="paper-head">
                <h3>Œil de nuit</h3>
                <small>un regard par série</small>
              </div>
              <OwlEye />
            </>
          )}

          <div className="paper-head">
            <h3>Carnet de suspicion</h3>
            <small>visible de toi seul</small>
          </div>
          <Carnet />
        </div>
      </Sheet>
    </>
  );
}
