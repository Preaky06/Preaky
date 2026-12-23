import { ArrowLeft, ArrowRight, BookOpen, Pencil, Tv } from 'lucide-react';
import { useState } from 'react';
import { AVATARS, NAME_MAX } from '../../shared/constants.ts';
import { HeroArt, Pawn } from '../components/Art.tsx';
import { ICON } from '../components/icons.tsx';
import { Rules } from '../components/Rules.tsx';
import { SoundToggle } from '../components/Chrome.tsx';
import { Sheet } from '../components/ui.tsx';
import { loadProfile, saveProfile } from '../lib/device.ts';
import { sfx, unlockAudio } from '../lib/sound.ts';
import { api, toast, useStore } from '../net.ts';

const initialCode = new URLSearchParams(location.search).get('code')?.toUpperCase().slice(0, 4) ?? '';

export function Home() {
  const [profile, setProfile] = useState(loadProfile);
  const [mode, setMode] = useState<'menu' | 'join' | 'board'>(initialCode ? 'join' : 'menu');
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [rules, setRules] = useState(false);
  const [pick, setPick] = useState(false);
  const online = useStore((s) => s.connection === 'online');

  const update = (p: Partial<typeof profile>) => {
    const next = { ...profile, ...p };
    setProfile(next);
    saveProfile(next);
  };

  const needName = () => {
    if (!profile.name.trim()) {
      toast('Choisis d’abord ton nom de code.', 'bad');
      document.getElementById('codename')?.focus();
      return true;
    }
    return false;
  };

  const create = async () => {
    unlockAudio();
    if (needName()) return;
    setBusy(true);
    const r = await api.create(profile.name.trim(), profile.avatar);
    setBusy(false);
    if (!r.ok) toast(r.error ?? 'Erreur', 'bad');
    else sfx.join();
  };

  const join = async () => {
    unlockAudio();
    if (needName()) return;
    if (code.length !== 4) return toast('Le code fait 4 lettres.', 'bad');
    setBusy(true);
    const r = await api.join(code, profile.name.trim(), profile.avatar);
    setBusy(false);
    if (!r.ok) toast(r.error ?? 'Erreur', 'bad');
    else sfx.join();
  };

  const codeInput = (
    <input
      className="code-input"
      value={code}
      onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
      placeholder="ABCD"
      inputMode="text"
      autoCapitalize="characters"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      maxLength={4}
      aria-label="Code de l’opération"
    />
  );

  return (
    <div className="screen home">
      <div className="home-top">
        <SoundToggle />
      </div>
      <h1 className="hero">
        <HeroArt />
      </h1>
      <p className="hero-tagline">
        Un quiz de culture générale.
        <br />
        L’un de vous connaît les réponses.
      </p>

      <div className="profile">
        <button className="profile-pawn" onClick={() => setPick(true)} aria-label="Changer d’animal">
          <Pawn avatar={profile.avatar} width={56} />
          <span className="profile-edit">
            <Pencil size={12} strokeWidth={2} aria-hidden />
          </span>
        </button>
        <label className="profile-field">
          <span className="label">Ton nom de code</span>
          <input
            id="codename"
            className="input"
            value={profile.name}
            maxLength={NAME_MAX}
            placeholder="Renard"
            onChange={(e) => update({ name: e.target.value })}
            autoComplete="nickname"
          />
        </label>
      </div>

      {mode === 'menu' && (
        <div className="home-actions">
          <button className="btn btn-primary btn-xl" onClick={create} disabled={busy || !online}>
            Créer une opération
          </button>
          <button
            className="btn btn-ghost btn-xl"
            onClick={() => {
              sfx.tap();
              setMode('join');
            }}
          >
            Rejoindre avec un code
          </button>
        </div>
      )}

      {mode === 'menu' && (
        <ol className="howto">
          {[
            ['Créez un salon', 'Les autres rejoignent avec le code ou le QR.'],
            ['Répondez ensemble', 'Débattez à voix haute. La taupe, elle, voit la bonne réponse.'],
            ['Démasquez-la', 'Indices, réunions d’urgence et vote. Une Chouette veille.'],
          ].map(([t, d], i) => (
            <li key={t}>
              <span className="howto-n">{i + 1}</span>
              <span>
                <strong>{t}</strong>
                <small>{d}</small>
              </span>
            </li>
          ))}
        </ol>
      )}

      {mode === 'join' && (
        <div className="card join-card">
          <span className="label">Code de l’opération</span>
          {codeInput}
          <button className="btn btn-primary btn-xl" onClick={join} disabled={busy || !online || code.length !== 4}>
            Infiltrer le salon
            <ArrowRight {...ICON} />
          </button>
          <button className="btn btn-link" onClick={() => setMode('menu')}>
            <ArrowLeft {...ICON} />
            Retour
          </button>
        </div>
      )}

      {mode === 'board' && (
        <div className="card join-card">
          <span className="label">Code à afficher sur la TV</span>
          {codeInput}
          <button className="btn btn-primary btn-xl" disabled={!online || code.length !== 4} onClick={() => api.spectate(code)}>
            <Tv {...ICON} />
            Ouvrir le plateau
          </button>
          <p className="hint">L’écran plateau affiche la partie en grand, sans jamais révéler de secret.</p>
          <button className="btn btn-link" onClick={() => setMode('menu')}>
            <ArrowLeft {...ICON} />
            Retour
          </button>
        </div>
      )}

      <div className="home-links">
        <button className="btn btn-link" onClick={() => setRules(true)}>
          <BookOpen {...ICON} />
          Règles du jeu
        </button>
        <button className="btn btn-link" onClick={() => setMode('board')}>
          <Tv {...ICON} />
          Écran TV
        </button>
      </div>
      <p className="home-foot">
        3 à 12 joueurs, un téléphone chacun
        <br />
        Version {__APP_LABEL__}
      </p>

      <Sheet open={rules} onClose={() => setRules(false)} title="Règles du jeu" paper>
        <Rules />
      </Sheet>
      <Sheet open={pick} onClose={() => setPick(false)} title="Choisis ton pion">
        <div className="pawn-grid">
          {AVATARS.map((_, i) => (
            <button
              key={i}
              className={`pawn-pick ${profile.avatar === i ? 'on' : ''}`}
              onClick={() => {
                sfx.tap();
                update({ avatar: i });
                setPick(false);
              }}
            >
              <Pawn avatar={i} width={56} />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
