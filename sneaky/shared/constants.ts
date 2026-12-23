import type { CategoryId, SabotageKind, Settings } from './types.ts';

export const MIN_PLAYERS = 3;
/** La Chouette n'entre en jeu qu'à partir de ce nombre de joueurs connectés. */
export const MIN_PLAYERS_OWL = 4;
export const MAX_PLAYERS = 12;
export const CODE_LENGTH = 4;
export const NAME_MAX = 14;

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'histoire', label: 'Histoire' },
  { id: 'geo', label: 'Géographie' },
  { id: 'sciences', label: 'Sciences' },
  { id: 'nature', label: 'Nature & Animaux' },
  { id: 'arts', label: 'Arts & Littérature' },
  { id: 'cinema', label: 'Cinéma & Séries' },
  { id: 'musique', label: 'Musique' },
  { id: 'sport', label: 'Sport' },
  { id: 'gastro', label: 'Gastronomie' },
  { id: 'tech', label: 'Tech & Jeux vidéo' },
  { id: 'langue', label: 'Langue française' },
  { id: 'insolite', label: 'Insolite' },
  { id: 'perso', label: 'Questions maison' },
];

export const BANK_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'perso').map((c) => c.id);

export const AVATARS = [
  '🦊', '🐺', '🦉', '🐻', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐵', '🐧',
  '🐨', '🦝', '🦔', '🐰', '🐲', '🦈', '🦩', '🐝', '🦎', '🐢', '🦇', '🐳',
];

/** Couleurs des pions, dans l'ordre des images src/art/pawn-*.webp. */
export const AVATAR_COLORS = [
  '#ffae2b', '#2fbf8f', '#4c8dff', '#ff5fa8', '#8fcf3c', '#8b63ff',
  '#33c6de', '#ff7a3d', '#ffd84a', '#efe6d2', '#a9744a', '#f0364f',
];

export const REACTIONS = ['🤔', '😱', '🤥', '😂', '👀', '🔥', '🙏', '🐀'];

export const SABOTAGES: Record<SabotageKind, { label: string; description: string }> = {
  jam: {
    label: 'Brouillage',
    description: 'À la prochaine question, les réponses sont illisibles pendant 6 secondes sur tous les écrans. Toi, tu as ton dossier.',
  },
  rush: {
    label: 'Coupe-chrono',
    description: 'Le temps de la prochaine question est divisé par deux.',
  },
  falsify: {
    label: 'Falsification',
    description: 'Un faux indice s’ajoute à la prochaine réunion qui révèle des indices. Tout le monde saura qu’une pièce est truquée… mais pas laquelle.',
  },
};

export const JAM_SECONDS = 6;

export const POINTS = {
  agentCorrect: 100,
  agentVotedMole: 200,
  agentTeamCatch: 100,
  agentVotedInnocent: -50,
  moleFail: 150,
  moleEscape: 300,
  moleCaught: -200,
  moleMisdirect: 50,
  moleCatchOwl: 300,
  owlHidden: 150,
};

export const LIMITS = {
  rounds: [1, 8],
  questionsPerRound: [3, 10],
  questionTime: [10, 60],
  meetingTime: [30, 300],
  voteTime: [15, 90],
  speakingTime: [10, 60],
  emergencyPerPlayer: [0, 3],
} as const;

export const DEFAULT_SETTINGS: Settings = {
  rounds: 4,
  questionsPerRound: 5,
  questionTime: 25,
  meetingTime: 120,
  voteTime: 30,
  categories: [...BANK_CATEGORIES],
  difficulty: 'mixed',
  sabotages: true,
  speakingTurns: false,
  speakingTime: 20,
  emergencyPerPlayer: 1,
  useCustom: true,
  revealAnswers: 'correctness',
  owl: true,
};

/** Un indice est débloqué toutes les N bonnes réponses collectives, au plus 3 par série. */
export function intelEvery(questionsPerRound: number): number {
  return questionsPerRound <= 4 ? 1 : 2;
}
export const INTEL_MAX_PER_ROUND = 3;

export function categoryOf(id: CategoryId) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}
