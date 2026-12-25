import { MoleArt, OwlArt, Pawn } from '../components/Art.tsx';
import { TopBar } from '../components/Chrome.tsx';
import { FingerButton, Folder, useScanner } from '../components/Scanner.tsx';
import { Avatar, Level, ProgressBar } from '../components/ui.tsx';
import { useGame } from '../lib/hooks.ts';
import { sfx } from '../lib/sound.ts';
import { api } from '../net.ts';

export function RoleReveal() {
  const g = useGame();
  const scanner = useScanner();
  const me = g.players.find((p) => p.id === g.me?.id);
  const readyCount = g.players.filter((p) => p.ready).length;
  const role = g.me?.role;
  const stage = g.totalRounds === 1 ? 'Série unique' : g.round === 1 ? 'Échauffement' : g.round === g.totalRounds ? 'Série finale' : 'Ça se corse';

  return (
    <div className="screen reveal">
      <TopBar />
      <ProgressBar endsAt={g.phaseEndsAt} duration={g.phaseDuration} />
      <div className="head">
        <h2 className="display display-tight">Ton dossier secret</h2>
        <p className="soft">Cache ton écran. Une taupe vient d’être désignée au hasard.</p>
        {g.mission && (
          <p className="head-meta">
            {stage}
            <Level value={g.mission.level} />
          </p>
        )}
      </div>

      {!g.me ? (
        <div className="stage">
          <MoleArt width={300} />
          <p className="stage-text">Chacun consulte son dossier</p>
        </div>
      ) : (
        <Folder open={scanner.open} code={`${g.code}-${g.round}`}>
          <div className={`role ${role === 'mole' ? 'role-mole' : role === 'owl' ? 'role-owl' : 'role-agent'}`}>
            <div className="role-scene">
              {role === 'mole' ? <MoleArt width={160} /> : role === 'owl' ? <OwlArt width={114} /> : <Pawn player={me} width={92} />}
            </div>
            <div className="role-body">
              <h3 className="role-title">{role === 'mole' ? 'Tu es la taupe' : role === 'owl' ? 'Tu es la Chouette' : 'Tu es agent'}</h3>
              {role === 'mole' ? (
                <p>
                  La bonne réponse s’affiche en vert. Fais échouer les missions sans te faire démasquer.
                  {g.settings.sabotages ? ' Une fois par série, touche « Gadgets » pendant une question.' : ''}
                </p>
              ) : role === 'owl' ? (
                <p>
                  Une fois par série, ouvre ton dossier et observe un joueur : tu sauras s’il est la taupe. Reste discrète, elle voudra te
                  trouver.
                </p>
              ) : (
                <p>
                  {me?.joinedMidGame ? 'Tu arrives en cours de route. ' : ''}
                  Réponds juste, observe les autres et démasque la taupe avant la fin de la série.
                  {g.mission?.owl ? ' Une Chouette veille parmi vous.' : ''}
                </p>
              )}
            </div>
          </div>
        </Folder>
      )}

      <div className="bottom-bar">
        <div className="ready-row">
          {g.players.map((p) => (
            <Avatar key={p.id} player={p} size={28} dim={!p.ready} done={p.ready} />
          ))}
          <span>
            {readyCount} sur {g.players.length} prêts
          </span>
        </div>
        {g.me && (
          <div className="scan">
            <FingerButton scanner={scanner} />
            {scanner.seen && !scanner.holding && !me?.ready ? (
              <button
                className="btn btn-primary btn-xl"
                onClick={() => {
                  sfx.lock();
                  api.ready();
                }}
              >
                J’ai compris
              </button>
            ) : (
              <p>{scanner.open ? 'Relâche pour refermer' : me?.ready ? 'En attente des autres' : 'Maintiens ton doigt sur l’empreinte pour ouvrir'}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
