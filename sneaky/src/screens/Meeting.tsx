import { Pause, Pointer, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Pawn } from '../components/Art.tsx';
import { ICON } from '../components/icons.tsx';
import { REACTIONS } from '../../shared/constants.ts';
import type { PublicPlayer } from '../../shared/types.ts';
import { TopBar, Ticker } from '../components/Chrome.tsx';
import { Dossier, NotePicker, NoteTag } from '../components/Dossier.tsx';
import { IntelList, Journal } from '../components/Intel.tsx';
import { useRoundScores } from '../components/Answers.tsx';
import { Avatar, Sheet, TimerRing } from '../components/ui.tsx';
import { useCountdown, useGame, useNotes, useOnce, usePlayers } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { vibrate } from '../lib/device.ts';
import { api } from '../net.ts';

type Tab = 'intel' | 'suspects' | 'journal';

function SpeakerBanner() {
  const g = useGame();
  const m = g.meeting!;
  const players = usePlayers();
  const { seconds } = useCountdown(m.speakerEndsAt);
  if (!m.speakerId) {
    if (!g.settings.speakingTurns) return null;
    return <p className="speaker-free">Débat libre jusqu’au vote</p>;
  }
  const sp = players[m.speakerId];
  const mine = m.speakerId === g.me?.id;
  return (
    <div className={`speaker ${mine ? 'speaker-me paper' : ''}`}>
      <Avatar player={sp} size={42} />
      <div className="speaker-body">
        <strong>{mine ? 'À toi de parler' : `${sp?.name} a la parole`}</strong>
        {m.speakerQueue.length > 0 && (
          <span className="speaker-queue">
            Ensuite
            {m.speakerQueue.slice(0, 4).map((id) => (
              <Avatar key={id} player={players[id]} size={20} />
            ))}
          </span>
        )}
      </div>
      <span className="speaker-time">{g.paused ? <Pause size={18} aria-label="En pause" /> : seconds}</span>
      {(mine || g.me?.id === g.hostId) && (
        <button className="btn btn-ghost btn-sm" onClick={() => api.pass()}>
          {mine ? 'J’ai fini' : 'Suivant'}
        </button>
      )}
    </div>
  );
}

function Suspects({ onPick }: { onPick: (p: PublicPlayer) => void }) {
  const g = useGame();
  const m = g.meeting!;
  const [notes] = useNotes(g.code, g.round);
  const scores = useRoundScores(g.history);
  return (
    <div className="suspects">
      {g.players.map((p) => {
        const acc = m.accusations[p.id] ?? [];
        const def = m.defenses[p.id] ?? [];
        const iAccuse = g.me && acc.includes(g.me.id);
        const iDefend = g.me && def.includes(g.me.id);
        const note = notes[p.id];
        return (
          <button
            key={p.id}
            className={`suspect ${p.benched ? 'suspect-benched' : ''} ${p.id === g.me?.id ? 'suspect-me' : ''}`}
            onClick={() => p.id !== g.me?.id && g.me && onPick(p)}
          >
            <Pawn player={p} width={56} />
            <span className="suspect-body">
              <span className="suspect-name">{p.id === g.me?.id ? 'Toi' : p.name}</span>
              {scores[p.id] && (
                <span className="suspect-score">
                  {scores[p.id].good}/{scores[p.id].played} juste{scores[p.id].good > 1 ? 's' : ''}
                </span>
              )}
              {p.benched ? (
                <span className="suspect-tag">innocent·e, écarté·e</span>
              ) : (
                <span className="suspect-counts">
                  <span className={`sc ${iAccuse ? 'sc-mine' : ''}`} title="Soupçons">
                    <Pointer size={14} strokeWidth={2} aria-label="Soupçons" /> {acc.length}
                  </span>
                  <span className={`sc ${iDefend ? 'sc-mine' : ''}`} title="Garants">
                    <ShieldCheck size={14} strokeWidth={2} aria-label="Garants" /> {def.length}
                  </span>
                </span>
              )}
              {note && <NoteTag note={note} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Meeting() {
  const g = useGame();
  const m = g.meeting!;
  const players = usePlayers();
  const [tab, setTab] = useState<Tab>(m.intel.length || m.falsified ? 'intel' : 'suspects');
  const [target, setTarget] = useState<PublicPlayer | null>(null);
  const emergency = m.kind === 'emergency';
  const iSkipped = g.me && m.skipVotes.includes(g.me.id);
  const canSkip = g.me && !g.me.benched;

  useOnce(`${g.round}-${g.questionIndex}-${m.kind}`, () => {
    if (emergency) {
      sfx.siren();
      vibrate([200, 100, 200, 100, 400]);
    } else {
      sfx.reveal();
      vibrate([80, 60, 80]);
    }
  });

  const live = target ? players[target.id] : null;
  const acc = live ? (m.accusations[live.id] ?? []) : [];
  const def = live ? (m.defenses[live.id] ?? []) : [];

  return (
    <div className="screen meeting">
      <TopBar />
      <div className="head head-timer">
        <div>
          <h2 className="display display-xl">{emergency ? 'Réunion d’urgence' : 'Briefing'}</h2>
          <p className="soft">
            {emergency && m.calledBy ? `Convoquée par ${players[m.calledBy]?.name ?? 'un joueur parti'}.` : 'Débattez, accusez, défendez-vous. Puis votez.'}
          </p>
        </div>
        <TimerRing endsAt={g.phaseEndsAt} duration={g.phaseDuration} paused={g.paused} warnAt={10} />
      </div>

      <SpeakerBanner />

      <div className="tabs" role="tablist">
        {(
          [
            ['intel', `Indices${m.intel.length ? ` (${m.intel.length})` : ''}`],
            ['suspects', 'Suspects'],
            ['journal', 'Journal'],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>

      <div className="tab-body">
        {tab === 'intel' && <IntelList intel={m.intel} falsified={m.falsified} archive={m.archive} />}
        {tab === 'suspects' && <Suspects onPick={setTarget} />}
        {tab === 'journal' && <Journal history={g.history} />}
      </div>

      <Ticker />

      {g.me && (
        <div className="bottom-bar">
          <div className="reaction-bar">
            {REACTIONS.map((e) => (
              <button
                key={e}
                onClick={() => {
                  sfx.pop();
                  api.react(e);
                }}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="bottom-row">
            <Dossier />
            <button className={`btn btn-xl ${iSkipped ? 'btn-ghost' : 'btn-primary'}`} disabled={!canSkip} onClick={() => api.skip()}>
              {iSkipped ? 'Annuler' : 'Passer au vote'}
              <small>
                {m.skipVotes.length}/{m.skipNeeded}
              </small>
            </button>
          </div>
        </div>
      )}

      <Sheet open={!!live} onClose={() => setTarget(null)} title={live?.name}>
        {live && (
          <div className="stack">
            <div className="sheet-pawn">
              <Pawn player={live} width={104} />
            </div>
            {live.benched ? (
              <p className="soft">{live.name} a été écarté·e : son innocence est prouvée.</p>
            ) : (
              <div className="row row-fill">
                <button
                  className={`btn btn-danger ${g.me && acc.includes(g.me.id) ? 'armed' : ''}`}
                  onClick={() => {
                    sfx.tap();
                    api.accuse(live.id);
                  }}
                >
                  <Pointer {...ICON} />
                  {g.me && acc.includes(g.me.id) ? 'Retirer' : 'Soupçonner'}
                </button>
                <button
                  className={`btn btn-ghost ${g.me && def.includes(g.me.id) ? 'armed' : ''}`}
                  onClick={() => {
                    sfx.tap();
                    api.defend(live.id);
                  }}
                >
                  <ShieldCheck {...ICON} />
                  {g.me && def.includes(g.me.id) ? 'Retirer' : 'Défendre'}
                </button>
              </div>
            )}
            <span className="label">Mon carnet, privé</span>
            <NotePicker playerId={live.id} />
            {(acc.length > 0 || def.length > 0) && (
              <div className="who">
                {acc.length > 0 && (
                  <p>
                    Soupçonné·e par
                    {acc.map((id) => (
                      <Avatar key={id} player={players[id]} size={24} />
                    ))}
                  </p>
                )}
                {def.length > 0 && (
                  <p>
                    Défendu·e par
                    {def.map((id) => (
                      <Avatar key={id} player={players[id]} size={24} />
                    ))}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
