import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Room } from '../server/game.ts';
import { BANK } from '../server/questions/bank.ts';
import { buildRounds } from '../server/questions/select.ts';
import { DEFAULT_SETTINGS } from '../shared/constants.ts';
import type { ClientState } from '../shared/types.ts';

function makeRoom(n = 5) {
  const reactions: string[] = [];
  const room = new Room('TEST', {
    onChange: () => {},
    onReaction: (_r, _p, e) => reactions.push(e),
    onKick: () => {},
  });
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const p = room.addPlayer(`Agent${i}`, i);
    if (typeof p === 'string') throw new Error(p);
    room.attach(p, `sock-${i}`);
    ids.push(p.id);
  }
  return { room, ids, reactions };
}

const tick = (ms: number) => vi.advanceTimersByTime(ms);

describe('pions', () => {
  const colorsOf = (room: Room, id: string) => room.viewFor(id).players.map((p) => p.color);

  it('donne une couleur différente à chacun des 12 joueurs', () => {
    const room = new Room('TEST', { onChange: () => {}, onReaction: () => {}, onKick: () => {} });
    // Les animaux 0 et 12, 1 et 13… partagent la même couleur de départ.
    const ids = Array.from({ length: 12 }, (_, i) => {
      const p = room.addPlayer(`Agent${i}`, i % 2 ? 12 + (i >> 1) : i >> 1);
      if (typeof p === 'string') throw new Error(p);
      return p.id;
    });
    expect(new Set(colorsOf(room, ids[0])).size).toBe(12);
  });

  it('garde des couleurs distinctes quand un joueur change d’animal', () => {
    const { room, ids } = makeRoom(4);
    room.updateProfile(ids[3], 'Agent3', 12);
    const colors = colorsOf(room, ids[0]);
    expect(new Set(colors).size).toBe(4);
    room.updateProfile(ids[3], 'Nouveau nom', 12);
    expect(colorsOf(room, ids[0])).toEqual(colors);
  });
});

describe('banque de questions', () => {
  it('contient des questions valides et uniques', () => {
    expect(BANK.length).toBeGreaterThanOrEqual(360);
    const texts = new Set<string>();
    for (const q of BANK) {
      expect(q.text.length).toBeGreaterThan(8);
      expect(new Set(q.answers.map((a) => a.toLowerCase())).size).toBe(4);
      expect(texts.has(q.text)).toBe(false);
      texts.add(q.text);
    }
  });

  it('construit des séries sans doublon et mélange les réponses', () => {
    const used = new Set<string>();
    const rounds = buildRounds({ ...DEFAULT_SETTINGS, rounds: 8, questionsPerRound: 10 }, [], used)!;
    expect(rounds).toHaveLength(8);
    const ids = rounds.flat().map((q) => q.id);
    expect(new Set(ids).size).toBe(80);
    for (const q of rounds.flat()) {
      const src = BANK.find((b) => b.id === q.id)!;
      expect(q.options[q.correct]).toBe(src.answers[0]);
    }
  });

  it('intègre les questions maison', () => {
    const custom = [{ q: 'Quel est le plat préféré de Léa ?', answers: ['Les lasagnes', 'Les sushis', 'Le couscous', 'La raclette'] as [string, string, string, string] }];
    const rounds = buildRounds({ ...DEFAULT_SETTINGS, rounds: 1, questionsPerRound: 3 }, custom, new Set())!;
    expect(rounds.flat().some((q) => q.category === 'perso')).toBe(true);
  });

  it('refuse des réglages impossibles', () => {
    const r = buildRounds({ ...DEFAULT_SETTINGS, categories: ['sport'], rounds: 8, questionsPerRound: 10 }, [], new Set());
    expect(r).toBeNull();
  });
});

describe('déroulé de partie', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refuse de lancer avec moins de 3 agents', () => {
    const { room } = makeRoom(2);
    expect(room.start()).toMatch(/au moins 3/);
  });

  it('ne révèle la bonne réponse qu’à la taupe pendant la question', () => {
    const { room, ids } = makeRoom(5);
    room.updateSettings({ rounds: 1, questionsPerRound: 3 });
    expect(room.start()).toBeNull();
    expect(room.phase).toBe('roleReveal');
    const moleId = room.round!.moleId!;
    ids.forEach((id) => room.setReady(id));
    tick(2000);
    expect(room.phase).toBe('question');
    for (const id of ids) {
      const v: ClientState = room.viewFor(id);
      expect(v.me!.role).toBe(id === moleId ? 'mole' : id === room.round!.owlId ? 'owl' : 'agent');
      if (id === moleId) {
        expect(v.question!.correct).not.toBeNull();
        expect(v.mole).not.toBeNull();
      } else {
        expect(v.question!.correct).toBeNull();
        expect(v.mole).toBeNull();
        expect(JSON.stringify(v)).not.toContain(moleId === id ? '' : `"role":"mole"`);
      }
    }
    const spectator = room.viewFor(null);
    expect(spectator.question!.correct).toBeNull();
    expect(spectator.me).toBeNull();
  });

  it('joue une partie complète et les scores restent cohérents', () => {
    const { room, ids } = makeRoom(6);
    room.updateSettings({ rounds: 3, questionsPerRound: 4 });
    expect(room.start()).toBeNull();
    let guard = 0;
    while (room.phase !== 'gameEnd' && guard++ < 500) {
      const r = room.round!;
      switch (room.phase) {
        case 'roleReveal':
          ids.forEach((id) => room.setReady(id));
          tick(1500);
          break;
        case 'question': {
          const q = r.questions[r.qIndex];
          ids.forEach((id, i) => {
            const opt = id === r.moleId ? (q.correct + 1) % 4 : i % 3 === 0 ? (q.correct + 2) % 4 : q.correct;
            room.select(id, r.qIndex, opt);
            room.lock(id, r.qIndex);
          });
          tick(1500);
          break;
        }
        case 'questionResult':
          tick(11_000);
          break;
        case 'meeting':
          ids.forEach((id) => room.skipMeeting(id));
          tick(1500);
          break;
        case 'vote':
          ids.forEach((id) => {
            const target = id === r.moleId ? ids.find((x) => x !== id)! : r.moleId!;
            room.castVote(id, target);
          });
          tick(1500);
          break;
        case 'voteResult':
          tick(11000);
          break;
        case 'hunt':
          tick(26_000);
          tick(9_000);
          break;
        case 'roundEnd': {
          const v = room.viewFor(ids[0]);
          expect(v.roundEnd!.outcome).toBe('caught');
          ids.forEach((id) => room.setReady(id));
          tick(1500);
          break;
        }
        default:
          throw new Error(`phase inattendue ${room.phase}`);
      }
    }
    expect(room.phase).toBe('gameEnd');
    const end = room.viewFor(ids[0]).gameEnd!;
    expect(end.ranking).toHaveLength(6);
    expect(end.rounds).toHaveLength(3);
    expect(end.awards.length).toBeGreaterThan(0);
    // Chaque agent a voté contre la taupe à chaque série → +200 et +100 d'équipe par série au minimum.
    for (const p of room.players.values()) {
      expect(p.score).toBe(p.shownScore);
    }
    room.backToLobby();
    expect(room.phase).toBe('lobby');
  });

  it('résout les votes : égalité, majorité et innocent écarté', () => {
    const { room, ids } = makeRoom(5);
    room.updateSettings({ rounds: 1, questionsPerRound: 4 });
    room.start();
    const r = room.round!;
    const mole = r.moleId!;
    const agents = ids.filter((id) => id !== mole);
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    // Q1 : tout le monde répond, puis réunion d'urgence.
    ids.forEach((id) => {
      room.select(id, 0, r.questions[0].correct);
      room.lock(id, 0);
    });
    tick(1500);
    expect(room.phase).toBe('questionResult');
    expect(room.emergency(agents[0])).toBeNull();
    expect(room.phase).toBe('meeting');
    expect(room.emergency(agents[1])).not.toBeNull();
    ids.forEach((id) => room.skipMeeting(id));
    tick(1500);
    expect(room.phase).toBe('vote');
    // 3 votes contre un innocent → il est écarté.
    const innocent = agents[3];
    for (const id of ids.filter((x) => x !== innocent).slice(0, 3)) room.castVote(id, innocent);
    room.castVote(innocent, 'skip');
    const last = ids.filter((x) => x !== innocent)[3];
    room.castVote(last, 'skip');
    tick(1500);
    expect(room.phase).toBe('voteResult');
    const vr = room.viewFor(ids[0]).voteResult!;
    expect(vr.accusedId).toBe(innocent);
    expect(vr.accusedWasMole).toBe(false);
    tick(11000);
    expect(room.phase).toBe('question');
    expect(room.round!.qIndex).toBe(1);
    expect(room.viewFor(innocent).me!.benched).toBe(true);
    // Un joueur écarté ne peut plus voter : il n'est pas éligible au vote final.
    ids.forEach((id) => {
      room.select(id, 1, 0);
      room.lock(id, 1);
    });
    tick(1500);
    tick(11_000);
    ids.forEach((id) => {
      room.select(id, 2, 0);
      room.lock(id, 2);
    });
    tick(1500);
    tick(11_000);
    ids.forEach((id) => {
      room.select(id, 3, 0);
      room.lock(id, 3);
    });
    tick(1500);
    tick(11_000);
    expect(room.phase).toBe('meeting');
    expect(room.viewFor(ids[0]).meeting!.kind).toBe('final');
    ids.forEach((id) => room.skipMeeting(id));
    tick(1500);
    expect(room.vote!.eligible).not.toContain(innocent);
    // Égalité 2-2 → personne n'est éjecté.
    const voters = room.vote!.eligible;
    const [a, b] = voters.filter((x) => x !== mole).slice(0, 2);
    const [c, d] = voters.filter((x) => x !== a && x !== b);
    room.castVote(a, b);
    room.castVote(b, a);
    room.castVote(c, a);
    room.castVote(d, b);
    tick(1500);
    const final = room.viewFor(ids[0]).voteResult!;
    expect(final.accusedId).toBeNull();
    tick(11000);
    expect(room.phase).toBe('roundEnd');
    const end = room.viewFor(mole).roundEnd!;
    expect(end.outcome).toBe('escaped');
    expect(end.myLines.some((l) => l.label.startsWith('Taupe non démasquée'))).toBe(true);
  });

  it('débloque des indices et applique la falsification', () => {
    const { room, ids } = makeRoom(8);
    room.updateSettings({ rounds: 1, questionsPerRound: 6 });
    room.start();
    const r = room.round!;
    const mole = r.moleId!;
    expect(room.sabotage(ids.find((x) => x !== mole)!, 'falsify')).not.toBeNull();
    expect(room.sabotage(mole, 'falsify')).toBeNull();
    expect(room.sabotage(mole, 'falsify')).not.toBeNull();
    expect(room.sabotage(mole, 'jam')).toMatch(/un seul gadget/i);
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    expect(room.viewFor(ids[0]).question!.jammed).toBe(false);
    for (let q = 0; q < 6; q++) {
      expect(room.phase).toBe('question');
      ids.forEach((id) => {
        room.select(id, q, r.questions[q].correct);
        room.lock(id, q);
      });
      tick(1500);
      expect(room.phase).toBe('questionResult');
      tick(11_000);
    }
    expect(room.phase).toBe('meeting');
    const m = room.viewFor(ids[0]).meeting!;
    expect(room.round!.intelUnlocked).toBe(3);
    expect(m.falsified).toBe(true);
    expect(m.intel.length).toBe(4);
    for (const it of m.intel) expect(it.text.length).toBeGreaterThan(10);
  });

  it('joue 8 questions par série par défaut, assez pour gagner les trois indices', () => {
    const { room, ids } = makeRoom(6);
    room.start();
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    expect(room.viewFor(ids[0]).mission!.total).toBe(8);
    for (let q = 0; q < 8; q++) {
      ids.forEach((id) => {
        room.select(id, q, room.round!.questions[q].correct);
        room.lock(id, q);
      });
      tick(1300);
      tick(10_100);
    }
    expect(room.phase).toBe('meeting');
    expect(room.round!.intelUnlocked).toBe(3);
  });

  it('termine la série si la taupe quitte la partie', () => {
    const { room, ids } = makeRoom(4);
    room.updateSettings({ rounds: 2, questionsPerRound: 3 });
    room.start();
    const mole = room.round!.moleId!;
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    room.removePlayer(mole, 'left');
    expect(room.phase).toBe('roundEnd');
    expect(room.viewFor(ids.find((x) => x !== mole)!).roundEnd!.outcome).toBe('left');
  });

  it('met en pause et reprend le chrono', () => {
    const { room, ids } = makeRoom(3);
    room.updateSettings({ rounds: 1, questionsPerRound: 3, questionTime: 20 });
    room.start();
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    expect(room.phase).toBe('question');
    tick(5000);
    room.togglePause();
    expect(room.paused).toBe(true);
    tick(60_000);
    expect(room.phase).toBe('question');
    room.togglePause();
    tick(14_000);
    expect(room.phase).toBe('question');
    tick(2_000);
    expect(room.phase).toBe('questionResult');
  });

  it('gère le tour de parole', () => {
    const { room, ids } = makeRoom(4);
    room.updateSettings({ rounds: 1, questionsPerRound: 3, speakingTurns: true, speakingTime: 10 });
    room.start();
    const r = room.round!;
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    for (let q = 0; q < 3; q++) {
      ids.forEach((id) => {
        room.select(id, q, 0);
        room.lock(id, q);
      });
      tick(1500);
      tick(11_000);
    }
    expect(room.phase).toBe('meeting');
    const first = room.viewFor(ids[0]).meeting!.speakerId!;
    expect(first).toBeTruthy();
    room.passTurn(first);
    const second = room.viewFor(ids[0]).meeting!.speakerId!;
    expect(second).not.toBe(first);
    tick(10_500);
    expect(room.viewFor(ids[0]).meeting!.speakerId).not.toBe(second);
    expect(r).toBeTruthy();
  });
});

describe('résultats publics après chaque question', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  for (const mode of ['correctness', 'full'] as const) {
    it(`montre à tous qui a eu juste (mode ${mode})`, () => {
      const { room, ids } = makeRoom(4);
      room.updateSettings({ rounds: 1, questionsPerRound: 3, revealAnswers: mode });
      room.start();
      ids.forEach((id) => room.setReady(id));
      tick(1500);
      const q = room.round!.questions[0];
      const wrong = (q.correct + 1) % 4;
      room.select(ids[0], 0, q.correct);
      room.select(ids[1], 0, wrong);
      room.select(ids[2], 0, q.correct);
      ids.slice(0, 3).forEach((id) => room.lock(id, 0));
      tick(30_000);
      expect(room.phase).toBe('questionResult');
      for (const viewer of [...ids, null]) {
        const res = room.viewFor(viewer).questionResult!;
        expect(res.results).toEqual({ [ids[0]]: 'ok', [ids[1]]: 'ko', [ids[2]]: 'ok', [ids[3]]: 'none' });
        if (mode === 'full') expect(res.picks![ids[1]]).toBe(wrong);
        else expect(res.picks).toBeNull();
      }
      tick(11_000);
      const hist = room.viewFor(ids[0]).history;
      expect(hist[0].results[ids[1]]).toBe('ko');
      expect(JSON.stringify(hist)).not.toContain('"answers"');
    });
  }
});

describe('indices', () => {
  it('ne désignent jamais la taupe à eux seuls, même avec les résultats publics', async () => {
    const { trueIntel } = await import('../server/intel.ts');
    for (let run = 0; run < 500; run++) {
      const n = 4 + (run % 7);
      const players = Array.from({ length: n }, (_, i) => `p${i}`);
      const moleId = players[run % n];
      const reveal = run % 2 ? 'full' : 'correctness';
      const log = Array.from({ length: 5 }, (_, index) => {
        const correct = index % 4;
        const answers: Record<string, number | null> = {};
        for (const p of players) answers[p] = Math.random() < 0.1 ? null : Math.random() < 0.6 ? correct : Math.floor(Math.random() * 4);
        return { index, options: ['a', 'b', 'c', 'd'], correct, answers, lockOrder: [...players] };
      });
      const ctx = {
        moleId,
        suspects: [...players],
        names: Object.fromEntries(players.map((p) => [p, p])),
        log,
        intercepted: new Set<number>(),
        usedKinds: [] as never[],
        reveal: reveal as 'full' | 'correctness',
      };
      for (let k = 0; k < 3; k++) {
        const it = trueIntel(ctx);
        if (!it) break;
        const visible = (e: (typeof log)[number], a: number | null) =>
          a === null ? 'none' : reveal === 'full' ? `p${a}` : a === e.correct ? 'ok' : 'ko';
        if (it.kind === 'intercept') {
          const e = log[Number(it.text.match(/Question (\d+)/)![1]) - 1];
          const f = visible(e, e.answers[moleId]);
          expect(ctx.suspects.filter((id) => visible(e, e.answers[id]) === f).length).toBeGreaterThanOrEqual(3);
        }
        if (it.kind === 'accuracy') {
          const count = (id: string) => log.filter((e) => e.answers[id] === e.correct).length;
          expect(ctx.suspects.filter((id) => count(id) === count(moleId)).length).toBeGreaterThanOrEqual(3);
        }
        if (it.kind === 'circle') expect(it.playerIds.length).toBeGreaterThanOrEqual(3);
        if (it.kind === 'innocent') expect(it.playerIds[0]).not.toBe(moleId);
      }
    }
  });
});

describe('difficulté progressive', () => {
  const avg = (qs: { difficulty: number }[]) => qs.reduce((a, q) => a + q.difficulty, 0) / qs.length;

  it('monte de série en série sans devenir excessive', () => {
    for (let run = 0; run < 50; run++) {
      const rounds = buildRounds({ ...DEFAULT_SETTINGS, rounds: 4, questionsPerRound: 5 }, [], new Set())!;
      const levels = rounds.map(avg);
      expect(levels[3]).toBeGreaterThan(levels[0]);
      for (let r = 1; r < 4; r++) expect(levels[r]).toBeGreaterThanOrEqual(levels[r - 1]);
      expect(rounds[0].filter((q) => q.difficulty === 3)).toHaveLength(0);
      expect(rounds[3].filter((q) => q.difficulty === 3).length).toBeLessThanOrEqual(2);
      expect(rounds[3].filter((q) => q.difficulty === 2).length).toBeGreaterThanOrEqual(2);
      expect(new Set(rounds.flat().map((q) => q.id)).size).toBe(20);
    }
  });

  it('respecte les réglages Détente et Expert', () => {
    const easy = buildRounds({ ...DEFAULT_SETTINGS, rounds: 5, questionsPerRound: 6, difficulty: 'easy' }, [], new Set())!;
    expect(easy.flat().some((q) => q.difficulty === 3)).toBe(false);
    expect(avg(easy[4])).toBeGreaterThan(avg(easy[0]));
    const hard = buildRounds({ ...DEFAULT_SETTINGS, rounds: 5, questionsPerRound: 6, difficulty: 'hard' }, [], new Set())!;
    expect(hard.flat().some((q) => q.difficulty === 1)).toBe(false);
    expect(avg(hard[4])).toBeGreaterThan(avg(hard[0]));
  });

  it('garde les questions maison et des séries complètes', () => {
    const custom = Array.from({ length: 7 }, (_, i) => ({ q: `Question maison ${i} ?`, answers: ['a', 'b', 'c', 'd'] as [string, string, string, string] }));
    const rounds = buildRounds({ ...DEFAULT_SETTINGS, rounds: 3, questionsPerRound: 4 }, custom, new Set())!;
    expect(rounds.every((r) => r.length === 4)).toBe(true);
    expect(rounds.flat().filter((q) => q.category === 'perso')).toHaveLength(7);
  });

  it('se rabat sur un niveau voisin quand une catégorie manque de questions difficiles', () => {
    const rounds = buildRounds({ ...DEFAULT_SETTINGS, categories: ['tech'], rounds: 3, questionsPerRound: 8 }, [], new Set())!;
    expect(rounds.flat()).toHaveLength(24);
  });
});

describe('gadgets de la taupe', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('un seul gadget au choix par série, de nouveau disponible à la série suivante', () => {
    const { room, ids } = makeRoom(4);
    room.updateSettings({ rounds: 2, questionsPerRound: 3 });
    room.start();
    const mole = room.round!.moleId!;
    expect(room.viewFor(mole).mole!.available).toEqual(['jam', 'rush', 'falsify']);
    expect(room.sabotage(mole, 'rush')).toBeNull();
    const after = room.viewFor(mole).mole!;
    expect(after.chosen).toBe('rush');
    expect(after.available).toEqual([]);
    expect(room.sabotage(mole, 'jam')).toMatch(/un seul gadget/i);
    expect(room.sabotage(mole, 'falsify')).toMatch(/un seul gadget/i);
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    expect(room.viewFor(ids[0]).question!.rushed).toBe(true);
    // Fin de série 1 → série 2 : le gadget est de nouveau disponible pour la nouvelle taupe.
    room.removePlayer(mole, 'left');
    expect(room.phase).toBe('roundEnd');
    ids.filter((id) => id !== mole).forEach((id) => room.setReady(id));
    tick(1500);
    expect(room.phase).toBe('roleReveal');
    const mole2 = room.round!.moleId!;
    expect(room.viewFor(mole2).mole!.chosen).toBeNull();
    expect(room.viewFor(mole2).mole!.available).toHaveLength(3);
    expect(room.sabotage(mole2, 'jam')).toBeNull();
    expect(room.sabotage(mole2, 'rush')).not.toBeNull();
  });

  /** Une partie de 3 questions, 24 s chacune, ouverte sur la première question. */
  function inQuestion() {
    const { room, ids } = makeRoom(4);
    room.updateSettings({ rounds: 1, questionsPerRound: 3, questionTime: 25 });
    room.start();
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    const mole = room.round!.moleId!;
    const agent = ids.find((id) => id !== mole)!;
    return { room, ids, mole, agent, q: () => room.viewFor(agent).question!, left: () => room.phaseEndsAt! - Date.now() };
  }
  const lockAll = (room: Room, ids: string[]) =>
    ids.forEach((id) => {
      room.select(id, room.round!.qIndex, 0);
      room.lock(id, room.round!.qIndex);
    });

  it('le brouillage frappe tous les écrans pendant la question en cours, après un court délai', () => {
    const { room, mole, q, left } = inQuestion();
    expect(room.sabotage(mole, 'jam')).toBeNull();
    expect(room.gadgetTiming()).toBe('now');
    expect(room.viewFor(mole).mole!.pending).toBe('jam');
    tick(2900);
    expect(q().jammed).toBe(false);
    const before = left();
    tick(3200);
    expect(q().jammed).toBe(true);
    expect(q().strikeAt).toBeGreaterThanOrEqual(3000);
    expect(q().strikeAt).toBeLessThanOrEqual(6400);
    expect(left()).toBe(before - 3200 + 3000);
    // Le temps écoulé, que les téléphones déduisent de la durée, ne saute pas.
    const s = room.viewFor(mole);
    expect(s.phaseDuration! - left()).toBeLessThan(6700);
    expect(room.viewFor(mole).mole!.pending).toBeNull();
  });

  it('le coupe-chrono divise le temps restant par deux et la question se termine bien', () => {
    const { room, mole, q, left } = inQuestion();
    tick(5000);
    room.sabotage(mole, 'rush');
    tick(6100);
    expect(q().rushed).toBe(true);
    expect(left()).toBeLessThan(9000);
    expect(left()).toBeGreaterThan(4000);
    tick(9000);
    expect(room.phase).toBe('questionResult');
    expect(room.round!.log[0].rushed).toBe(true);
  });

  it('passe à la question suivante si tout le monde a déjà répondu', () => {
    const { room, ids, mole, q } = inQuestion();
    room.sabotage(mole, 'jam');
    lockAll(room, ids);
    tick(1300);
    expect(room.phase).toBe('questionResult');
    expect(room.viewFor(mole).mole!.queued).toEqual(['jam']);
    tick(10_100);
    expect(q().index).toBe(1);
    expect(q().jammed).toBe(true);
    expect(q().strikeAt).toBe(0);
    expect(room.round!.sabotagesUsed).toEqual([{ kind: 'jam', question: 2 }]);
  });

  it('est rendu à la taupe si la dernière question se ferme avant l’effet', () => {
    const { room, ids, mole } = inQuestion();
    for (let i = 0; i < 2; i++) {
      lockAll(room, ids);
      tick(1300);
      tick(10_100);
    }
    expect(room.round!.qIndex).toBe(2);
    expect(room.sabotage(mole, 'rush')).toBeNull();
    lockAll(room, ids);
    tick(1300);
    expect(room.phase).toBe('questionResult');
    const m = room.viewFor(mole).mole!;
    expect(m.chosen).toBeNull();
    expect(m.blocked.rush).toMatch(/plus aucune question/i);
    tick(20_000);
    expect(room.round!.sabotagesUsed).toEqual([]);
  });

  it('explique pourquoi un gadget est indisponible en fin de question', () => {
    const { room, ids, mole } = inQuestion();
    for (let i = 0; i < 2; i++) {
      lockAll(room, ids);
      tick(1300);
      tick(10_100);
    }
    tick(18_000);
    expect(room.phase).toBe('question');
    expect(room.sabotage(mole, 'jam')).toMatch(/trop tard/i);
    expect(room.viewFor(mole).mole!.chosen).toBeNull();
  });

  it('attend la reprise quand la partie est mise en pause', () => {
    const { room, mole, q } = inQuestion();
    room.sabotage(mole, 'jam');
    tick(1000);
    room.togglePause();
    tick(60_000);
    expect(q().jammed).toBe(false);
    room.togglePause();
    tick(1500);
    expect(q().jammed).toBe(false);
    tick(3700);
    expect(q().jammed).toBe(true);
    expect(q().strikeAt).toBeLessThan(7000);
  });
});

describe('la Chouette', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function playQuestion(room: Room, ids: string[], q: number) {
    ids.forEach((id) => {
      room.select(id, q, room.round!.questions[q].correct);
      room.lock(id, q);
    });
    tick(1500);
  }

  it('n’apparaît qu’à partir de 4 joueurs et si le réglage est actif', () => {
    const small = makeRoom(3);
    small.room.updateSettings({ rounds: 1, questionsPerRound: 3 });
    small.room.start();
    expect(small.room.round!.owlId).toBeNull();
    expect(small.room.viewFor(small.ids[0]).mission!.owl).toBe(false);

    const off = makeRoom(5);
    off.room.updateSettings({ rounds: 1, questionsPerRound: 3, owl: false });
    off.room.start();
    expect(off.room.round!.owlId).toBeNull();

    const on = makeRoom(4);
    on.room.updateSettings({ rounds: 1, questionsPerRound: 3 });
    on.room.start();
    const r = on.room.round!;
    expect(r.owlId).not.toBeNull();
    expect(r.owlId).not.toBe(r.moleId);
    expect(on.room.viewFor(r.owlId!).me!.role).toBe('owl');
    for (const id of on.ids) {
      const v = on.room.viewFor(id);
      expect(v.mission!.owl).toBe(true);
      if (id !== r.owlId) {
        expect(v.owl).toBeNull();
        expect(JSON.stringify(v)).not.toContain(`"role":"owl"`);
      }
    }
  });

  it('observe un seul joueur, après la première question', () => {
    const { room, ids } = makeRoom(5);
    room.updateSettings({ rounds: 1, questionsPerRound: 3 });
    room.start();
    const r = room.round!;
    const owl = r.owlId!;
    const agent = ids.find((id) => id !== owl && id !== r.moleId)!;
    expect(room.owlPeekAt(owl, r.moleId!)).toMatch(/Impossible/);
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    expect(room.owlPeekAt(owl, r.moleId!)).toMatch(/première question/);
    expect(room.owlPeekAt(agent, r.moleId!)).toMatch(/Seule la Chouette/);
    playQuestion(room, ids, 0);
    expect(room.phase).toBe('questionResult');
    expect(room.owlPeekAt(owl, owl)).toMatch(/autre joueur/);
    expect(room.owlPeekAt(owl, r.moleId!)).toEqual({ isMole: true });
    expect(room.owlPeekAt(owl, agent)).toMatch(/déjà/);
    const v = room.viewFor(owl).owl!;
    expect(v.result).toEqual({ targetId: r.moleId, isMole: true });
    expect(v.canPeek).toBe(false);
  });

  it('contre-attaque : la taupe démasquée peut capturer la Chouette', () => {
    for (const capture of [true, false]) {
      const { room, ids } = makeRoom(5);
      room.updateSettings({ rounds: 1, questionsPerRound: 3 });
      room.start();
      const r = room.round!;
      const mole = r.moleId!;
      const owl = r.owlId!;
      const other = ids.find((id) => id !== owl && id !== mole)!;
      ids.forEach((id) => room.setReady(id));
      tick(1500);
      for (let q = 0; q < 3; q++) {
        playQuestion(room, ids, q);
        tick(11_000);
      }
      expect(room.phase).toBe('meeting');
      ids.forEach((id) => room.skipMeeting(id));
      tick(1500);
      ids.forEach((id) => room.castVote(id, id === mole ? other : mole));
      tick(1500);
      expect(room.viewFor(ids[0]).voteResult!.accusedWasMole).toBe(true);
      tick(11_000);
      expect(room.phase).toBe('hunt');
      const before = room.viewFor(other).hunt!;
      expect(before.moleId).toBe(mole);
      expect(before.wasOwl).toBeNull();
      expect(before.candidates).not.toContain(mole);
      room.huntPick(other, owl); // seule la taupe choisit
      expect(room.viewFor(other).hunt!.resolved).toBe(false);
      room.huntPick(mole, capture ? owl : other);
      const after = room.viewFor(other).hunt!;
      expect(after.resolved).toBe(true);
      expect(after.wasOwl).toBe(capture);
      tick(9_000);
      expect(room.phase).toBe('roundEnd');
      const end = room.viewFor(mole).roundEnd!;
      expect(end.owlId).toBe(owl);
      expect(end.owlCaptured).toBe(capture);
      const owlLines = room.viewFor(owl).roundEnd!.myLines.map((l) => l.label);
      expect(owlLines.some((l) => l.startsWith('Chouette restée'))).toBe(!capture);
      expect(end.myLines.some((l) => l.label === 'Chouette capturée')).toBe(capture);
    }
  });

  it('sans désignation dans le temps imparti, la Chouette s’envole', () => {
    const { room, ids } = makeRoom(4);
    room.updateSettings({ rounds: 1, questionsPerRound: 3 });
    room.start();
    const r = room.round!;
    ids.forEach((id) => room.setReady(id));
    tick(1500);
    playQuestion(room, ids, 0);
    expect(room.emergency(ids.find((id) => id !== r.moleId)!)).toBeNull();
    ids.forEach((id) => room.skipMeeting(id));
    tick(1500);
    ids.forEach((id) => room.castVote(id, id === r.moleId ? ids.find((x) => x !== id)! : r.moleId!));
    tick(1500);
    tick(11_000);
    expect(room.phase).toBe('hunt');
    tick(26_000);
    expect(room.viewFor(ids[0]).hunt!.resolved).toBe(true);
    expect(room.viewFor(ids[0]).hunt!.wasOwl).toBe(false);
    tick(9_000);
    expect(room.phase).toBe('roundEnd');
    expect(room.viewFor(ids[0]).roundEnd!.outcome).toBe('caught');
  });
});
