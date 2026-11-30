import { createSeededRandom, hashString, normalizeText, shuffle } from '../logic/gameRules';
import type { Topic, TopicPackId } from '../types/game';
import type { TopicPack } from '../types/store';
import { GENERIC_TRAP_WORDS, LEXICON_FAMILIES, THEME_STOPWORDS } from './customTopicLexicon';

export const TOPIC_PACKS: readonly TopicPack[] = [
  {
    id: 'essentiels',
    shortName: 'Essentiels',
    name: 'Essentiels du Quotidien',
    tagline: 'Les sujets de tous les jours pour apprendre à tourner autour du pot.',
    priceEur: 0,
    priceLabel: 'Gratuit',
    isFree: true,
  },
  {
    id: 'pack_entre_potes',
    shortName: 'Entre potes',
    name: 'Entre Potes et Sans Filtre',
    tagline: 'Soirées, vannes, retardataires et galères : la vraie vie de la bande.',
    priceEur: 2.99,
    priceLabel: '2,99 €',
    isFree: false,
  },
  {
    id: 'pack_culture_pop',
    shortName: 'Culture pop',
    name: 'Culture, Ciné et Pop',
    tagline: 'Films, séries, musique, jeux vidéo et réseaux sociaux.',
    priceEur: 2.99,
    priceLabel: '2,99 €',
    isFree: false,
  },
  {
    id: 'pack_piege_absolu',
    shortName: 'Piège absolu',
    name: 'Piège Absolu (Mots Ultra-Courants)',
    tagline: 'Des mots que tout le monde dit sans y penser. Escalade sous haute tension.',
    priceEur: 3.99,
    priceLabel: '3,99 €',
    isFree: false,
  },
];

export const TOPICS: readonly Topic[] = [
  // ─── Pack 1 : Essentiels du Quotidien (gratuit) ───────────────────────────────
  {
    id: 'ess-pires-vacances',
    packId: 'essentiels',
    title: 'Les pires vacances',
    description: 'Météo pourrie, logement douteux, galères en série : racontez vos vacances les plus ratées.',
    difficulty: 'facile',
    wordPool: ['hôtel', 'plage', 'valise', 'avion', 'pluie', 'camping', 'coup de soleil', 'réservation', 'voyage', 'été', 'piscine', 'moustique'],
  },
  {
    id: 'ess-cuisine-dimanche',
    packId: 'essentiels',
    title: 'La cuisine du dimanche',
    description: 'Le plat de mamie, le rôti qui brûle, les recettes de famille : qui cuisine quoi le dimanche ?',
    difficulty: 'facile',
    wordPool: ['poulet', 'four', 'recette', 'mamie', 'dessert', 'gâteau', 'frites', 'marché', 'table', 'famille', 'rôti', 'vaisselle'],
  },
  {
    id: 'ess-transports',
    packId: 'essentiels',
    title: 'Les transports en commun',
    description: 'Retards, grèves, voisins de siège insolites : partagez vos aventures dans les transports.',
    difficulty: 'facile',
    wordPool: ['métro', 'bus', 'retard', 'ticket', 'grève', 'train', 'quai', 'station', 'contrôleur', 'heure de pointe', 'siège', 'correspondance'],
  },
  {
    id: 'ess-courses',
    packId: 'essentiels',
    title: 'Faire les courses',
    description: 'Liste oubliée, caisse interminable, achats imprévus : le grand moment du supermarché.',
    difficulty: 'facile',
    wordPool: ['supermarché', 'caddie', 'caisse', 'liste', 'promo', 'pain', 'lait', "file d'attente", 'sac', 'prix', 'rayon', 'fruits'],
  },
  {
    id: 'ess-reveil-matin',
    packId: 'essentiels',
    title: 'Le réveil du matin',
    description: 'Lève-tôt ou marmotte ? Décrivez vos matins, des rituels sacrés aux réveils catastrophes.',
    difficulty: 'moyen',
    wordPool: ['réveil', 'café', 'douche', 'lit', 'alarme', 'petit-déjeuner', 'sommeil', 'fatigue', 'oreiller', 'dents', 'matin', 'tartine'],
  },
  {
    id: 'ess-meteo-saisons',
    packId: 'essentiels',
    title: 'La météo et les saisons',
    description: 'Canicule, déluge, premier flocon : chacun a son avis sur le temps qu’il fait.',
    difficulty: 'moyen',
    wordPool: ['pluie', 'soleil', 'froid', 'chaud', 'neige', 'parapluie', 'orage', 'été', 'hiver', 'nuage', 'vent', 'température'],
  },
  {
    id: 'ess-voisins',
    packId: 'essentiels',
    title: 'Les voisins',
    description: 'Le voisin bruyant, la gardienne qui sait tout, les colis égarés : la vie d’immeuble.',
    difficulty: 'facile',
    wordPool: ['bruit', 'immeuble', 'palier', 'ascenseur', 'colis', 'musique', 'mur', 'fête', 'chien', 'escalier', 'gardien', 'plainte'],
  },
  {
    id: 'ess-menage-corvees',
    packId: 'essentiels',
    title: 'Le ménage et les corvées',
    description: 'Qui fait quoi à la maison ? Les techniques d’évitement et les drames de la vaisselle.',
    difficulty: 'moyen',
    wordPool: ['aspirateur', 'vaisselle', 'poussière', 'linge', 'poubelle', 'balai', 'lessive', 'salle de bain', 'rangement', 'éponge', 'frigo', 'repassage'],
  },

  // ─── Pack 2 : Entre Potes et Sans Filtre (2,99 €) ─────────────────────────────
  {
    id: 'pot-soirees',
    packId: 'pack_entre_potes',
    title: 'Les soirées entre potes',
    description: 'Les soirées mémorables, celles qu’on préfère oublier et les lendemains difficiles.',
    difficulty: 'moyen',
    wordPool: ['apéro', 'bière', 'musique', 'danse', 'canapé', 'pizza', 'voisins', 'lendemain', 'verre', 'playlist', 'minuit', 'chips'],
  },
  {
    id: 'pot-vannes-surnoms',
    packId: 'pack_entre_potes',
    title: 'Les vannes et les surnoms',
    description: 'Les surnoms qui collent à la peau et les vannes qui ont dépassé les bornes.',
    difficulty: 'moyen',
    wordPool: ['blague', 'rire', 'surnom', 'moquerie', 'vexé', 'humour', 'chambrer', 'copain', 'honte', 'lourd', 'répartie', 'gênant'],
  },
  {
    id: 'pot-retardataires',
    packId: 'pack_entre_potes',
    title: 'Les retardataires chroniques',
    description: 'Excuses légendaires et attentes interminables : faites le procès des éternels en retard.',
    difficulty: 'moyen',
    wordPool: ['retard', 'excuse', 'montre', 'heure', 'attendre', 'message', 'bouchons', 'rendez-vous', 'minute', 'ponctuel', 'réveil', 'oubli'],
  },
  {
    id: 'pot-galeres-weekend',
    packId: 'pack_entre_potes',
    title: 'Les galères du week-end',
    description: 'Panne, clés perdues, plans annulés : le week-end qui devait être parfait.',
    difficulty: 'moyen',
    wordPool: ['samedi', 'dimanche', 'panne', 'gueule de bois', 'pluie', 'voiture', 'clés', 'téléphone', 'batterie', 'annulation', 'fatigue', 'lundi'],
  },
  {
    id: 'pot-coeur',
    packId: 'pack_entre_potes',
    title: 'Les histoires de cœur',
    description: 'Premiers rendez-vous ratés, ex envahissants, coups de foudre : sans filtre.',
    difficulty: 'difficile',
    wordPool: ['ex', 'rupture', 'rendez-vous', 'message', 'cœur', 'couple', 'jalousie', 'appli', 'célibataire', 'bisou', 'amour', 'larmes'],
  },
  {
    id: 'pot-colocation',
    packId: 'pack_entre_potes',
    title: 'La colocation',
    description: 'Le coloc qui ne fait jamais la vaisselle, les factures, les invités surprises.',
    difficulty: 'moyen',
    wordPool: ['loyer', 'vaisselle', 'frigo', 'salle de bain', 'colocataire', 'bruit', 'courses', 'ménage', 'clés', 'factures', 'invités', 'salon'],
  },
  {
    id: 'pot-groupe-discussion',
    packId: 'pack_entre_potes',
    title: 'Le groupe de discussion',
    description: 'Le groupe de la bande : vocaux de 5 minutes, sondages ignorés et messages à 3 h du matin.',
    difficulty: 'difficile',
    wordPool: ['message', 'notification', 'vocal', 'emoji', 'sticker', 'silence', 'sondage', 'admin', 'vu', 'photo', 'spam', 'répondre'],
  },
  {
    id: 'pot-road-trip',
    packId: 'pack_entre_potes',
    title: 'Le road trip entre amis',
    description: 'Qui conduit, qui choisit la musique, qui s’est perdu : le road trip de légende.',
    difficulty: 'facile',
    wordPool: ['voiture', 'autoroute', 'essence', 'péage', 'GPS', 'playlist', 'aire', 'camping', 'conducteur', 'bouchons', 'carte', 'sandwich'],
  },

  // ─── Pack 3 : Culture, Ciné et Pop (2,99 €) ───────────────────────────────────
  {
    id: 'pop-films-cultes',
    packId: 'pack_culture_pop',
    title: 'Les films cultes',
    description: 'Les répliques qu’on connaît par cœur, les fins qui ont tout changé, les nanars assumés.',
    difficulty: 'moyen',
    wordPool: ['film', 'cinéma', 'acteur', 'popcorn', 'réalisateur', 'scène', 'réplique', 'Oscar', 'salle', 'écran', 'héros', 'fin'],
  },
  {
    id: 'pop-series',
    packId: 'pack_culture_pop',
    title: 'Les séries à binger',
    description: 'Les nuits blanches devant « encore un épisode » et les spoilers impardonnables.',
    difficulty: 'moyen',
    wordPool: ['série', 'épisode', 'saison', 'Netflix', 'spoiler', 'personnage', 'canapé', 'cliffhanger', 'plateforme', 'abonnement', 'nuit', 'générique'],
  },
  {
    id: 'pop-musique-concerts',
    packId: 'pack_culture_pop',
    title: 'La musique et les concerts',
    description: 'Premier concert, festival sous la pluie, chanson honteuse qu’on écoute en boucle.',
    difficulty: 'moyen',
    wordPool: ['chanson', 'concert', 'chanteur', 'album', 'guitare', 'festival', 'rap', 'scène', 'playlist', 'écouteurs', 'refrain', 'danse'],
  },
  {
    id: 'pop-jeux-video',
    packId: 'pack_culture_pop',
    title: 'Les jeux vidéo',
    description: 'Les boss impossibles, les nuits en ligne, la console de notre enfance.',
    difficulty: 'facile',
    wordPool: ['console', 'manette', 'niveau', 'joueur', 'partie', 'écran', 'boss', 'PlayStation', 'sauvegarde', 'en ligne', 'perdre', 'gagner'],
  },
  {
    id: 'pop-reseaux-sociaux',
    packId: 'pack_culture_pop',
    title: 'Les réseaux sociaux',
    description: 'Stories, influenceurs, algorithmes : notre vie numérique sans tabou.',
    difficulty: 'difficile',
    wordPool: ['like', 'story', 'abonnés', 'influenceur', 'photo', 'vidéo', 'TikTok', 'Instagram', 'commentaire', 'filtre', 'publication', 'algorithme'],
  },
  {
    id: 'pop-super-heros',
    packId: 'pack_culture_pop',
    title: 'Les super-héros',
    description: 'Quel pouvoir choisir, quel héros est surcoté, quel méchant avait raison ?',
    difficulty: 'facile',
    wordPool: ['pouvoir', 'cape', 'méchant', 'Marvel', 'Batman', 'sauver', 'masque', 'costume', 'voler', 'force', 'ville', 'film'],
  },
  {
    id: 'pop-tele-realite',
    packId: 'pack_culture_pop',
    title: 'La télé-réalité',
    description: 'Les clashs, les éliminations, les candidats qu’on adore détester.',
    difficulty: 'moyen',
    wordPool: ['candidat', 'émission', 'élimination', 'clash', 'villa', 'caméra', 'télévision', 'buzz', 'couple', 'aventure', 'vote', 'célèbre'],
  },
  {
    id: 'pop-dessins-animes',
    packId: 'pack_culture_pop',
    title: 'Les dessins animés de notre enfance',
    description: 'Les génériques qu’on chante encore, les héros du mercredi après-midi.',
    difficulty: 'facile',
    wordPool: ['Disney', 'princesse', 'enfance', 'mercredi', 'télé', 'générique', 'personnage', 'chanson', 'animal', 'héros', 'cassette', 'goûter'],
  },

  // ─── Pack 4 : Piège Absolu (Mots Ultra-Courants) (3,99 €) ────────────────────
  {
    id: 'abs-journee-hier',
    packId: 'pack_piege_absolu',
    title: 'Raconte ta journée d’hier',
    description: 'Du réveil au coucher, sans rien oublier… et sans dire les mots que tout le monde dit.',
    difficulty: 'difficile',
    wordPool: ['hier', 'matin', 'soir', 'faire', 'aller', 'vraiment', 'ensuite', 'manger', 'travail', 'maison', 'beaucoup', 'temps'],
  },
  {
    id: 'abs-projets-weekend',
    packId: 'pack_piege_absolu',
    title: 'Tes projets pour le week-end',
    description: 'Programme chargé ou grasse matinée ? Défendez vos plans du week-end.',
    difficulty: 'difficile',
    wordPool: ['week-end', 'samedi', 'dimanche', 'peut-être', 'aller', 'voir', 'faire', 'envie', 'sortir', 'prévu', 'rester', 'amis'],
  },
  {
    id: 'abs-gouts',
    packId: 'pack_piege_absolu',
    title: 'Ce que tu aimes et détestes',
    description: 'Goûts, dégoûts et avis tranchés. Argumentez… sans les mots de l’argumentation.',
    difficulty: 'extreme',
    wordPool: ['aimer', 'détester', 'adorer', 'trop', 'préférer', 'bon', 'nul', 'vraiment', 'toujours', 'jamais', 'goût', 'genre'],
  },
  {
    id: 'abs-enfance',
    packId: 'pack_piege_absolu',
    title: 'Tes souvenirs d’enfance',
    description: 'Les bêtises, les copains, les vacances chez les grands-parents.',
    difficulty: 'difficile',
    wordPool: ['petit', 'enfant', 'école', 'parents', 'souvenir', 'jouer', 'maison', 'quand', 'avant', 'copain', 'vacances', 'toujours'],
  },
  {
    id: 'abs-famille',
    packId: 'pack_piege_absolu',
    title: 'Ta famille',
    description: 'Repas de famille, traditions, personnages hauts en couleur : présentez votre tribu.',
    difficulty: 'difficile',
    wordPool: ['mère', 'père', 'frère', 'sœur', 'parents', 'famille', 'maison', 'enfant', 'grand-mère', 'cousin', 'Noël', 'ensemble'],
  },
  {
    id: 'abs-travail-etudes',
    packId: 'pack_piege_absolu',
    title: 'Le travail ou les études',
    description: 'Collègues, profs, réunions et examens : racontez votre quotidien sans les mots du quotidien.',
    difficulty: 'difficile',
    wordPool: ['travail', 'bureau', 'chef', 'cours', 'collègue', 'réunion', 'journée', 'examen', 'fatigué', 'heure', 'argent', 'projet'],
  },
  {
    id: 'abs-loto',
    packId: 'pack_piege_absolu',
    title: 'Si tu gagnais au loto',
    description: 'Que feriez-vous de vos millions ? Rêvez grand, mais parlez petit.',
    difficulty: 'difficile',
    wordPool: ['argent', 'maison', 'acheter', 'voyage', 'million', 'gagner', 'voiture', 'rêve', 'partir', 'donner', 'loto', 'travail'],
  },
  {
    id: 'abs-avis-sur-tout',
    packId: 'pack_piege_absolu',
    title: 'Ton avis sur tout et rien',
    description: 'Débat libre. Les mots interdits sont ceux qu’on utilise dans chaque phrase. Bon courage.',
    difficulty: 'extreme',
    wordPool: ['oui', 'non', 'penser', 'trouver', 'genre', 'chose', 'truc', 'normal', 'sûr', 'savoir', 'dire', 'bien'],
  },
];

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

// ─── Générateur de Sujets Personnalisés (Pass Hôte VIP) ─────────────────────────

export const CUSTOM_THEME_MIN_LENGTH = 3;
export const CUSTOM_THEME_MAX_LENGTH = 48;
/** Taille du vivier généré : 2 joueurs x 5 mots sans recouvrement + marge. */
const CUSTOM_POOL_SIZE = 14;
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
 * Le vivier contient d'abord les mots-clés du thème (les pièges les plus naturels), puis les mots des
 * familles sémantiques détectées, complétés si besoin par des mots de conversation ultra-courants.
 * Chaque joueur reçoit ensuite 5 mots progressifs tirés de ce vivier (1 mot initial + 4 mots
 * d'escalade), différents de ceux de son adversaire.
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
    description: `Sujet personnalisé autour de « ${theme} ». Racontez, débattez, chambrez… sans tomber dans vos propres pièges.`,
    difficulty: families.length === 0 ? 'extreme' : usedGenericFiller ? 'difficile' : 'moyen',
    wordPool: pool,
  };
}
