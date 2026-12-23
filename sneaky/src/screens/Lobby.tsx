import { BookOpen, ChevronRight, Crown, PenLine, Plus, Share2, Timer, Trash2, UserX, VenetianMask } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { AVATARS, CATEGORIES, BANK_CATEGORIES, LIMITS, MAX_PLAYERS, MIN_PLAYERS, MIN_PLAYERS_OWL, NAME_MAX } from '../../shared/constants.ts';
import { gridCols, MoleArt, OwlArt, Pawn } from '../components/Art.tsx';
import { CategoryIcon, ICON } from '../components/icons.tsx';
import type { CategoryId, CustomQuestion, Difficulty, PublicPlayer, Settings } from '../../shared/types.ts';
import { TopBar, Ticker } from '../components/Chrome.tsx';
import { ConfirmButton, SectionTitle, Sheet, Stepper, Toggle } from '../components/ui.tsx';
import { saveProfile } from '../lib/device.ts';
import { useGame } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { api, toast } from '../net.ts';

type Counts = Record<string, Record<string, number>>;

function useJoinUrl(code: string) {
  const [base, setBase] = useState(location.origin);
  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return;
    fetch('/api/info')
      .then((r) => r.json())
      .then((info: { lan: string[] }) => {
        if (info.lan?.[0]) setBase(`${location.protocol}//${info.lan[0]}${location.port ? `:${location.port}` : ''}`);
      })
      .catch(() => {});
  }, []);
  return `${base}/?code=${code}`;
}

function useCategoryCounts() {
  const [counts, setCounts] = useState<Counts | null>(null);
  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then(setCounts)
      .catch(() => {});
  }, []);
  return counts;
}

function availableQuestions(counts: Counts | null, s: Settings, custom: number) {
  if (!counts) return null;
  let n = 0;
  for (const c of s.categories) {
    const d = counts[c];
    if (!d) continue;
    if (s.difficulty === 'easy') n += (d['1'] ?? 0) + (d['2'] ?? 0);
    else if (s.difficulty === 'hard') n += (d['2'] ?? 0) + (d['3'] ?? 0);
    else n += (d['1'] ?? 0) + (d['2'] ?? 0) + (d['3'] ?? 0);
  }
  return n + (s.useCustom ? custom : 0);
}

function QR({ url }: { url: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#211b12', light: '#f1e7cf' } })
      .then(setSvg)
      .catch(() => setSvg(''));
  }, [url]);
  return <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function ProfileEditor({ me, onClose, taken }: { me: PublicPlayer; onClose: () => void; taken: Set<number> }) {
  const [name, setName] = useState(me.name);
  const [avatar, setAvatar] = useState(me.avatar);
  return (
    <div className="stack">
      <input className="input" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} />
      <div className="pawn-grid">
        {AVATARS.map((_, i) => (
          <button key={i} className={`pawn-pick ${avatar === i ? 'on' : ''}`} disabled={taken.has(i)} onClick={() => setAvatar(i)}>
            <Pawn avatar={i} width={56} />
          </button>
        ))}
      </div>
      <button
        className="btn btn-primary"
        onClick={() => {
          api.profile(name, avatar);
          saveProfile({ name, avatar });
          onClose();
        }}
      >
        Enregistrer
      </button>
    </div>
  );
}

const CUSTOM_KEY = 'taupe:custom';
function loadCustom(): CustomQuestion[] {
  try {
    const v = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function CustomEditor({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<CustomQuestion[]>(loadCustom);
  const [q, setQ] = useState('');
  const [a, setA] = useState(['', '', '', '']);
  const [io, setIo] = useState(false);
  const [raw, setRaw] = useState('');

  const add = () => {
    const answers = a.map((x) => x.trim()) as CustomQuestion['answers'];
    if (!q.trim() || answers.some((x) => !x)) return toast('Remplis la question et les 4 réponses.', 'bad');
    if (new Set(answers.map((x) => x.toLowerCase())).size < 4) return toast('Les 4 réponses doivent être différentes.', 'bad');
    setList([...list, { q: q.trim(), answers }]);
    setQ('');
    setA(['', '', '', '']);
    sfx.pop();
  };

  const save = async (next = list) => {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
    const r = await api.custom(next);
    if (r.ok) {
      toast(`${r.count} question${(r.count ?? 0) > 1 ? 's' : ''} maison chargée${(r.count ?? 0) > 1 ? 's' : ''}.`, 'good');
      onClose();
    } else toast(r.error ?? 'Erreur', 'bad');
  };

  return (
    <div className="stack">
      <p className="hint">
        Ajoute des questions sur votre groupe (« Qui a déjà raté son train pour Nice ? »…). Elles seront mélangées aux autres. Écris la{' '}
        <strong>bonne réponse en premier</strong> : l’ordre sera mélangé en jeu.
      </p>
      <input className="input" placeholder="Question" value={q} maxLength={160} onChange={(e) => setQ(e.target.value)} />
      {a.map((v, i) => (
        <input
          key={i}
          className={`input ${i === 0 ? 'input-good' : ''}`}
          placeholder={i === 0 ? 'Bonne réponse' : `Mauvaise réponse ${i}`}
          value={v}
          maxLength={70}
          onChange={(e) => setA(a.map((x, j) => (j === i ? e.target.value : x)))}
        />
      ))}
      <button className="btn btn-ghost" onClick={add}>
        <Plus {...ICON} />
        Ajouter la question
      </button>
      {list.length > 0 && (
        <ol className="custom-list">
          {list.map((c, i) => (
            <li key={i}>
              <span>
                <strong>{c.q}</strong>
                <small>{c.answers[0]}</small>
              </span>
              <button className="icon-btn" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label="Supprimer">
                <Trash2 {...ICON} />
              </button>
            </li>
          ))}
        </ol>
      )}
      <button className="btn btn-link" onClick={() => setIo(!io)}>
        {io ? 'Masquer' : 'Importer / exporter (JSON)'}
      </button>
      {io && (
        <div className="stack">
          <textarea className="input textarea" rows={4} value={raw} placeholder='[{"q":"…","answers":["bonne","x","y","z"]}]' onChange={(e) => setRaw(e.target.value)} />
          <div className="row">
            <button
              className="btn btn-ghost"
              onClick={() => {
                try {
                  const v = JSON.parse(raw);
                  if (!Array.isArray(v)) throw new Error();
                  setList(v.filter((x) => x && typeof x.q === 'string' && Array.isArray(x.answers) && x.answers.length === 4));
                  toast('Import réussi.', 'good');
                } catch {
                  toast('JSON invalide.', 'bad');
                }
              }}
            >
              Importer
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setRaw(JSON.stringify(list));
                void navigator.clipboard?.writeText(JSON.stringify(list)).then(() => toast('Copié.', 'good'));
              }}
            >
              Exporter
            </button>
          </div>
        </div>
      )}
      <button className="btn btn-primary" onClick={() => save()}>
        Enregistrer ({list.length})
      </button>
    </div>
  );
}

function SettingsPanel({ s, editable, customCount }: { s: Settings; editable: boolean; customCount: number }) {
  const [customOpen, setCustomOpen] = useState(false);
  const counts = useCategoryCounts();
  const set = (patch: Partial<Settings>) => api.settings(patch);
  const need = s.rounds * s.questionsPerRound;
  const have = availableQuestions(counts, s, customCount);
  const toggleCat = (id: CategoryId) => {
    sfx.tap();
    const has = s.categories.includes(id);
    set({ categories: has ? s.categories.filter((c) => c !== id) : [...s.categories, id] });
  };
  const minutes = Math.round((s.rounds * (s.questionsPerRound * (s.questionTime + 8) + s.meetingTime + s.voteTime + 45)) / 60);

  if (!editable) {
    return (
      <div className="card">
        <dl className="summary">
          <div>
            <dt>Séries</dt>
            <dd>{s.rounds}</dd>
          </div>
          <div>
            <dt>Questions par série</dt>
            <dd>{s.questionsPerRound}</dd>
          </div>
          <div>
            <dt>Temps par question</dt>
            <dd>{s.questionTime} s</dd>
          </div>
          <div>
            <dt>Durée des réunions</dt>
            <dd>{Math.round((s.meetingTime / 60) * 10) / 10} min</dd>
          </div>
          <div>
            <dt>Réunions d’urgence par joueur</dt>
            <dd>{s.emergencyPerPlayer}</dd>
          </div>
          <div>
            <dt>Gadgets de la taupe</dt>
            <dd>{s.sabotages ? 'oui' : 'non'}</dd>
          </div>
          <div>
            <dt>Tour de parole</dt>
            <dd>{s.speakingTurns ? 'oui' : 'non'}</dd>
          </div>
          <div>
            <dt>Réponse de chacun</dt>
            <dd>{s.revealAnswers === 'full' ? 'visible' : 'juste ou faux'}</dd>
          </div>
          <div>
            <dt>Durée de la partie</dt>
            <dd>≈ {minutes} min</dd>
          </div>
        </dl>
        <p className="hint">
          {CATEGORIES.filter((c) => s.categories.includes(c.id))
            .map((c) => c.label)
            .join(', ')}
          {s.useCustom && customCount > 0 ? `, ${customCount} questions maison` : ''}
        </p>
      </div>
    );
  }

  return (
    <div className="settings-groups">
      <SettingsGroup icon={<Timer {...ICON} />} title="Rythme" summary={`${s.rounds} séries de ${s.questionsPerRound} questions, ≈\u00a0${minutes}\u00a0min`}>
        <Stepper label="Séries" value={s.rounds} min={LIMITS.rounds[0]} max={LIMITS.rounds[1]} onChange={(v) => set({ rounds: v })} />
        <Stepper
          label="Questions par série"
          value={s.questionsPerRound}
          min={LIMITS.questionsPerRound[0]}
          max={LIMITS.questionsPerRound[1]}
          onChange={(v) => set({ questionsPerRound: v })}
        />
        <Stepper label="Temps par question" value={s.questionTime} min={LIMITS.questionTime[0]} max={LIMITS.questionTime[1]} step={5} unit="s" onChange={(v) => set({ questionTime: v })} />
        <Stepper label="Durée des réunions" value={s.meetingTime} min={LIMITS.meetingTime[0]} max={LIMITS.meetingTime[1]} step={15} unit="s" onChange={(v) => set({ meetingTime: v })} />
        <Stepper label="Durée du vote" value={s.voteTime} min={LIMITS.voteTime[0]} max={LIMITS.voteTime[1]} step={5} unit="s" onChange={(v) => set({ voteTime: v })} />
      </SettingsGroup>

      <SettingsGroup
        icon={<VenetianMask {...ICON} />}
        title="Rôles et règles"
        summary={[s.owl ? 'Chouette' : null, s.sabotages ? 'gadgets' : null, s.speakingTurns ? 'tour de parole' : null].filter(Boolean).join(', ') || 'Règles de base'}
      >
        <Toggle label="La Chouette" hint="Dès 4 joueurs : une agente secrète peut observer un joueur par série" value={s.owl} onChange={(v) => set({ owl: v })} />
        <Toggle label="Gadgets de la taupe" hint="Brouillage, coupe-chrono ou faux indice : un au choix par série" value={s.sabotages} onChange={(v) => set({ sabotages: v })} />
        <Toggle label="Tour de parole" hint="Chacun son tour pour se défendre" value={s.speakingTurns} onChange={(v) => set({ speakingTurns: v })} />
        {s.speakingTurns && (
          <Stepper label="Temps de parole" value={s.speakingTime} min={LIMITS.speakingTime[0]} max={LIMITS.speakingTime[1]} step={5} unit="s" onChange={(v) => set({ speakingTime: v })} />
        )}
        <Toggle
          label="Montrer la réponse de chacun"
          hint={s.revealAnswers === 'full' ? 'Après chaque question : la lettre choisie et juste/faux' : 'Après chaque question : seulement juste/faux (plus de bluff)'}
          value={s.revealAnswers === 'full'}
          onChange={(v) => set({ revealAnswers: v ? 'full' : 'correctness' })}
        />
        <Stepper
          label="Réunions d’urgence"
          value={s.emergencyPerPlayer}
          min={LIMITS.emergencyPerPlayer[0]}
          max={LIMITS.emergencyPerPlayer[1]}
          onChange={(v) => set({ emergencyPerPlayer: v })}
        />
      </SettingsGroup>

      <SettingsGroup
        icon={<BookOpen {...ICON} />}
        title="Questions"
        summary={`${s.categories.length} catégories, niveau ${{ easy: 'détente', mixed: 'mixte', hard: 'expert' }[s.difficulty]}${customCount ? `, ${customCount} maison` : ''}`}
      >
        <div className="segmented" role="radiogroup" aria-label="Difficulté">
          {(
            [
              ['easy', 'Détente'],
              ['mixed', 'Mixte'],
              ['hard', 'Expert'],
            ] as [Difficulty, string][]
          ).map(([d, label]) => (
            <button key={d} className={s.difficulty === d ? 'on' : ''} onClick={() => set({ difficulty: d })} role="radio" aria-checked={s.difficulty === d}>
              {label}
            </button>
          ))}
        </div>
        <p className="hint">Les questions se corsent au fil des séries, quel que soit le niveau choisi.</p>
        <div className="cat-head">
          <span className="label">Catégories</span>
          <span className="row">
            <button className="btn btn-link btn-sm" onClick={() => set({ categories: [...BANK_CATEGORIES] })}>
              Toutes
            </button>
            <button className="btn btn-link btn-sm" onClick={() => set({ categories: [] })}>
              Aucune
            </button>
          </span>
        </div>
        <div className="chips">
          {CATEGORIES.filter((c) => c.id !== 'perso').map((c) => {
            const on = s.categories.includes(c.id);
            return (
              <button
                key={c.id}
                className={`chip ${on ? 'chip-on' : ''}`}
                aria-pressed={on}
                onClick={() => toggleCat(c.id)}
              >
                <CategoryIcon id={c.id} />
                {c.label}
              </button>
            );
          })}
        </div>
        <Toggle label={`Questions maison (${customCount})`} hint="Vos propres questions, mélangées aux autres" value={s.useCustom} onChange={(v) => set({ useCustom: v })} />
        <button className="btn btn-ghost" onClick={() => setCustomOpen(true)}>
          <PenLine {...ICON} />
          Écrire des questions maison
        </button>
      </SettingsGroup>

      <p className={`hint center ${have !== null && have < need ? 'bad' : ''}`}>
        {have === null ? '' : `${have} questions disponibles pour ${need} nécessaires`}
      </p>
      <Sheet open={customOpen} onClose={() => setCustomOpen(false)} title="Questions maison">
        <CustomEditor onClose={() => setCustomOpen(false)} />
      </Sheet>
    </div>
  );
}

function SettingsGroup({ icon, title, summary, children }: { icon: ReactNode; title: string; summary: string; children: ReactNode }) {
  return (
    <details className="sgroup">
      <summary>
        <span className="sgroup-icon">{icon}</span>
        <span className="sgroup-text">
          <strong>{title}</strong>
          <small>{summary}</small>
        </span>
        <ChevronRight className="sgroup-chevron" {...ICON} />
      </summary>
      <div className="sgroup-body">{children}</div>
    </details>
  );
}

/** Les rôles de la prochaine série, visibles par tous dans le salon. */
function RolesStrip({ connected, owl }: { connected: number; owl: boolean }) {
  const owlOn = owl && connected >= MIN_PLAYERS_OWL;
  const agents = connected - 1 - (owlOn ? 1 : 0);
  return (
    <div className="roles-strip" style={{ gridTemplateColumns: `repeat(${owl ? 3 : 2}, minmax(0, 1fr))` }}>
      <div className="role-pill">
        <MoleArt width={76} />
        <strong>1 taupe</strong>
        <small>voit les réponses</small>
      </div>
      {owl && (
        <div className={`role-pill ${owlOn ? '' : 'role-pill-off'}`}>
          <OwlArt width={60} />
          <strong>{owlOn ? '1 chouette' : 'Chouette'}</strong>
          <small>{owlOn ? 'observe en secret' : `dès ${MIN_PLAYERS_OWL} joueurs`}</small>
        </div>
      )}
      <div className="role-pill">
        <Pawn avatar={2} width={50} empty />
        <strong>{connected < MIN_PLAYERS ? 'Agents' : `${agents} agent${agents > 1 ? 's' : ''}`}</strong>
        <small>{connected < MIN_PLAYERS ? 'tous les autres' : agents > 1 ? 'cherchent la taupe' : 'cherche la taupe'}</small>
      </div>
    </div>
  );
}

export function Lobby() {
  const g = useGame();
  const url = useJoinUrl(g.code);
  const [qr, setQr] = useState(false);
  const [target, setTarget] = useState<PublicPlayer | null>(null);
  const [starting, setStarting] = useState(false);
  const isHost = g.me?.id === g.hostId;
  const connected = g.players.filter((p) => p.connected).length;
  const me = useMemo(() => g.players.find((p) => p.id === g.me?.id), [g.players, g.me]);
  const host = g.players.find((p) => p.id === g.hostId);
  const slots = Math.max(MIN_PLAYERS, g.players.length);

  const share = async () => {
    sfx.tap();
    const text = `Rejoins l’opération ${g.code} sur Sneaky`;
    try {
      if (navigator.share) await navigator.share({ title: 'Sneaky', text, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Lien copié.', 'good');
      }
    } catch {
      /* partage annulé */
    }
  };

  const start = async () => {
    setStarting(true);
    const r = await api.start();
    setStarting(false);
    if (!r.ok) toast(r.error ?? 'Impossible de lancer.', 'bad');
  };

  return (
    <div className="screen lobby">
      <TopBar />
      <div className="code-card paper">
        <div className="code-main">
          <span className="label">Code du salon</span>
          <div className="code-letters">{g.code}</div>
          <span className="code-url">{url.replace(/^https?:\/\//, '')}</span>
        </div>
        <button className="code-qr" onClick={() => setQr(true)} aria-label="Agrandir le QR code">
          <QR url={url} />
          <span className="code-qr-zoom">Agrandir</span>
        </button>
      </div>
      <button className="btn btn-ghost code-share" onClick={share}>
        <Share2 {...ICON} />
        Inviter des joueurs
      </button>

      <SectionTitle right={`${g.players.length} sur ${MAX_PLAYERS}`}>Autour de la table</SectionTitle>
      <div className="agents-grid" style={{ '--cols': gridCols(slots, true) } as CSSProperties}>
        {g.players.map((p) => (
          <button
            key={p.id}
            className="agent-card"
            onClick={() => {
              if (p.id === g.me?.id || (isHost && p.id !== g.me?.id)) setTarget(p);
            }}
          >
            <Pawn player={p} width={72} badge={p.isHost ? <Crown size={14} strokeWidth={2} aria-label="Chef d’opération" /> : undefined} />
            <span className="agent-name">{p.name}</span>
            {(p.id === g.me?.id || !p.connected) && <span className="agent-sub">{p.connected ? 'toi' : 'hors ligne'}</span>}
          </button>
        ))}
        {Array.from({ length: slots - g.players.length }).map((_, i) => (
          <div key={`e${i}`} className="agent-card agent-empty">
            <Pawn width={72} empty />
            <span className="agent-sub">en attente</span>
          </div>
        ))}
      </div>

      <div className="roles-block">
        <SectionTitle>Rôles de la série</SectionTitle>
        <RolesStrip connected={connected} owl={g.settings.owl} />
      </div>

      <SectionTitle right={isHost ? undefined : `réglée par ${host?.name ?? 'le chef'}`}>La partie</SectionTitle>
      <SettingsPanel s={g.settings} editable={isHost} customCount={g.customCount} />

      <Ticker />

      <div className="bottom-bar">
        {isHost ? (
          <button className="btn btn-primary btn-xl" onClick={start} disabled={starting || connected < MIN_PLAYERS}>
            {connected < MIN_PLAYERS ? `Il manque ${MIN_PLAYERS - connected} joueur${MIN_PLAYERS - connected > 1 ? 's' : ''}` : 'Lancer l’opération'}
          </button>
        ) : (
          <p className="waiting">{host?.name ?? 'Le chef'} lancera la partie.</p>
        )}
        <ConfirmButton className="btn btn-link btn-sm" confirmText="Confirmer : quitter" onConfirm={() => api.leave()}>
          Quitter le salon
        </ConfirmButton>
      </div>

      <Sheet open={qr} onClose={() => setQr(false)} title="Scanner pour rejoindre" paper>
        <QR url={url} />
        <p className="qr-code">{g.code}</p>
      </Sheet>

      <Sheet open={!!target} onClose={() => setTarget(null)} title={target?.id === g.me?.id ? 'Ton profil' : target?.name}>
        {target && target.id === g.me?.id && me && (
          <ProfileEditor me={me} onClose={() => setTarget(null)} taken={new Set(g.players.filter((p) => p.id !== me.id).map((p) => p.avatar))} />
        )}
        {target && target.id !== g.me?.id && isHost && (
          <div className="host-actions">
            <button
              className="btn btn-ghost"
              onClick={() => {
                api.transfer(target.id);
                setTarget(null);
              }}
            >
              <Crown {...ICON} />
              Nommer chef d’opération
            </button>
            <ConfirmButton
              className="btn btn-danger"
              confirmText={`Confirmer l’exclusion de ${target.name}`}
              onConfirm={() => {
                api.kick(target.id);
                setTarget(null);
              }}
            >
              <UserX {...ICON} />
              Exclure du salon
            </ConfirmButton>
          </div>
        )}
      </Sheet>
    </div>
  );
}
