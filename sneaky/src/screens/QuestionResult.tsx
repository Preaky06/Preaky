import { Check, FolderOpen, Siren, X } from 'lucide-react';
import { AnswersBoard } from '../components/Answers.tsx';
import { TopBar } from '../components/Chrome.tsx';
import { Dossier } from '../components/Dossier.tsx';
import { ICON } from '../components/icons.tsx';
import { MissionTrack } from '../components/Mission.tsx';
import { ConfirmButton, Countdown, ProgressBar } from '../components/ui.tsx';
import { useGame, useOnce } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { typo } from '../lib/text.ts';
import { vibrate } from '../lib/device.ts';
import { api, toast } from '../net.ts';

const LETTERS = 'ABCD';

export function QuestionResult() {
  const g = useGame();
  const res = g.questionResult!;
  const q = g.question!;
  const total = res.distribution.reduce((a, b) => a + b, 0) || 1;
  const me = g.me;
  const canCall = me && !me.benched && me.emergencyLeft > 0 && !res.isLast;

  useOnce(`${g.round}-${res.index}`, () => {
    if (res.success) sfx.success();
    else sfx.fail();
    vibrate(res.success ? 30 : [50, 30, 50]);
    if (res.intelUnlocked) setTimeout(() => sfx.pop(), 700);
  });

  // La Chouette est prévenue (sur son seul écran) dès que son pouvoir est utilisable.
  useOnce(g.owl?.canPeek ? `${g.round}-owl-ready` : null, () => {
    toast('Ton Œil de nuit est prêt : ouvre ton dossier.', 'good');
    vibrate(30);
  });

  const call = async () => {
    const r = await api.emergency();
    if (!r.ok) toast(r.error ?? 'Impossible', 'bad');
  };

  return (
    <div className="screen result">
      <TopBar />
      <ProgressBar endsAt={g.phaseEndsAt} duration={g.phaseDuration} />
      <MissionTrack />
      <div className="head result-stamp">
        <h2 className="display display-xl">{res.success ? 'Mission réussie' : 'Mission échouée'}</h2>
        <p className="soft">
          {res.majority === null ? 'Pas de majorité claire. ' : <>La majorité a répondu <span className="nowrap"><b className="key">{LETTERS[res.majority]}</b>.</span> </>}
          <span className="nowrap">
            Il fallait <b className="key key-good">{LETTERS[res.correct]}</b>
          </span>
        </p>
      </div>

      {res.intelUnlocked && (
        <div className="notice">
          <FolderOpen {...ICON} />
          <span>
            <strong>Indice débloqué</strong>
            <small>Il sera révélé à la prochaine réunion.</small>
          </span>
        </div>
      )}

      <AnswersBoard results={res.results} picks={res.picks} lockOrder={res.lockOrder} />

      <div className="q-card q-card-sm paper">
        <p className="q-text">{typo(q.text)}</p>
        <div className="tallies">
          {q.options.map((o, i) => {
            const count = res.distribution[i];
            const isCorrect = i === res.correct;
            const mine = res.myAnswer === i;
            return (
              <div key={i} className={`tallyline ${isCorrect ? 'tallyline-good' : mine ? 'tallyline-bad' : ''}`}>
                <span className="tallyline-mark">
                  {isCorrect ? <Check size={16} strokeWidth={2.5} aria-label="Bonne réponse" /> : mine ? <X size={16} strokeWidth={2.5} aria-label="Ta réponse" /> : LETTERS[i]}
                </span>
                <span className="tallyline-text">
                  {typo(o)}
                  {mine && <small> (toi)</small>}
                </span>
                <span className="tallyline-bar">
                  <span style={{ transform: `scaleX(${count / total})` }} />
                </span>
                <span className="tallyline-count">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bottom-bar">
        <Countdown endsAt={g.phaseEndsAt} prefix={res.isLast ? 'Briefing de fin de série dans' : 'Question suivante dans'} />
        {me && (
          <div className="bottom-row">
            <Dossier />
            {canCall ? (
              <ConfirmButton className="btn btn-emergency btn-xl" confirmText="Confirmer la réunion" onConfirm={call}>
                <Siren {...ICON} />
                Réunion d’urgence
              </ConfirmButton>
            ) : (
              <p className="bottom-hint">{res.isLast ? 'Le briefing arrive.' : 'Débattez à voix haute.'}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
