/**
 * Lexique du Générateur de Sujets Personnalisés (Pass Hôte VIP).
 * Chaque famille sémantique est activée quand un mot du thème saisi correspond à l'un de ses
 * déclencheurs (forme normalisée, sans accents). Ses mots alimentent le vivier des mots à faire deviner.
 */
export interface LexiconFamily {
  id: string;
  triggers: readonly string[];
  words: readonly string[];
}

export const LEXICON_FAMILIES: readonly LexiconFamily[] = [
  {
    id: 'voiture',
    triggers: ['voiture', 'auto', 'route', 'roadtrip', 'road', 'conduire', 'conduite', 'permis', 'autoroute', 'moto', 'camion', 'covoiturage', 'van'],
    words: ['autoroute', 'essence', 'péage', 'volant', 'GPS', 'bouchons', 'aire de repos', 'conducteur', 'klaxon', 'radar', 'parking', 'ceinture'],
  },
  {
    id: 'voyage',
    triggers: ['voyage', 'vacance', 'trip', 'avion', 'aeroport', 'hotel', 'valise', 'tourisme', 'sejour', 'etranger', 'vol', 'backpack'],
    words: ['valise', 'avion', 'passeport', 'hôtel', 'souvenir', 'billet', 'aéroport', 'guide', 'photo', 'carte', 'visite', 'décalage'],
  },
  {
    id: 'fete',
    triggers: ['soiree', 'fete', 'apero', 'anniversaire', 'party', 'boite', 'club', 'teuf', 'bal'],
    words: ['musique', 'danse', 'verre', 'invités', 'minuit', 'playlist', 'apéro', 'cadeau', 'voisins', 'lendemain', 'bougies', 'ambiance'],
  },
  {
    id: 'repas',
    triggers: ['repas', 'cuisine', 'diner', 'dejeuner', 'manger', 'recette', 'restaurant', 'resto', 'brunch', 'pique', 'barbecue', 'bbq', 'gastronomie'],
    words: ['assiette', 'recette', 'four', 'dessert', 'sauce', 'table', 'couteau', 'faim', 'plat', 'cuisinier', 'épices', 'vaisselle'],
  },
  {
    id: 'montagne_fromage',
    triggers: ['raclette', 'fondue', 'tartiflette', 'fromage', 'ski', 'chalet', 'neige', 'hiver', 'station', 'savoie'],
    words: ['fromage', 'pommes de terre', 'charcuterie', 'appareil', 'chalet', 'ski', 'neige', 'vin blanc', 'montagne', 'cornichons', 'poêlon', 'fondu'],
  },
  {
    id: 'plage',
    triggers: ['plage', 'mer', 'ocean', 'ete', 'surf', 'bronzer', 'piscine', 'ile', 'croisiere', 'camping'],
    words: ['sable', 'vagues', 'crème solaire', 'serviette', 'maillot', 'parasol', 'glace', 'coquillage', 'baignade', 'bronzage', 'été', 'soleil'],
  },
  {
    id: 'sport',
    triggers: ['sport', 'foot', 'football', 'match', 'gym', 'course', 'running', 'velo', 'tennis', 'basket', 'rugby', 'marathon', 'muscu', 'fitness', 'yoga', 'natation'],
    words: ['ballon', 'équipe', 'match', 'entraînement', 'sueur', 'muscles', 'victoire', 'arbitre', 'stade', 'score', 'coach', 'vestiaire'],
  },
  {
    id: 'musique',
    triggers: ['musique', 'concert', 'festival', 'chanson', 'karaoke', 'groupe', 'rap', 'rock', 'dj', 'chant', 'opera'],
    words: ['chanson', 'scène', 'micro', 'refrain', 'guitare', 'public', 'chanteur', 'rythme', 'paroles', 'album', 'son', 'billet'],
  },
  {
    id: 'ecran',
    triggers: ['film', 'cinema', 'serie', 'netflix', 'tele', 'television', 'tv', 'streaming', 'documentaire', 'anime', 'manga'],
    words: ['écran', 'épisode', 'acteur', 'popcorn', 'saison', 'télécommande', 'spoiler', 'canapé', 'scène', 'générique', 'personnage', 'histoire'],
  },
  {
    id: 'jeux',
    triggers: ['jeu', 'jeux', 'gaming', 'console', 'gamer', 'partie', 'plateau', 'cartes', 'escape', 'casino'],
    words: ['manette', 'niveau', 'partie', 'gagner', 'perdre', 'règles', 'dés', 'score', 'équipe', 'tricher', 'joueur', 'tour'],
  },
  {
    id: 'travail',
    triggers: ['travail', 'boulot', 'bureau', 'job', 'entreprise', 'reunion', 'collegue', 'stage', 'teletravail', 'patron', 'entretien', 'carriere', 'afterwork'],
    words: ['chef', 'réunion', 'collègue', 'ordinateur', 'mail', 'salaire', 'pause', 'projet', 'café', 'horaires', 'contrat', 'open space'],
  },
  {
    id: 'ecole',
    triggers: ['ecole', 'college', 'lycee', 'fac', 'universite', 'etude', 'examen', 'bac', 'prof', 'cours', 'classe', 'rentree', 'partiel'],
    words: ['professeur', 'examen', 'cahier', 'note', 'classe', 'récré', 'devoirs', 'cartable', 'tableau', 'cantine', 'bulletin', 'révisions'],
  },
  {
    id: 'famille',
    triggers: ['famille', 'parent', 'enfant', 'bebe', 'mariage', 'cousin', 'frere', 'soeur', 'mere', 'pere', 'naissance', 'grands'],
    words: ['parents', 'enfants', 'cousins', 'repas', 'photos', 'mariage', 'bébé', 'grand-mère', 'souvenirs', 'dispute', 'tradition', 'maison'],
  },
  {
    id: 'amour',
    triggers: ['amour', 'couple', 'rencontre', 'date', 'rendez', 'crush', 'drague', 'valentin', 'celibat', 'celibataire', 'tinder', 'romance'],
    words: ['rendez-vous', 'cœur', 'bisou', 'message', 'couple', 'fleurs', 'restaurant', 'regard', 'sourire', 'jalousie', 'première fois', 'romantique'],
  },
  {
    id: 'animaux',
    triggers: ['animal', 'animaux', 'chien', 'chat', 'zoo', 'ferme', 'cheval', 'oiseau', 'poisson', 'safari', 'veto'],
    words: ['chien', 'chat', 'croquettes', 'laisse', 'poils', 'vétérinaire', 'balade', 'oiseau', 'cage', 'câlin', 'queue', 'griffes'],
  },
  {
    id: 'argent',
    triggers: ['argent', 'achat', 'shopping', 'solde', 'banque', 'budget', 'loto', 'riche', 'economie', 'prix', 'magasin', 'promo'],
    words: ['argent', 'prix', 'carte bancaire', 'promo', 'magasin', 'acheter', 'budget', 'cher', 'facture', 'économies', 'panier', 'soldes'],
  },
  {
    id: 'sante',
    triggers: ['sante', 'medecin', 'hopital', 'malade', 'docteur', 'pharmacie', 'dentiste', 'urgence', 'grippe', 'rhume'],
    words: ['médecin', 'fièvre', 'pharmacie', 'ordonnance', 'douleur', 'rendez-vous', 'piqûre', 'lit', 'tousser', 'repos', 'urgence', 'médicament'],
  },
  {
    id: 'tech',
    triggers: ['telephone', 'portable', 'smartphone', 'ordi', 'ordinateur', 'internet', 'wifi', 'appli', 'tech', 'instagram', 'tiktok', 'selfie', 'ia'],
    words: ['écran', 'batterie', 'chargeur', 'wifi', 'application', 'notification', 'photo', 'message', 'mot de passe', 'mise à jour', 'réseau', 'selfie'],
  },
  {
    id: 'nature',
    triggers: ['nature', 'foret', 'randonnee', 'rando', 'campagne', 'lac', 'riviere', 'jardin', 'bivouac', 'montagne', 'camping'],
    words: ['tente', 'arbres', 'feu de camp', 'sac à dos', 'moustiques', 'chemin', 'étoiles', 'lampe', 'rivière', 'boussole', 'marche', 'insectes'],
  },
  {
    id: 'ville',
    triggers: ['ville', 'metro', 'bus', 'transport', 'train', 'tram', 'paris', 'trajet', 'taxi', 'gare', 'rer'],
    words: ['métro', 'ticket', 'retard', 'quai', 'foule', 'trottoir', 'embouteillage', 'station', 'gare', 'vélo', 'correspondance', 'grève'],
  },
  {
    id: 'noel',
    triggers: ['noel', 'fetes', 'reveillon', 'cadeau', 'sapin', 'decembre', 'nouvel'],
    words: ['sapin', 'cadeaux', 'guirlande', 'dinde', 'bûche', 'Père Noël', 'famille', 'réveillon', 'neige', 'chocolat', 'emballage', 'champagne'],
  },
  {
    id: 'maison',
    triggers: ['maison', 'demenagement', 'demenager', 'appart', 'appartement', 'bricolage', 'deco', 'travaux', 'coloc', 'colocation', 'jardinage'],
    words: ['cartons', 'meubles', 'peinture', 'perceuse', 'clés', 'voisins', 'loyer', 'canapé', 'étagère', 'déco', 'cuisine', 'visite'],
  },
  {
    id: 'sommeil',
    triggers: ['nuit', 'sommeil', 'dormir', 'reve', 'cauchemar', 'sieste', 'insomnie', 'reveil'],
    words: ['lit', 'oreiller', 'rêve', 'couette', 'réveil', 'fatigue', 'ronfler', 'pyjama', 'sieste', 'bâiller', 'noir', 'matin'],
  },
  {
    id: 'meteo',
    triggers: ['meteo', 'pluie', 'orage', 'canicule', 'froid', 'chaleur', 'tempete', 'automne', 'printemps', 'saison'],
    words: ['pluie', 'soleil', 'nuages', 'parapluie', 'vent', 'température', 'chaud', 'froid', 'orage', 'saison', 'ciel', 'degrés'],
  },
];

/** Mots de conversation ultra-courants, utilisés pour compléter un vivier trop court. */
export const GENERIC_TRAP_WORDS: readonly string[] = [
  'vraiment', 'genre', 'truc', 'trop', 'toujours', 'jamais', 'souvenir', 'moment',
  'faire', 'fois', 'aimer', 'super', 'beaucoup', 'ensemble', 'histoire', 'temps',
];

export const THEME_STOPWORDS: ReadonlySet<string> = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'en', 'au', 'aux', 'et', 'ou', 'a', 'pour',
  'par', 'sur', 'avec', 'sans', 'dans', 'entre', 'ma', 'mon', 'mes', 'ta', 'ton', 'tes', 'sa',
  'son', 'ses', 'nos', 'vos', 'notre', 'votre', 'leur', 'leurs', 'ce', 'cet', 'cette', 'ces',
  'chez', 'qui', 'que', 'quoi', 'plus', 'moins', 'tres', 'tout', 'tous', 'toute', 'toutes',
  'the', 'of', 'and', 'est', 'sont', 'pas', 'mais', 'donc', 'car', 'quand', 'comme',
]);
