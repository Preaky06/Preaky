import { CircleHelp, Crown, Pause, Play, SkipForward, Square, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { api, useStore } from '../net.ts';
import { useGame } from '../lib/hooks.ts';
import { isMuted, setMuted, sfx, unlockAudio } from '../lib/sound.ts';
import { typo } from '../lib/text.ts';
import { ICON } from './icons.tsx';
import { Avatar, ConfirmButton, Sheet } from './ui.tsx';
import { Rules } from './Rules.tsx';

const PHASE_LABEL: Record<string, string> = {
  roleReveal: 'Rôles secrets',
  question: 'Question',
  questionResult: 'Résultat',
  meeting: 'Réunion',
  vote: 'Vote',
  voteResult: 'Verdict',
  hunt: 'Contre-attaque',
  roundEnd: 'Fin de série',
  gameEnd: 'Débriefing',
};

export function SoundToggle() {
  const [m, setM] = useState(isMuted());
  return (
    <button
      className="icon-btn"
      onClick={() => {
        setMuted(!m);
        setM(!m);
        if (m) {
          unlockAudio();
          sfx.tap();
        }
      }}
      aria-label={m ? 'Activer le son' : 'Couper le son'}
    >
      {m ? <VolumeX {...ICON} /> : <Volume2 {...ICON} />}
    </button>
  );
}

function HostMenu() {
  const g = useGame();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Contrôles du chef">
        <Crown {...ICON} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Contrôles du chef d’opération">
        <div className="host-actions">
          <button
            className="btn btn-ghost"
            onClick={() => {
              api.pause();
              setOpen(false);
            }}
          >
            {g.paused ? <Play {...ICON} /> : <Pause {...ICON} />}
            {g.paused ? 'Reprendre la partie' : 'Mettre en pause'}
          </button>
          <button
            className="btn btn-ghost"
            disabled={g.paused || g.phase === 'gameEnd'}
            onClick={() => {
              api.next();
              setOpen(false);
            }}
          >
            <SkipForward {...ICON} />
            Passer à l’étape suivante
          </button>
          <ConfirmButton
            className="btn btn-danger"
            confirmText="Confirmer : retour au salon"
            onConfirm={() => {
              api.lobby();
              setOpen(false);
            }}
          >
            <Square {...ICON} />
            Arrêter la partie
          </ConfirmButton>
          <p className="hint">Les autres agents voient la partie en pause pendant que tu y es.</p>
        </div>
      </Sheet>
    </>
  );
}

export function TopBar() {
  const g = useGame();
  const [rules, setRules] = useState(false);
  const isHost = g.me && g.hostId === g.me.id;
  const inGame = g.phase !== 'lobby';
  const title =
    g.phase === 'question' && g.mission ? `Question ${g.questionIndex + 1} sur ${g.mission.total}` : (PHASE_LABEL[g.phase] ?? 'Salon');
  return (
    <header className="topbar">
      <div className="topbar-text">
        <span className="topbar-phase">{title}</span>
        <span className="topbar-sub">{inGame && g.round > 0 ? `Série ${g.round} sur ${g.totalRounds}` : `Opération ${g.code}`}</span>
      </div>
      <div className="topbar-right">
        <button className="icon-btn" onClick={() => setRules(true)} aria-label="Règles">
          <CircleHelp {...ICON} />
        </button>
        <SoundToggle />
        {isHost && inGame && <HostMenu />}
      </div>
      <Sheet open={rules} onClose={() => setRules(false)} title="Règles du jeu" paper>
        <Rules />
      </Sheet>
    </header>
  );
}

export function Overlays() {
  const toasts = useStore((s) => s.toasts);
  const reactions = useStore((s) => s.reactions);
  const connection = useStore((s) => s.connection);
  const state = useStore((s) => s.state);
  const players = state?.players ?? [];
  return (
    <>
      {connection !== 'online' && (
        <div className="conn-banner">
          {connection === 'offline' ? 'Connexion perdue, reconnexion en cours…' : 'Connexion au QG…'}
        </div>
      )}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {typo(t.text)}
          </div>
        ))}
      </div>
      <div className="reactions" aria-hidden>
        {reactions.map((r) => {
          const p = players.find((x) => x.id === r.playerId);
          return (
            <div key={r.id} className="reaction" style={{ left: `${r.x}%` }}>
              <span className="reaction-emoji">{r.emoji}</span>
              {p && (
                <span className="reaction-name">
                  <Avatar player={p} size={18} /> {p.name}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {state?.paused && (
        <div className="pause-overlay">
          <div className="pause-card">
            <h2 className="display">Partie en pause</h2>
            <p className="soft">Le chef d’opération reprendra la partie.</p>
            {state.me && state.hostId === state.me.id && (
              <button className="btn btn-primary" onClick={() => api.pause()}>
                <Play {...ICON} />
                Reprendre
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Dernier événement public de la partie. */
export function Ticker() {
  const feed = useGame().feed;
  const last = feed.slice(-1)[0];
  if (!last) return null;
  return (
    <p className={`ticker ticker-${last.tone}`} key={last.id}>
      {typo(last.text)}
    </p>
  );
}
