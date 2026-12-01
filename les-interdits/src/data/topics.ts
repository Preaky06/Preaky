import { createSeededRandom, hashString, normalizeText, shuffle } from '../logic/gameRules';
import type { Topic, TopicDifficulty, TopicPack, TopicPackId } from '../types/game';
import { GENERIC_TRAP_WORDS, LEXICON_FAMILIES, THEME_STOPWORDS } from './customTopicLexicon';
import { THEME_WORDS } from './themeWords';

/**
 * Collections de thèmes, dans l'ordre de déblocage : chacune s'ouvre quand l'hôte a cumulé
 * `unlockAt` points en jouant (rien n'est payant).
 */
export const TOPIC_PACKS: readonly TopicPack[] = [
  {
    id: 'essentiels',
    shortName: 'Essentiels',
    name: 'Essentiels du quotidien',
    tagline: 'Des thèmes de tous les jours pour s’échauffer.',
    unlockAt: 0,
  },
  {
    id: 'pack_nature',
    shortName: 'Nature',
    name: 'Nature et animaux',
    tagline: 'De la basse-cour à la galaxie : bêtes, plantes et grands espaces.',
    unlockAt: 8,
  },
  {
    id: 'pack_entre_potes',
    shortName: 'Entre potes',
    name: 'Entre potes',
    tagline: 'Soirées, vannes, retardataires et galères : la vraie vie de la bande.',
    unlockAt: 20,
  },
  {
    id: 'pack_culture_pop',
    shortName: 'Culture pop',
    name: 'Culture pop',
    tagline: 'Films, séries, musique, jeux vidéo et héros de notre enfance.',
    unlockAt: 35,
  },
  {
    id: 'pack_monde',
    shortName: 'Tour du monde',
    name: 'Tour du monde',
    tagline: 'Pays, monuments, cuisines, sports, métiers et grandes pages d’histoire.',
    unlockAt: 55,
  },
  {
    id: 'pack_piege_absolu',
    shortName: 'Piège absolu',
    name: 'Piège absolu',
    tagline: 'Des mots que tout le monde dit sans y penser : essaie donc de les faire deviner.',
    unlockAt: 80,
  },
];

interface TopicMeta {
  id: string;
  packId: TopicPackId;
  title: string;
  description: string;
  difficulty: TopicDifficulty;
}

const TOPIC_METAS: readonly TopicMeta[] = [
  // ─── Essentiels du quotidien ──────────────────────────────────────────────────
  { id: 'ess-pires-vacances', packId: 'essentiels', title: 'Les pires vacances', description: 'Météo pourrie, logement douteux, galères en série : les vacances les plus ratées.', difficulty: 'facile' },
  { id: 'ess-cuisine-dimanche', packId: 'essentiels', title: 'La cuisine du dimanche', description: 'Le plat qui mijote, les recettes de famille et la sieste qui suit.', difficulty: 'facile' },
  { id: 'ess-transports', packId: 'essentiels', title: 'Les transports en commun', description: 'Les aventures quotidiennes sous terre et sur rails.', difficulty: 'facile' },
  { id: 'ess-courses', packId: 'essentiels', title: 'Faire les courses', description: 'Achats imprévus, chariot qui grince et rayons interminables.', difficulty: 'facile' },
  { id: 'ess-reveil-matin', packId: 'essentiels', title: 'Le réveil du matin', description: 'Lève-tôt ou marmotte ? Les rituels sacrés et les réveils catastrophes.', difficulty: 'moyen' },
  { id: 'ess-meteo-saisons', packId: 'essentiels', title: 'La météo et les saisons', description: 'Canicule, déluge, premier flocon : chacun a son avis sur le temps qu’il fait.', difficulty: 'moyen' },
  { id: 'ess-voisins', packId: 'essentiels', title: 'Les voisins', description: 'Ceux d’en haut, ceux d’à côté, et tout ce qu’on entend à travers les cloisons.', difficulty: 'facile' },
  { id: 'ess-menage-corvees', packId: 'essentiels', title: 'Le ménage et les corvées', description: 'Qui fait quoi à la maison ? Les techniques d’évitement les plus créatives.', difficulty: 'moyen' },

  // ─── Nature et animaux ────────────────────────────────────────────────────────
  { id: 'nat-ferme', packId: 'pack_nature', title: 'À la ferme', description: 'Tracteurs, basse-cour et bottes crottées : la vie à la campagne.', difficulty: 'facile' },
  { id: 'nat-sauvages', packId: 'pack_nature', title: 'Les animaux sauvages', description: 'Jungle, savane, banquise : les bêtes qu’on ne croise qu’au zoo ou dans les documentaires.', difficulty: 'facile' },
  { id: 'nat-mer', packId: 'pack_nature', title: 'Sous la mer', description: 'Coraux, épaves et créatures des profondeurs.', difficulty: 'facile' },
  { id: 'nat-petites-betes', packId: 'pack_nature', title: 'Les petites bêtes', description: 'Ça pique, ça rampe, ça bourdonne : tout ce qui vit dans l’herbe.', difficulty: 'moyen' },
  { id: 'nat-jardin', packId: 'pack_nature', title: 'Le jardin', description: 'Potager, fleurs et outils : le paradis (ou l’enfer) des pouces verts.', difficulty: 'facile' },
  { id: 'nat-montagne', packId: 'pack_nature', title: 'La montagne', description: 'Randonnées, sommets et chalets : l’air pur et les mollets en feu.', difficulty: 'moyen' },
  { id: 'nat-ciel', packId: 'pack_nature', title: 'Le ciel et l’espace', description: 'Planètes, fusées et tout ce qu’on voit en levant les yeux.', difficulty: 'moyen' },
  { id: 'nat-compagnie', packId: 'pack_nature', title: 'Les animaux de compagnie', description: 'Chats capricieux, chiens fous et poissons rouges : nos colocataires à poils et à plumes.', difficulty: 'facile' },

  // ─── Entre potes ──────────────────────────────────────────────────────────────
  { id: 'pot-soirees', packId: 'pack_entre_potes', title: 'Les soirées entre potes', description: 'Les soirées mémorables et celles qu’on préfère oublier.', difficulty: 'moyen' },
  { id: 'pot-vannes-surnoms', packId: 'pack_entre_potes', title: 'Les vannes et les blagues', description: 'Ce qui fait rire la bande, et ce qui a dépassé les bornes.', difficulty: 'moyen' },
  { id: 'pot-retardataires', packId: 'pack_entre_potes', title: 'Les retardataires chroniques', description: 'Ceux qui arrivent toujours après tout le monde, et leurs justifications.', difficulty: 'moyen' },
  { id: 'pot-galeres-weekend', packId: 'pack_entre_potes', title: 'Les galères du week-end', description: 'Tout ce qui peut gâcher deux jours de repos bien mérités.', difficulty: 'moyen' },
  { id: 'pot-coeur', packId: 'pack_entre_potes', title: 'Les histoires de cœur', description: 'Coups de foudre, premiers pas et grands drames sentimentaux.', difficulty: 'moyen' },
  { id: 'pot-colocation', packId: 'pack_entre_potes', title: 'La colocation', description: 'Vivre à plusieurs sous le même toit : le meilleur et le pire.', difficulty: 'moyen' },
  { id: 'pot-groupe-discussion', packId: 'pack_entre_potes', title: 'Le groupe de discussion', description: 'La conversation de la bande sur le téléphone, de jour comme de nuit.', difficulty: 'difficile' },
  { id: 'pot-road-trip', packId: 'pack_entre_potes', title: 'Le road trip entre amis', description: 'Qui conduit, qui choisit la musique, qui s’est perdu : le voyage de légende.', difficulty: 'facile' },

  // ─── Culture pop ──────────────────────────────────────────────────────────────
  { id: 'pop-films-cultes', packId: 'pack_culture_pop', title: 'Les films cultes', description: 'Les classiques qu’on revoit encore et encore, et les nanars assumés.', difficulty: 'moyen' },
  { id: 'pop-series', packId: 'pack_culture_pop', title: 'Les séries à binger', description: 'Les soirées qui finissent à 3 heures devant l’écran.', difficulty: 'moyen' },
  { id: 'pop-musique-concerts', packId: 'pack_culture_pop', title: 'La musique', description: 'Instruments, artistes et souvenirs de fosse.', difficulty: 'moyen' },
  { id: 'pop-jeux-video', packId: 'pack_culture_pop', title: 'Les jeux vidéo', description: 'Les héros pixelisés et les heures perdues à recommencer.', difficulty: 'facile' },
  { id: 'pop-reseaux-sociaux', packId: 'pack_culture_pop', title: 'Les réseaux sociaux', description: 'Notre vie numérique sans tabou.', difficulty: 'difficile' },
  { id: 'pop-super-heros', packId: 'pack_culture_pop', title: 'Les super-héros', description: 'Justiciers masqués, capacités hors normes et ennemis jurés.', difficulty: 'facile' },
  { id: 'pop-tele-realite', packId: 'pack_culture_pop', title: 'La télé-réalité', description: 'Les émissions qu’on regarde en disant qu’on ne les regarde pas.', difficulty: 'moyen' },
  { id: 'pop-dessins-animes', packId: 'pack_culture_pop', title: 'Les dessins animés', description: 'Ceux qu’on regardait en pyjama, et ceux qu’on regarde encore.', difficulty: 'facile' },

  // ─── Tour du monde ────────────────────────────────────────────────────────────
  { id: 'mon-pays', packId: 'pack_monde', title: 'Les pays du monde', description: 'Drapeaux, capitales et clichés : un tour du globe express.', difficulty: 'moyen' },
  { id: 'mon-monuments', packId: 'pack_monde', title: 'Les monuments célèbres', description: 'Les lieux qu’on prend tous en photo sous le même angle.', difficulty: 'moyen' },
  { id: 'mon-cuisine-monde', packId: 'pack_monde', title: 'La cuisine du monde', description: 'Des plats venus d’ailleurs, qu’on commande ou qu’on rate à la maison.', difficulty: 'facile' },
  { id: 'mon-sports', packId: 'pack_monde', title: 'Les sports', description: 'Ballons, raquettes et records : sur le terrain ou devant la télé.', difficulty: 'facile' },
  { id: 'mon-metiers', packId: 'pack_monde', title: 'Les métiers', description: 'Ce que tu voulais faire petit, et ce que font les autres toute la journée.', difficulty: 'facile' },
  { id: 'mon-fetes', packId: 'pack_monde', title: 'Les fêtes et traditions', description: 'Cadeaux, déguisements et feux d’artifice : le calendrier des réjouissances.', difficulty: 'moyen' },
  { id: 'mon-histoire', packId: 'pack_monde', title: 'L’histoire', description: 'Rois, chevaliers et pharaons : un voyage dans le temps.', difficulty: 'difficile' },
  { id: 'mon-inventions', packId: 'pack_monde', title: 'Les inventions', description: 'Des objets qui ont changé le monde, de la roue au smartphone.', difficulty: 'moyen' },

  // ─── Piège absolu ─────────────────────────────────────────────────────────────
  { id: 'abs-journee-hier', packId: 'pack_piege_absolu', title: 'Raconte ta journée d’hier', description: 'Les petits mots de tous les jours, impossibles à mimer.', difficulty: 'difficile' },
  { id: 'abs-projets-weekend', packId: 'pack_piege_absolu', title: 'Les projets', description: 'Ce qu’on compte faire, ou pas : les mots des intentions.', difficulty: 'difficile' },
  { id: 'abs-gouts', packId: 'pack_piege_absolu', title: 'Ce que tu aimes et détestes', description: 'Les mots des avis tranchés et des coups de gueule.', difficulty: 'extreme' },
  { id: 'abs-enfance', packId: 'pack_piege_absolu', title: 'Tes souvenirs d’enfance', description: 'Les bêtises, la cour de récré, les grandes vacances.', difficulty: 'difficile' },
  { id: 'abs-famille', packId: 'pack_piege_absolu', title: 'La famille', description: 'Tout l’arbre, des aïeux aux petits derniers.', difficulty: 'difficile' },
  { id: 'abs-travail-etudes', packId: 'pack_piege_absolu', title: 'Le travail ou les études', description: 'Le quotidien du bureau, de l’amphi et de la machine à café.', difficulty: 'difficile' },
  { id: 'abs-loto', packId: 'pack_piege_absolu', title: 'Si tu gagnais au loto', description: 'Que feriez-vous de vos millions ? Rêvez grand.', difficulty: 'difficile' },
  { id: 'abs-avis-sur-tout', packId: 'pack_piege_absolu', title: 'Ton avis sur tout et rien', description: 'Les mots qu’on utilise dans chaque phrase : les plus durs à faire deviner sans les dire.', difficulty: 'extreme' },
];

export const TOPICS: readonly Topic[] = TOPIC_METAS.map((meta) => ({
  ...meta,
  wordPool: THEME_WORDS[meta.id] ?? [],
}));

const TOPICS_BY_ID: ReadonlyMap<string, Topic> = new Map(TOPICS.map((topic) => [topic.id, topic]));

export function getTopicById(id: string): Topic | undefined {
  return TOPICS_BY_ID.get(id);
}

export function getTopicsByPack(packId: TopicPackId): Topic[] {
  return TOPICS.filter((topic) => topic.packId === packId);
}

export function getPackById(packId: TopicPackId): TopicPack | undefined {
  return TOPIC_PACKS.find((pack) => pack.id === packId);
}

// ─── Générateur de thèmes personnalisés (gratuit) ───────────────────────────────

export const CUSTOM_THEME_MIN_LENGTH = 3;
export const CUSTOM_THEME_MAX_LENGTH = 48;
/** Taille du vivier généré : de quoi jouer une quinzaine de manches sans resservir un mot. */
const CUSTOM_POOL_SIZE = 16;
const MAX_THEME_WORDS_IN_POOL = 3;

interface ThemeToken {
  display: string;
  normalized: string;
}

function sanitizeTheme(input: string): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, CUSTOM_THEME_MAX_LENGTH);
}

function extractThemeTokens(theme: string): ThemeToken[] {
  const tokens: ThemeToken[] = [];
  const seen = new Set<string>();
  for (const raw of theme.toLowerCase().split(/[^a-zà-ÿœæ0-9]+/)) {
    const normalized = normalizeText(raw);
    if (normalized.length < 3 || THEME_STOPWORDS.has(normalized) || seen.has(normalized)) continue;
    seen.add(normalized);
    tokens.push({ display: raw, normalized });
  }
  return tokens;
}

function tokenMatchesTrigger(token: string, trigger: string): boolean {
  if (token === trigger) return true;
  if (token.length < 4 || trigger.length < 4) return false;
  return token.startsWith(trigger) || trigger.startsWith(token);
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Génère un sujet complet à partir d'un thème libre (ex. « Road trip en voiture », « Soirée raclette »).
 * Déterministe : un même thème produit toujours le même sujet.
 *
 * Le vivier contient d'abord les mots-clés du thème, puis les mots des familles sémantiques détectées,
 * complétés si besoin par des mots de conversation ultra-courants. Chaque manche y tire ensuite un
 * mot à faire deviner.
 */
export function generateCustomTopic(customTheme: string): Topic {
  const theme = sanitizeTheme(customTheme);
  if (theme.length < CUSTOM_THEME_MIN_LENGTH) {
    throw new Error(`Le thème doit contenir au moins ${CUSTOM_THEME_MIN_LENGTH} caractères.`);
  }
  const normalizedTheme = normalizeText(theme);
  const random = createSeededRandom(hashString(normalizedTheme));
  const tokens = extractThemeTokens(theme);

  const families = LEXICON_FAMILIES.filter((family) =>
    tokens.some((token) => family.triggers.some((trigger) => tokenMatchesTrigger(token.normalized, trigger))),
  );

  const pool: string[] = [];
  const seen = new Set<string>();
  const add = (word: string): void => {
    const key = normalizeText(word);
    if (key.length === 0 || seen.has(key) || pool.length >= CUSTOM_POOL_SIZE) return;
    seen.add(key);
    pool.push(word);
  };

  tokens.slice(0, MAX_THEME_WORDS_IN_POOL).forEach((token) => add(token.display));

  const familyDecks = families.map((family) => shuffle(family.words, random));
  const longestDeck = familyDecks.reduce((max, deck) => Math.max(max, deck.length), 0);
  for (let i = 0; i < longestDeck && pool.length < CUSTOM_POOL_SIZE; i += 1) {
    for (const deck of familyDecks) {
      const word = deck[i];
      if (word !== undefined) add(word);
    }
  }

  const usedGenericFiller = pool.length < CUSTOM_POOL_SIZE;
  for (const word of shuffle(GENERIC_TRAP_WORDS, random)) add(word);

  return {
    id: `custom-${hashString(normalizedTheme).toString(36)}`,
    packId: 'custom',
    title: capitalize(theme),
    description: `Thème personnalisé autour de « ${theme} ».`,
    difficulty: families.length === 0 ? 'extreme' : usedGenericFiller ? 'difficile' : 'moyen',
    wordPool: pool,
  };
}
