/**
 * Mots à faire deviner, 30 par thème (identifiant du thème → mots).
 * Contraintes vérifiées par `npm test` : au moins 30 mots, aucun doublon après normalisation
 * (casse, accents, article, pluriel), et assez de mots absents du titre et de la description.
 */
export const THEME_WORDS: Readonly<Record<string, readonly string[]>> = {
  // ─── Essentiels du quotidien ──────────────────────────────────────────────────
  'ess-pires-vacances': [
    'hôtel', 'plage', 'valise', 'avion', 'pluie', 'camping', 'coup de soleil', 'réservation', 'voyage', 'été',
    'piscine', 'moustique', 'tente', 'crème solaire', 'bouée', 'passeport', 'aéroport', 'douane', 'méduse',
    'embouteillage', 'location', 'carte postale', 'maillot de bain', 'parasol', 'glace', 'sable', 'randonnée',
    'guide', 'tongs', 'vol annulé',
  ],
  'ess-cuisine-dimanche': [
    'poulet', 'four', 'recette', 'mamie', 'dessert', 'gâteau', 'frites', 'marché', 'table', 'famille', 'rôti',
    'vaisselle', 'tablier', 'casserole', 'poêle', 'louche', 'fromage', 'nappe', 'apéritif', 'gigot', 'purée',
    'tarte', 'sauce', 'pot-au-feu', 'couverts', 'sieste', 'digestif', 'cuisinière', 'blanquette', 'pâtes',
  ],
  'ess-transports': [
    'métro', 'bus', 'retard', 'ticket', 'grève', 'train', 'quai', 'station', 'contrôleur', 'heure de pointe',
    'siège', 'correspondance', 'tramway', 'RER', 'portique', 'escalator', 'plan', 'terminus', 'rame', 'wagon',
    'amende', 'abonnement', 'poussette', 'banquette', 'chauffeur', 'arrêt', 'horaire', 'sonnerie',
    'accordéoniste', 'strapontin',
  ],
  'ess-courses': [
    'supermarché', 'caddie', 'caisse', 'liste', 'promo', 'pain', 'lait', "file d'attente", 'sac', 'prix',
    'rayon', 'fruits', 'code-barres', 'balance', 'légumes', 'surgelés', 'parking', 'carte de fidélité',
    'monnaie', 'boucherie', 'yaourt', 'œufs', 'céréales', 'papier toilette', 'vigile', 'tapis roulant',
    'carte bancaire', 'drive', 'boulangerie', 'riz',
  ],
  'ess-reveil-matin': [
    'réveil', 'café', 'douche', 'lit', 'alarme', 'petit-déjeuner', 'sommeil', 'fatigue', 'oreiller', 'dents',
    'matin', 'tartine', 'brosse à dents', 'pyjama', 'couette', 'bâillement', 'rideau', 'céréales', 'confiture',
    'bol', 'miroir', 'rasoir', 'maquillage', 'chaussettes', 'grasse matinée', 'croissant', "jus d'orange",
    'radio', 'coiffure', 'cartable',
  ],
  'ess-meteo-saisons': [
    'pluie', 'soleil', 'froid', 'chaud', 'neige', 'parapluie', 'orage', 'été', 'hiver', 'nuage', 'vent',
    'température', 'printemps', 'automne', 'brouillard', 'grêle', 'arc-en-ciel', 'éclair', 'tonnerre',
    'verglas', 'tempête', 'bonhomme de neige', 'gants', 'écharpe', 'ventilateur', 'chauffage', 'feuilles mortes',
    'thermomètre', 'bulletin météo', 'inondation',
  ],
  'ess-voisins': [
    'bruit', 'immeuble', 'palier', 'ascenseur', 'colis', 'musique', 'mur', 'fête', 'chien', 'escalier',
    'gardien', 'plainte', 'interphone', 'boîte aux lettres', 'balcon', 'perceuse', 'paillasson', 'digicode',
    'cave', 'local à vélos', 'syndic', 'travaux', 'talons', 'sonnette', 'judas', 'barbecue', 'sucre', 'hall',
    'tondeuse', 'déménagement',
  ],
  'ess-menage-corvees': [
    'aspirateur', 'vaisselle', 'poussière', 'linge', 'poubelle', 'balai', 'lessive', 'salle de bain',
    'rangement', 'éponge', 'frigo', 'repassage', 'serpillière', 'lave-vaisselle', 'chiffon', 'plumeau',
    'toilettes', 'fer à repasser', 'tri sélectif', 'étendoir', 'gants en caoutchouc', 'javel', 'planning',
    'vitres', 'désordre', 'lave-linge', 'seau', 'tapis', 'miettes', 'matelas',
  ],

  // ─── Nature et animaux ────────────────────────────────────────────────────────
  'nat-ferme': [
    'vache', 'cochon', 'poule', 'coq', 'mouton', 'chèvre', 'cheval', 'âne', 'lapin', 'canard', 'dindon',
    'fermier', 'foin', 'grange', 'étable', 'fourche', 'poussin', 'épouvantail', 'champ', 'blé', 'moisson',
    'botte de paille', 'enclos', 'abreuvoir', 'moulin', 'ruche', 'veau', 'fumier', 'lait', 'agneau',
  ],
  'nat-sauvages': [
    'lion', 'tigre', 'éléphant', 'girafe', 'zèbre', 'singe', 'gorille', 'crocodile', 'hippopotame',
    'rhinocéros', 'panthère', 'guépard', 'ours', 'loup', 'renard', 'kangourou', 'koala', 'panda', 'pingouin',
    'phoque', 'morse', 'chameau', 'serpent', 'perroquet', 'aigle', 'autruche', 'hyène', 'lynx', 'paresseux',
    'flamant rose',
  ],
  'nat-mer': [
    'requin', 'baleine', 'dauphin', 'pieuvre', 'méduse', 'crabe', 'homard', 'crevette', 'étoile de mer',
    'hippocampe', 'tortue', 'raie', 'poisson-clown', 'oursin', 'algue', 'coquillage', 'plongeur', 'tuba',
    'palmes', 'sous-marin', 'trésor', 'sirène', 'ancre', 'moule', 'sardine', 'anguille', 'perle', 'bulle',
    'scaphandre', 'calamar',
  ],
  'nat-petites-betes': [
    'fourmi', 'abeille', 'guêpe', 'mouche', 'moustique', 'papillon', 'chenille', 'coccinelle', 'araignée',
    'toile', 'escargot', 'limace', 'ver de terre', 'sauterelle', 'criquet', 'libellule', 'scarabée', 'cafard',
    'puce', 'tique', 'frelon', 'mille-pattes', 'luciole', 'cigale', 'chrysalide', 'fourmilière', 'piqûre',
    'antenne', 'mante religieuse', 'bourdon',
  ],
  'nat-jardin': [
    'tomate', 'carotte', 'salade', 'radis', 'citrouille', 'fraise', 'pommier', 'rosier', 'tulipe', 'tournesol',
    'pelouse', 'tondeuse', 'arrosoir', 'tuyau', 'râteau', 'pelle', 'brouette', 'graine', 'terre', 'compost',
    'haie', 'sécateur', 'serre', 'nain de jardin', 'balançoire', 'mauvaise herbe', 'cabane', 'hamac', 'bêche',
    'pissenlit',
  ],
  'nat-montagne': [
    'ski', 'piste', 'télésiège', 'luge', 'avalanche', 'glacier', 'neige', 'refuge', 'sac à dos', 'gourde',
    'boussole', 'bâtons', 'marmotte', 'chamois', 'sapin', 'cascade', 'lac', 'fondue', 'raclette',
    'téléphérique', 'crampons', 'corde', 'alpiniste', 'vallée', 'col', 'grotte', 'moniteur', 'forfait', 'écho',
    'edelweiss',
  ],
  'nat-ciel': [
    'lune', 'soleil', 'Mars', 'Saturne', 'astronaute', 'galaxie', 'comète', 'météorite', 'satellite',
    'télescope', 'trou noir', 'extraterrestre', 'soucoupe volante', 'constellation', 'éclipse', 'nuage', 'avion',
    'cerf-volant', 'montgolfière', 'oiseau', 'Voie lactée', 'étoile filante', 'apesanteur',
    'combinaison spatiale', 'station spatiale', 'Terre', 'gravité', 'horizon', 'aurore boréale', 'crépuscule',
  ],
  'nat-compagnie': [
    'croquettes', 'laisse', 'collier', 'niche', 'litière', 'gamelle', 'hamster', "cochon d'Inde", 'perruche',
    'tortue', 'aquarium', 'vétérinaire', 'griffes', 'ronronnement', 'aboiement', 'os', 'balle', 'panier', 'puce',
    'toilettage', 'chiot', 'chaton', 'lapin nain', 'cage', 'roue', 'moustaches', 'pâtée', 'caresse', 'dressage',
    'furet',
  ],

  // ─── Entre potes ──────────────────────────────────────────────────────────────
  'pot-soirees': [
    'apéro', 'bière', 'musique', 'danse', 'canapé', 'pizza', 'voisins', 'lendemain', 'verre', 'playlist',
    'minuit', 'chips', 'karaoké', 'cocktail', 'glaçons', 'enceinte', 'ballons', 'déguisement', 'jeu de société',
    'taxi', 'DJ', 'bougies', 'confettis', 'barbecue', 'cartes', 'tire-bouchon', 'piste de danse', 'invitation',
    'gueule de bois', 'vestiaire',
  ],
  'pot-vannes-surnoms': [
    'blague', 'rire', 'surnom', 'moquerie', 'vexé', 'humour', 'chambrer', 'copain', 'honte', 'lourd', 'répartie',
    'gênant', 'imitation', 'grimace', 'fou rire', "clin d'œil", 'second degré', 'gaffe', 'chute', 'calembour',
    'jeu de mots', 'mème', 'bêtise', 'farce', "poisson d'avril", 'caméra cachée', 'susceptible',
    'coussin péteur', 'applaudissements', 'provocation',
  ],
  'pot-retardataires': [
    'retard', 'excuse', 'montre', 'heure', 'attendre', 'message', 'bouchons', 'rendez-vous', 'minute',
    'ponctuel', 'réveil', 'oubli', 'horloge', 'chronomètre', "panne d'oreiller", 'agenda', 'calendrier',
    'impatience', 'promesse', 'trottinette', 'sueur', 'sablier', "quart d'heure", 'appel manqué', 'GPS',
    'raccourci', 'taxi', 'vélo', "file d'attente", 'fuseau horaire',
  ],
  'pot-galeres-weekend': [
    'samedi', 'dimanche', 'panne', 'gueule de bois', 'pluie', 'voiture', 'clés', 'téléphone', 'batterie',
    'annulation', 'fatigue', 'lundi', 'serrurier', 'dépanneuse', 'crevaison', 'roue de secours', 'chargeur',
    'Wi-Fi', "fuite d'eau", 'plombier', 'coupure de courant', 'frigo vide', 'livraison', 'insomnie', 'migraine',
    'parapluie', 'assurance', 'essence', 'amende', 'pharmacie de garde',
  ],
  'pot-coeur': [
    'ex', 'rupture', 'rendez-vous', 'message', 'cœur', 'couple', 'jalousie', 'appli', 'célibataire', 'bisou',
    'amour', 'larmes', 'bouquet', 'chocolats', 'Saint-Valentin', 'bague', 'mariage', "lettre d'amour",
    'dîner aux chandelles', 'papillons dans le ventre', 'flirt', 'câlin', 'crush', 'fiançailles', 'lune de miel',
    'déclaration', 'rose rouge', 'slow', 'poème', 'belle-mère',
  ],
  'pot-colocation': [
    'loyer', 'vaisselle', 'frigo', 'salle de bain', 'colocataire', 'bruit', 'courses', 'ménage', 'clés',
    'factures', 'invités', 'salon', 'bail', 'caution', 'propriétaire', 'étagère', 'post-it', 'tableau des tâches',
    'cagnotte', 'canapé-lit', 'chambre', 'cuisine', 'poubelles', 'règlement', 'internet', 'eau chaude',
    'machine à laver', 'bocal', 'étiquette', 'tour de rôle',
  ],
  'pot-groupe-discussion': [
    'message', 'notification', 'vocal', 'emoji', 'sticker', 'silence', 'sondage', 'admin', 'vu', 'photo', 'spam',
    'répondre', 'GIF', "capture d'écran", 'mode silencieux', 'lien', 'réaction', 'pouce levé', 'mème',
    'anniversaire', 'renommer', 'épingler', 'archiver', 'appel vidéo', 'statut', 'double coche', 'batterie',
    'faute de frappe', 'correcteur', 'invitation',
  ],
  'pot-road-trip': [
    'voiture', 'autoroute', 'essence', 'péage', 'GPS', 'playlist', 'aire', 'camping', 'conducteur', 'bouchons',
    'carte', 'sandwich', 'coffre', 'glacière', 'van', 'auto-stop', 'radar', 'station-service', 'motel',
    'panneau', 'siège passager', 'ceinture', 'klaxon', 'permis', 'toit ouvrant', 'pique-nique', 'paysage',
    'radio', 'rétroviseur', 'embouteillage',
  ],

  // ─── Culture pop ──────────────────────────────────────────────────────────────
  'pop-films-cultes': [
    'film', 'cinéma', 'acteur', 'popcorn', 'réalisateur', 'scène', 'réplique', 'Oscar', 'salle', 'écran',
    'héros', 'fin', 'Titanic', 'Star Wars', 'Harry Potter', 'dinosaure', 'Le Roi Lion', 'bande-annonce', 'clap',
    'tapis rouge', 'cascadeur', 'effets spéciaux', 'remake', 'doublage', 'sous-titres', 'zombie', 'Astérix',
    'James Bond', 'Festival de Cannes', 'horreur',
  ],
  'pop-series': [
    'série', 'épisode', 'saison', 'Netflix', 'spoiler', 'personnage', 'canapé', 'cliffhanger', 'plateforme',
    'abonnement', 'nuit', 'générique', 'télécommande', 'sitcom', 'enquête', 'dragon', 'Game of Thrones',
    'Friends', 'Stranger Things', 'Casa de Papel', 'Lupin', 'mot de passe', 'plaid', 'flashback', 'rediffusion',
    'coffret DVD', 'fan', 'théorie', 'tueur en série', 'pause',
  ],
  'pop-musique-concerts': [
    'chanson', 'concert', 'chanteur', 'album', 'guitare', 'festival', 'rap', 'scène', 'playlist', 'écouteurs',
    'refrain', 'danse', 'piano', 'micro', 'violon', 'trompette', 'vinyle', 'Eurovision', 'tournée', 'autographe',
    'rock', 'opéra', 'clip', 'chorale', 'accordéon', 'harmonica', 'solfège', 'partition', 'saxophone', 'tambour',
  ],
  'pop-jeux-video': [
    'console', 'manette', 'niveau', 'joueur', 'partie', 'écran', 'boss', 'PlayStation', 'sauvegarde', 'en ligne',
    'perdre', 'gagner', 'Mario', 'Pokémon', 'Tetris', 'Minecraft', 'Fortnite', 'Zelda', 'Pac-Man', 'Game Boy',
    'joystick', 'vie', "pièce d'or", 'champignon', 'avatar', 'quête', 'épée', 'combo', 'triche', 'multijoueur',
  ],
  'pop-reseaux-sociaux': [
    'like', 'story', 'abonnés', 'influenceur', 'photo', 'vidéo', 'TikTok', 'Instagram', 'commentaire', 'filtre',
    'publication', 'algorithme', 'selfie', 'hashtag', 'live', 'partage', 'YouTube', 'Snapchat', 'tendance',
    'troll', 'profil', 'pseudo', 'compte privé', 'perche à selfie', 'placement de produit', 'viral', 'bloquer',
    'Facebook', 'swipe', 'messagerie',
  ],
  'pop-super-heros': [
    'pouvoir', 'cape', 'méchant', 'Marvel', 'Batman', 'sauver', 'masque', 'costume', 'voler', 'force', 'ville',
    'film', 'Superman', 'Spider-Man', 'Iron Man', 'Hulk', 'Wonder Woman', 'Wolverine', 'bouclier', 'marteau',
    "toile d'araignée", 'laser', 'invisibilité', 'identité secrète', 'bande dessinée', 'kryptonite', 'Joker',
    'armure', 'rayon', 'super-vitesse',
  ],
  'pop-tele-realite': [
    'candidat', 'émission', 'élimination', 'clash', 'villa', 'caméra', 'télévision', 'buzz', 'couple',
    'aventure', 'vote', 'célèbre', 'confessionnal', 'île', 'épreuve', 'totem', 'Koh-Lanta', 'Secret Story',
    'prime', 'animateur', 'jury', 'audition', 'Star Academy', 'coach', 'Top Chef', 'Pékin Express', 'trahison',
    'casting', 'paillettes', 'téléspectateur',
  ],
  'pop-dessins-animes': [
    'Disney', 'princesse', 'enfance', 'mercredi', 'télé', 'générique', 'personnage', 'chanson', 'animal',
    'héros', 'cassette', 'goûter', 'Mickey', 'Pikachu', 'Dragon Ball', "Bob l'éponge", 'Schtroumpf', 'Simpson',
    'Tom et Jerry', 'Scooby-Doo', 'Titeuf', 'Oui-Oui', 'Barbapapa', 'Totoro', 'Shrek', 'Bip Bip', 'Casimir',
    'Goldorak', 'Club Dorothée', 'Picsou',
  ],

  // ─── Tour du monde ────────────────────────────────────────────────────────────
  'mon-pays': [
    'Japon', 'Brésil', 'Italie', 'Espagne', 'Canada', 'Mexique', 'Égypte', 'Chine', 'Inde', 'Australie',
    'Russie', 'Grèce', 'Maroc', 'Suisse', 'Belgique', 'Allemagne', 'Portugal', 'Irlande', 'Norvège',
    'Argentine', 'Pérou', 'Sénégal', 'Kenya', 'Thaïlande', 'Islande', 'Écosse', 'Angleterre', 'États-Unis',
    'Vietnam', 'Turquie',
  ],
  'mon-monuments': [
    'tour Eiffel', 'Statue de la Liberté', 'pyramides', 'Colisée', 'Big Ben', 'Taj Mahal', 'Grande Muraille',
    'Mont-Saint-Michel', 'Arc de Triomphe', 'Louvre', 'tour de Pise', 'Sagrada Família', 'Machu Picchu',
    'Stonehenge', 'Versailles', 'Acropole', 'Kremlin', 'Notre-Dame', 'Opéra de Sydney', 'Christ Rédempteur',
    'Golden Gate', 'Sphinx', 'Moaï', 'Atomium', 'Manneken-Pis', 'château de Chambord', 'Petra', 'Burj Khalifa',
    'Alhambra', 'Pont du Gard',
  ],
  'mon-cuisine-monde': [
    'sushi', 'pizza', 'paella', 'tacos', 'couscous', 'burger', 'kebab', 'curry', 'ramen', 'nems', 'lasagnes',
    'risotto', 'guacamole', 'burrito', 'hot-dog', 'croissant', 'crêpe', 'fondue', 'tajine', 'bagel', 'falafel',
    'pad thaï', 'gaufre', 'churros', 'baguettes', 'wasabi', 'kimchi', 'tiramisu', 'moussaka', 'bretzel',
  ],
  'mon-sports': [
    'football', 'rugby', 'tennis', 'basket', 'natation', 'judo', 'boxe', 'cyclisme', 'Tour de France',
    'marathon', 'golf', 'handball', 'volley', 'escalade', 'surf', 'skate', 'équitation', 'escrime', 'ping-pong',
    'patinage', 'but', 'arbitre', 'carton rouge', 'médaille', 'Jeux olympiques', 'sifflet', 'maillot', 'stade',
    'penalty', 'podium',
  ],
  'mon-metiers': [
    'pompier', 'médecin', 'boulanger', 'policier', 'pilote', 'professeur', 'coiffeur', 'plombier', 'dentiste',
    'facteur', 'cuisinier', 'vétérinaire', 'architecte', 'jardinier', 'infirmière', 'avocat', 'journaliste',
    'magicien', 'clown', 'astronaute', 'serveur', 'caissière', 'mécanicien', 'électricien', 'chirurgien',
    'maçon', 'photographe', 'chauffeur de taxi', 'agriculteur', 'détective',
  ],
  'mon-fetes': [
    'Noël', 'Père Noël', 'réveillon', 'bûche', 'Halloween', 'citrouille', 'Pâques', 'œuf en chocolat',
    '14 Juillet', 'carnaval', 'anniversaire', 'bougies', 'guirlande', 'nouvel an', 'galette des rois', 'fève',
    'couronne', 'chandeleur', 'muguet', 'Fête de la musique', 'bal', 'défilé', 'lanterne', 'confettis', 'sapin',
    "calendrier de l'Avent", 'cotillons', 'Ramadan', 'Hanoucca', 'Diwali',
  ],
  'mon-histoire': [
    'château', 'armure', 'Napoléon', 'momie', 'Vikings', 'gladiateur', 'préhistoire', 'mammouth',
    'Révolution française', 'guillotine', 'Louis XIV', "Jeanne d'Arc", 'Moyen Âge', 'Renaissance', 'Cléopâtre',
    'Jules César', 'catapulte', 'donjon', 'pont-levis', 'tournoi', 'reine', 'trône', 'Gaulois', 'Charlemagne',
    'Bastille', 'samouraï', 'archéologue', 'parchemin', 'Christophe Colomb', 'mousquetaire',
  ],
  'mon-inventions': [
    'ampoule', 'imprimerie', 'ordinateur', 'microscope', 'appareil photo', 'machine à vapeur', 'parachute',
    'réfrigérateur', 'lunettes', 'stylo', 'électricité', 'vaccin', 'robot', 'fusée', 'calculatrice', 'feu',
    'écriture', 'horloge', 'télescope', 'boussole', 'vélo', 'avion', 'téléphone', 'télévision', 'radio',
    'internet', 'piles', 'laser', 'aimant', 'moteur',
  ],

  // ─── Piège absolu (mots abstraits, les plus durs à décrire) ────────────────────
  'abs-journee-hier': [
    'hier', 'matin', 'soir', 'faire', 'aller', 'vraiment', 'ensuite', 'manger', 'travail', 'maison', 'beaucoup',
    'temps', 'après-midi', 'midi', "aujourd'hui", 'demain', 'déjà', 'encore', 'rapidement', "d'abord",
    'finalement', 'pendant', 'avant', 'après', 'toute la journée', 'normalement', 'presque', 'souvent',
    'parfois', 'ensemble',
  ],
  'abs-projets-weekend': [
    'week-end', 'samedi', 'dimanche', 'peut-être', 'aller', 'voir', 'faire', 'envie', 'sortir', 'prévu',
    'rester', 'amis', 'projet', 'idée', 'surprise', 'bientôt', 'organiser', 'inviter', 'proposer', 'décider',
    'choisir', 'hésiter', 'possible', 'libre', 'occupé', 'tranquille', 'repos', 'profiter', 'attendre',
    'prochain',
  ],
  'abs-gouts': [
    'aimer', 'détester', 'adorer', 'trop', 'préférer', 'bon', 'nul', 'vraiment', 'toujours', 'jamais', 'goût',
    'genre', 'mauvais', 'beau', 'moche', 'agréable', 'horrible', 'génial', 'bizarre', 'original', 'ennuyeux',
    'coup de cœur', 'favori', 'supporter', 'choix', 'plaisir', 'envie', 'avis', 'opinion', 'passion',
  ],
  'abs-enfance': [
    'petit', 'enfant', 'école', 'parents', 'souvenir', 'jouer', 'maison', 'quand', 'avant', 'copain',
    'vacances', 'toujours', 'grandir', 'jouet', 'récréation', 'bonbon', 'doudou', 'vélo', 'cabane', 'cartable',
    'maîtresse', 'devoirs', 'dessin', 'tétine', 'comptine', 'berceau', 'punition', 'cache-cache',
    'anniversaire', 'grand-père',
  ],
  'abs-famille': [
    'mère', 'père', 'frère', 'sœur', 'parents', 'famille', 'maison', 'enfant', 'grand-mère', 'cousin', 'Noël',
    'ensemble', 'oncle', 'tante', 'neveu', 'nièce', 'bébé', 'jumeau', 'mari', 'femme', 'fils', 'fille',
    'belle-sœur', 'parrain', 'marraine', 'arbre généalogique', 'héritage', 'ressemblance', 'dispute', 'réunion',
  ],
  'abs-travail-etudes': [
    'travail', 'bureau', 'chef', 'cours', 'collègue', 'réunion', 'journée', 'examen', 'fatigué', 'heure',
    'argent', 'projet', 'salaire', 'patron', 'stage', 'diplôme', 'université', 'email', 'contrat', 'entretien',
    'retraite', 'pause café', 'note', 'cantine', 'horaires', 'télétravail', 'promotion', 'démission',
    'imprimante', 'badge',
  ],
  'abs-loto': [
    'argent', 'maison', 'acheter', 'voyage', 'million', 'gagner', 'voiture', 'rêve', 'partir', 'donner', 'loto',
    'travail', 'riche', 'yacht', 'château', 'banque', 'chance', 'grille', 'numéro', 'tirage', 'jackpot', 'cadeau',
    'dépenser', 'économiser', 'luxe', 'île privée', 'jet privé', 'fortune', 'piscine', 'coffre-fort',
  ],
  'abs-avis-sur-tout': [
    'oui', 'non', 'penser', 'trouver', 'genre', 'chose', 'truc', 'normal', 'sûr', 'savoir', 'dire', 'bien',
    'peut-être', "d'accord", 'pourquoi', 'comment', 'parce que', 'alors', 'donc', 'quand même', 'franchement',
    'exactement', 'carrément', 'grave', 'bref', 'en fait', 'voilà', 'tellement', "n'importe quoi", 'question',
  ],
};
