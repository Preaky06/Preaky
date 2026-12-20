/* Escale — données de référence.
   Prix en euros, estimations 2026 arrondies (billets d'entrée, nuitées, repas par personne).
   Ils servent à chiffrer un plan : ils ne remplacent pas un devis. */

/* Villes de départ : [id, nom, lat, lon, région]. Région EU = réseau routier/ferré européen continental. */
const ORIGINS = [
  ['paris','Paris',48.8566,2.3522,'EU'],['lyon','Lyon',45.764,4.8357,'EU'],['marseille','Marseille',43.2965,5.3698,'EU'],
  ['bordeaux','Bordeaux',44.8378,-0.5792,'EU'],['toulouse','Toulouse',43.6047,1.4442,'EU'],['nantes','Nantes',47.2184,-1.5536,'EU'],
  ['lille','Lille',50.6292,3.0573,'EU'],['nice','Nice',43.7102,7.262,'EU'],['strasbourg','Strasbourg',48.5734,7.7521,'EU'],
  ['rennes','Rennes',48.1173,-1.6778,'EU'],['montpellier','Montpellier',43.6108,3.8767,'EU'],['bruxelles','Bruxelles',50.8503,4.3517,'EU'],
  ['geneve','Genève',46.2044,6.1432,'EU'],['lausanne','Lausanne',46.5197,6.6323,'EU'],['luxembourg','Luxembourg',49.6116,6.1319,'EU'],
  ['berlin','Berlin',52.52,13.405,'EU'],['madrid','Madrid',40.4168,-3.7038,'EU'],['milan','Milan',45.4642,9.19,'EU'],
  ['montreal','Montréal',45.5017,-73.5673,'NA'],['quebec','Québec',46.8139,-71.208,'NA'],
  ['casablanca','Casablanca',33.5731,-7.5898,'AF'],['alger','Alger',36.7538,3.0588,'AF'],['tunis','Tunis',36.8065,10.1815,'AF'],
  ['dakar','Dakar',14.7167,-17.4677,'AF'],['abidjan','Abidjan',5.36,-4.0083,'AF']
];

/* Catégories de lieux et envies. */
const CATS = {
  mon:['Histoire','landmark'], art:['Art & musées','palette'], vue:['Panoramas','binoculars'], nat:['Nature','trees'],
  pla:['Plage','waves'], qua:['Quartiers','footprints'], nui:['Vie nocturne','moon'], sho:['Marchés & shopping','shopping-bag'],
  gou:['Gastronomie','utensils'], ave:['Aventure','compass']
};
const INTERESTS = [['mon','Histoire'],['art','Art & musées'],['gou','Gastronomie'],['nat','Nature'],['pla','Plage'],['vue','Panoramas'],['nui','Vie nocturne'],['sho','Shopping'],['ave','Aventure']];
const TIERS = ['Petit budget','Confort','Charme','Luxe'];

const DESTS = [];
function D(id, name, country, lat, lon, region, o) {
  const d = Object.assign({ id, name, country, lat, lon, region }, o);
  d.stay = o.stay.map((s, i) => ({ id: id + '-s' + i, tier: i, label: s[0], area: s[1], price: s[2], lat: s[3], lon: s[4] }));
  d.pl = o.pl.map((p, i) => ({ id: id + '-p' + i, name: p[0], cat: p[1], area: p[2], h: p[3], price: p[4], lat: p[5], lon: p[6], txt: p[7], flag: p[8] || '' }));
  d.fd = o.fd.map((f, i) => ({ id: id + '-f' + i, name: f[0], kind: f[1], area: f[2], price: f[3], lat: f[4], lon: f[5], txt: f[6], when: f[7] }));
  d.xp = o.xp.map((x, i) => ({ id: id + '-x' + i, name: x[0], cat: x[1], h: x[2], price: x[3], txt: x[4], when: x[5], lat: x[6] ?? lat, lon: x[7] ?? lon, area: x[8] || '' }));
  DESTS.push(d);
  return d;
}

D('lisbonne','Lisbonne','Portugal',38.7223,-9.1393,'EU',{
  cur:'Euro (EUR)', lang:'Portugais', plug:'C/F · 230 V', utc:'UTC+0, UTC+1 l’été', tip:'Pourboire facultatif : 5 à 10 % au restaurant.',
  best:[4,5,6,9,10], pk:[6,7,8], hi:[15,16,19,20,22,26,28,28,27,23,18,15], meal:[9,20,50], local:7,
  art:{sky:['#ff8f5e','#ffe2bd'],sun:'#fff4e0',far:'#efb08e',mid:'#d9694a',near:'#8c3524',sea:'#24618f',el:['house','dome','house','tower','house','house'],feat:['bridge']},
  stay:[['Auberge design','Bairro Alto',30,38.7130,-9.1446],['Hôtel 3★','Baixa',115,38.7110,-9.1370],['Boutique-hôtel','Príncipe Real',195,38.7170,-9.1490],['Palace','Avenida da Liberdade',430,38.7200,-9.1460]],
  pl:[
    ['Monastère des Hiéronymites','mon','Belém',1.5,18,38.6979,-9.2068,'Chef-d’œuvre manuélin, cloître sculpté, tombeau de Vasco de Gama.'],
    ['Tour de Belém','mon','Belém',1,12,38.6916,-9.2160,'Forteresse du XVIᵉ siècle posée sur le Tage.'],
    ['Château São Jorge','mon','Alfama',2,15,38.7139,-9.1335,'Remparts maures et vue sur toute la ville basse.'],
    ['Miradouro da Senhora do Monte','vue','Graça',0.75,0,38.7192,-9.1328,'Le belvédère le plus haut, idéal au coucher du soleil.'],
    ['Tram 28 et ruelles d’Alfama','qua','Alfama',1.5,3,38.7116,-9.1300,'Le tram jaune grimpe à travers les plus vieux quartiers.'],
    ['Musée Calouste Gulbenkian','art','Avenidas Novas',2,14,38.7372,-9.1545,'Collection de l’Égypte antique à Lalique, dans un jardin.'],
    ['LX Factory','sho','Alcântara',1.5,0,38.7033,-9.1786,'Ancienne usine devenue rue de librairies, ateliers et bars.'],
    ['Oceanário','nat','Parque das Nações',2,25,38.7635,-9.0937,'Un des plus grands aquariums d’Europe.'],
    ['Plage de Carcavelos','pla','Ligne de Cascais',4,5,38.6790,-9.3360,'Grande plage de surf à 20 min de train.'],
    ['Bairro Alto by night','nui','Bairro Alto',2.5,0,38.7130,-9.1446,'Ruelles pleines de bars, verre à la main dans la rue.','e'],
    ['Sintra et palais de Pena','nat','Sintra',7,20,38.7876,-9.3906,'Palais romantiques dans une forêt de brume, 40 min de train.','d']
  ],
  fd:[
    ['Pastéis de Belém','Pâtisserie','Belém',4,38.6975,-9.2032,'Le pastel de nata d’origine, tiède et poudré de cannelle.','b'],
    ['Time Out Market','Halle gourmande','Cais do Sodré',18,38.7069,-9.1459,'Les cuisines des chefs de la ville sous un même toit.','ld'],
    ['Bifana au comptoir','Snack','Chiado',6,38.7107,-9.1434,'Sandwich au porc mariné, institution lisboète.','l'],
    ['Dîner fado à Alfama','Taverne','Alfama',45,38.7115,-9.1290,'Cuisine portugaise et fado chanté entre les tables.','d'],
    ['Cervejaria Ramiro','Fruits de mer','Intendente',45,38.7207,-9.1357,'Crevettes à l’ail et prego, sans chichis.','d'],
    ['Mercado de Campo de Ourique','Marché','Campo de Ourique',15,38.7175,-9.1658,'Marché de quartier avec stands de tapas.','l']
  ],
  xp:[
    ['Voilier au coucher du soleil sur le Tage','vue',2,35,'Sous le pont du 25-Avril, verre de vinho verde.','s',38.7040,-9.1600,'Doca de Alcântara'],
    ['Cours de pastel de nata','gou',2.5,45,'Pâte feuilletée, crème, cuisson : on repart avec la recette.','j'],
    ['Surf à Costa da Caparica','ave',3,45,'Cours débutant avec planche et combinaison.','j',38.6400,-9.2400,'Caparica']
  ]
});

D('porto','Porto','Portugal',41.1579,-8.6291,'EU',{
  cur:'Euro (EUR)', lang:'Portugais', plug:'C/F · 230 V', utc:'UTC+0, UTC+1 l’été', tip:'Pourboire facultatif : arrondir ou 5 à 10 %.',
  best:[4,5,6,9,10], pk:[6,7,8], hi:[14,15,17,18,20,23,25,25,24,21,17,14], meal:[8,18,45], local:7,
  art:{sky:['#f39a62','#fde0bd'],sun:'#fff2dc',far:'#d9a07a',mid:'#b9573c',near:'#6b2c22',sea:'#24597a',el:['house','house','spire','house','tower'],feat:['arch']},
  stay:[['Auberge','Baixa',28,41.1470,-8.6110],['Hôtel 3★','Aliados',95,41.1490,-8.6110],['Boutique-hôtel','Ribeira',165,41.1410,-8.6130],['Hôtel de luxe','Vila Nova de Gaia',330,41.1340,-8.6130]],
  pl:[
    ['Ribeira et pont Dom-Luís Iᵉʳ','qua','Ribeira',1.5,0,41.1405,-8.6110,'Quais colorés et pont de fer à deux étages.'],
    ['Gare de São Bento','mon','Baixa',0.5,0,41.1456,-8.6105,'Hall couvert de 20 000 azulejos.'],
    ['Tour des Clérigos','vue','Baixa',1,10,41.1457,-8.6146,'240 marches pour la vue sur les toits.'],
    ['Livraria Lello','art','Baixa',0.75,10,41.1469,-8.6149,'Librairie néogothique à l’escalier rouge.'],
    ['Caves de Gaia','gou','Vila Nova de Gaia',1.5,20,41.1378,-8.6135,'Visite de chai et dégustation de porto.'],
    ['Fondation Serralves','art','Boavista',2.5,22,41.1596,-8.6597,'Art contemporain et parc Art déco.'],
    ['Jardins du Palácio de Cristal','nat','Massarelos',1,0,41.1480,-8.6260,'Paons, belvédères et vue sur le Douro.'],
    ['Plage de Foz do Douro','pla','Foz',3,0,41.1530,-8.6770,'Là où le fleuve rencontre l’Atlantique.'],
    ['Galerias de Paris by night','nui','Baixa',2.5,0,41.1480,-8.6145,'La rue des bars où tout Porto sort.','e'],
    ['Vallée du Douro','nat','Douro',9,95,41.1610,-7.7880,'Vignes en terrasses, quinta et bateau, journée guidée.','d']
  ],
  fd:[
    ['Francesinha au café Santiago','Spécialité','Baixa',15,41.1473,-8.6069,'Le croque-monsieur géant nappé de sauce.','ld'],
    ['Mercado do Bolhão','Marché','Baixa',12,41.1494,-8.6075,'Marché rénové, sardines et fromages.','l'],
    ['Manteigaria','Pâtisserie','Baixa',3,41.1480,-8.6070,'Pastel de nata sorti du four.','b'],
    ['Taverne de petiscos à Ribeira','Taverne','Ribeira',25,41.1406,-8.6130,'Petites assiettes à partager au bord du fleuve.','d'],
    ['Table gastronomique vue Douro','Gastronomique','Vila Nova de Gaia',85,41.1370,-8.6150,'Menu dégustation face aux quais.','d']
  ],
  xp:[
    ['Croisière des six ponts','vue',1,18,'Le Douro en rabelo, de pont en pont.','j',41.1400,-8.6120,'Ribeira'],
    ['Cours de cuisine portugaise','gou',3,70,'Marché le matin, bacalhau l’après-midi.','j'],
    ['Surf à Matosinhos','ave',2.5,40,'Plage abritée, idéale pour débuter.','j',41.1760,-8.6890,'Matosinhos']
  ]
});

D('barcelone','Barcelone','Espagne',41.3874,2.1686,'EU',{
  cur:'Euro (EUR)', lang:'Catalan, espagnol', plug:'C/F · 230 V', utc:'UTC+1, UTC+2 l’été', tip:'Pourboire facultatif : 5 à 10 % au restaurant.',
  best:[5,6,9,10], pk:[6,7,8], hi:[14,15,17,19,22,26,29,29,26,22,17,14], meal:[12,25,65], local:9,
  art:{sky:['#ffa35c','#fff0c9'],sun:'#fffaf0',far:'#f0b37e',mid:'#d9733f',near:'#7a3324',sea:'#1f6fa8',el:['house','sagrada','house','tower','house'],feat:['hills']},
  stay:[['Auberge','Gràcia',35,41.4030,2.1560],['Hôtel 3★','Eixample',130,41.3920,2.1640],['Boutique-hôtel','El Born',215,41.3850,2.1820],['Palace','Passeig de Gràcia',480,41.3930,2.1630]],
  pl:[
    ['Sagrada Família','mon','Eixample',1.5,26,41.4036,2.1744,'La basilique de Gaudí, vitraux et forêt de colonnes.'],
    ['Park Güell','art','Gràcia',1.5,18,41.4145,2.1527,'Mosaïques, banc ondulé et vue sur la ville.'],
    ['Casa Batlló','art','Eixample',1.25,35,41.3916,2.1649,'La maison-dragon de Gaudí.'],
    ['Barri Gòtic et cathédrale','qua','Ciutat Vella',2,0,41.3839,2.1763,'Ruelles médiévales et places cachées.'],
    ['Musée Picasso','art','El Born',1.5,15,41.3852,2.1810,'Les années de formation du peintre.'],
    ['Bunkers del Carmel','vue','Horta',1.5,0,41.4190,2.1617,'Le panorama à 360° des Barcelonais.'],
    ['Plage de la Barceloneta','pla','Barceloneta',3,0,41.3784,2.1925,'Sable, chiringuitos et front de mer.'],
    ['Montjuïc et Fondation Miró','art','Montjuïc',3,15,41.3685,2.1600,'Colline des musées et jardins.'],
    ['El Born by night','nui','El Born',2.5,0,41.3850,2.1830,'Bars à cocktails et caves à vermouth.','e'],
    ['Montserrat','nat','Montserrat',7,35,41.5934,1.8376,'Monastère accroché à une montagne dentelée, train et crémaillère.','d']
  ],
  fd:[
    ['Marché de la Boqueria','Marché','La Rambla',15,41.3817,2.1716,'Comptoirs à tapas et jus de fruits.','l'],
    ['Churros con chocolate','Goûter','Barri Gòtic',6,41.3833,2.1734,'Chocolat épais, churros croustillants.','b'],
    ['Tapas à El Born','Bar à tapas','El Born',30,41.3845,2.1825,'Patatas bravas, croquetas, pan con tomate.','d'],
    ['Paella à la Barceloneta','Riz','Barceloneta',35,41.3790,2.1880,'Paella de fruits de mer face à la mer.','l'],
    ['Vermut à Gràcia','Bodega','Gràcia',14,41.4020,2.1570,'Vermouth maison et anchois.','ld'],
    ['Table étoilée','Gastronomique','Eixample',140,41.3930,2.1620,'Cuisine catalane d’auteur.','d']
  ],
  xp:[
    ['Catamaran au coucher du soleil','vue',2,45,'Cava à bord le long de la côte.','s',41.3760,2.1830,'Port Vell'],
    ['Cours de paella et marché','gou',3,70,'Courses à la Boqueria puis cuisine.','j',41.3817,2.1716,'La Rambla'],
    ['Kayak et snorkeling Costa Brava','ave',5,65,'Criques transparentes à 1 h 30 de route.','j',41.8800,3.1800,'Costa Brava']
  ]
});

D('rome','Rome','Italie',41.9028,12.4964,'EU',{
  cur:'Euro (EUR)', lang:'Italien', plug:'C/F/L · 230 V', utc:'UTC+1, UTC+2 l’été', tip:'Coperto souvent inclus ; pourboire facultatif.',
  best:[4,5,6,9,10], pk:[6,7,8], hi:[12,14,16,19,24,28,31,31,27,22,16,13], meal:[12,25,70], local:7,
  art:{sky:['#f6a957','#fde4b5'],sun:'#fff6e3',far:'#e8b27f',mid:'#c86b3c',near:'#6e3524',el:['house','dome','house','colosseum','house','spire'],feat:['pines']},
  stay:[['Auberge','Termini',38,41.9010,12.5010],['Hôtel 3★','Monti',145,41.8950,12.4920],['Boutique-hôtel','Trastevere',235,41.8890,12.4700],['Palace','Place d’Espagne',520,41.9060,12.4830]],
  pl:[
    ['Colisée, Forum et Palatin','mon','Centre antique',3,18,41.8902,12.4922,'L’amphithéâtre et le cœur de la Rome antique.'],
    ['Musées du Vatican et chapelle Sixtine','art','Vatican',3.5,25,41.9065,12.4536,'Raphaël, Michel-Ange, à réserver.'],
    ['Basilique Saint-Pierre et coupole','mon','Vatican',1.5,10,41.9022,12.4539,'551 marches jusqu’au sommet de la coupole.'],
    ['Panthéon','mon','Centro Storico',0.75,5,41.8986,12.4769,'Coupole antique ouverte sur le ciel.'],
    ['Fontaine de Trevi et place Navone','qua','Centro Storico',1.5,0,41.9009,12.4833,'Baroque, places et glaciers.'],
    ['Galerie Borghèse','art','Villa Borghese',2,15,41.9142,12.4921,'Le Bernin et le Caravage, sur réservation.'],
    ['Jardin des Orangers','vue','Aventin',0.75,0,41.8847,12.4796,'Terrasse sur les toits et Saint-Pierre.'],
    ['Via Appia Antica à vélo','nat','Appia',4,20,41.8580,12.5160,'Voie romaine, tombeaux et pins parasols.'],
    ['Trastevere by night','nui','Trastevere',2.5,0,41.8897,12.4700,'Trattorias et bars sur les pavés.','e']
  ],
  fd:[
    ['Pizza al taglio','Pizzeria','Prati',8,41.9068,12.4470,'Pizza à la coupe, pâte légère.','l'],
    ['Carbonara à Testaccio','Trattoria','Testaccio',25,41.8770,12.4760,'Le quartier des recettes romaines.','ld'],
    ['Gelato artisanal','Glacier','Centro Storico',4,41.9010,12.4780,'Pistache et stracciatella.','b'],
    ['Trattoria à Trastevere','Trattoria','Trastevere',28,41.8895,12.4690,'Supplì, cacio e pepe, vin de la maison.','d'],
    ['Campo de’ Fiori','Marché','Centro Storico',12,41.8956,12.4722,'Marché du matin, pizza bianca.','l'],
    ['Dîner gastronomique avec vue','Gastronomique','Centro Storico',120,41.9000,12.4800,'Terrasse sur les coupoles.','d']
  ],
  xp:[
    ['Catacombes de la voie Appienne','mon',2,20,'Galeries souterraines des premiers chrétiens.','j',41.8570,12.5100,'Appia'],
    ['Cours de pâtes fraîches','gou',3,65,'Fettuccine et tiramisu, déjeuner compris.','j'],
    ['Rome en Vespa','ave',3,90,'Les sept collines en scooter avec guide.','j']
  ]
});

D('amsterdam','Amsterdam','Pays-Bas',52.3676,4.9041,'EU',{
  cur:'Euro (EUR)', lang:'Néerlandais (anglais partout)', plug:'C/F · 230 V', utc:'UTC+1, UTC+2 l’été', tip:'Pourboire facultatif : 5 à 10 %.',
  best:[4,5,6,9], pk:[4,6,7,8], hi:[6,7,10,14,18,20,22,22,19,15,10,7], meal:[14,28,75], local:9,
  art:{sky:['#8fb8e8','#f4e9d8'],sun:'#fff8ec',far:'#b8c3cf',mid:'#7a4a3a',near:'#3a2a2a',sea:'#3e6b8f',el:['gable','gable','windmill','gable','gable','spire'],feat:['canal']},
  stay:[['Auberge','Centre',48,52.3730,4.8930],['Hôtel 3★','De Pijp',175,52.3550,4.8950],['Boutique-hôtel','Canaux',265,52.3700,4.8870],['Palace','Herengracht',560,52.3660,4.8930]],
  pl:[
    ['Rijksmuseum','art','Museumplein',2.5,25,52.3600,4.8852,'La Ronde de nuit et l’âge d’or hollandais.'],
    ['Musée Van Gogh','art','Museumplein',2,22,52.3584,4.8811,'La plus grande collection du peintre.'],
    ['Maison d’Anne Frank','mon','Jordaan',1.25,16,52.3752,4.8840,'L’Annexe secrète, billets en ligne seulement.'],
    ['Jordaan et canaux','qua','Jordaan',2,0,52.3740,4.8810,'Maisons à pignons, ponts et cafés bruns.'],
    ['Vondelpark à vélo','nat','Oud-Zuid',1.5,15,52.3580,4.8686,'Le parc central, en vélo de location.'],
    ['A’DAM Lookout','vue','Noord',1,17,52.3842,4.9026,'Terrasse panoramique et balançoire au-dessus du vide.'],
    ['Marché Albert Cuyp','sho','De Pijp',1,0,52.3556,4.8946,'260 étals, stroopwafels chauds.'],
    ['Zaanse Schans','mon','Zaandam',4,8,52.4740,4.8170,'Moulins à vent en activité, 20 min de train.'],
    ['Leidseplein by night','nui','Leidseplein',2.5,0,52.3641,4.8828,'Clubs, salles de concert, cafés.','e']
  ],
  fd:[
    ['Stroopwafel au marché','Douceur','De Pijp',4,52.3556,4.8946,'Gaufre au caramel minute.','b'],
    ['Foodhallen','Halle gourmande','Oud-West',18,52.3667,4.8687,'Ancien dépôt de trams, vingt comptoirs.','ld'],
    ['Café brun et bitterballen','Café','Jordaan',15,52.3740,4.8830,'Croquettes et bière locale.','ld'],
    ['Rijsttafel indonésienne','Indonésien','Centre',40,52.3640,4.8900,'Vingt petits plats héritage colonial.','d'],
    ['Table gastronomique','Gastronomique','Canaux',130,52.3620,4.8900,'Menu de saison.','d']
  ],
  xp:[
    ['Croisière sur les canaux','vue',1,20,'Les canaux classés à l’Unesco depuis l’eau.','j',52.3740,4.8900,'Centre'],
    ['Dégustation de fromages','gou',1,25,'Gouda vieilli et mimolette.','j'],
    ['Vélo, moulins et polders','ave',3,45,'Campagne au nord de la ville, guide inclus.','j',52.4000,4.9300,'Waterland']
  ]
});

D('londres','Londres','Royaume-Uni',51.5072,-0.1276,'EU',{
  cur:'Livre sterling (GBP)', lang:'Anglais', plug:'G · 230 V (adaptateur)', utc:'UTC+0, UTC+1 l’été', tip:'Service souvent ajouté (12,5 %) ; sinon 10 %.',
  best:[5,6,7,8,9], pk:[6,7,8,12], hi:[8,9,12,15,18,21,23,23,20,16,11,8], meal:[15,30,80], local:11,
  art:{sky:['#9fb3cf','#f2e3cf'],sun:'#fff3e0',far:'#b4b9c4',mid:'#5d5a6b',near:'#2c2a36',sea:'#5d7690',el:['house','clock','tower','dome','skyscraper','house'],feat:['river']},
  stay:[['Auberge','King’s Cross',42,51.5308,-0.1238],['Hôtel 3★','Bloomsbury',185,51.5220,-0.1250],['Boutique-hôtel','Shoreditch',290,51.5250,-0.0780],['Palace','Mayfair',650,51.5100,-0.1480]],
  pl:[
    ['British Museum','art','Bloomsbury',2.5,0,51.5194,-0.1270,'Pierre de Rosette et Parthénon, entrée libre.'],
    ['Tour de Londres et joyaux','mon','Tower Hill',2.5,41,51.5081,-0.0759,'Forteresse, corbeaux et joyaux de la Couronne.'],
    ['Westminster et Big Ben','mon','Westminster',1.5,0,51.5007,-0.1246,'Parlement, abbaye et bords de Tamise.'],
    ['Tate Modern','art','Bankside',2,0,51.5076,-0.0994,'Art moderne dans une centrale électrique.'],
    ['Sky Garden','vue','City',1,0,51.5113,-0.0835,'Jardin suspendu au 35ᵉ étage, gratuit sur réservation.'],
    ['Hyde Park et Kensington','nat','Kensington',2,0,51.5073,-0.1657,'Serpentine, palais et écureuils.'],
    ['Camden Market','sho','Camden',2,0,51.5413,-0.1460,'Marché alternatif au bord du canal.'],
    ['Notting Hill et Portobello','qua','Notting Hill',1.5,0,51.5150,-0.2050,'Façades pastel et brocante.'],
    ['Comédie musicale dans le West End','nui','Soho',3,75,51.5136,-0.1320,'Soirée au théâtre, places en balcon.','e']
  ],
  fd:[
    ['Borough Market','Marché','Southwark',16,51.5055,-0.0910,'Le marché gourmand le plus ancien.','l'],
    ['Pub et fish & chips','Pub','Covent Garden',25,51.5130,-0.1240,'Pinte et poisson pané.','ld'],
    ['Curry à Brick Lane','Indien','Shoreditch',22,51.5215,-0.0717,'Bengali, épicé, abordable.','d'],
    ['Dim sum à Chinatown','Cantonais','Soho',25,51.5115,-0.1310,'Paniers vapeur à partager.','ld'],
    ['Afternoon tea','Salon de thé','Mayfair',65,51.5090,-0.1420,'Scones, crème, sandwichs fins.','l'],
    ['Table gastronomique','Gastronomique','Mayfair',160,51.5100,-0.1400,'Cuisine britannique moderne.','d']
  ],
  xp:[
    ['Studios Harry Potter','art',4,62,'Décors et costumes à Leavesden, navette incluse.','j',51.6930,-0.4180,'Leavesden'],
    ['Croisière sur la Tamise','vue',1,22,'De Westminster à Greenwich.','j',51.5020,-0.1230,'Westminster'],
    ['Balade des pubs historiques','nui',2.5,30,'Cinq pubs vieux de plusieurs siècles avec guide.','s',51.5140,-0.1050,'Fleet Street']
  ]
});

D('prague','Prague','Tchéquie',50.0755,14.4378,'EU',{
  cur:'Couronne tchèque (CZK)', lang:'Tchèque', plug:'E · 230 V', utc:'UTC+1, UTC+2 l’été', tip:'Arrondir ou 10 % au restaurant.',
  best:[4,5,6,9,10,12], pk:[6,7,8,12], hi:[1,3,8,14,19,22,24,24,19,13,6,2], meal:[8,16,45], local:5,
  art:{sky:['#e7a07a','#f8e2c8'],sun:'#fff3e2',far:'#c9a98f',mid:'#8a3f34',near:'#3b2326',sea:'#4d6f86',el:['spire','house','castle','spire','house','tower'],feat:['arch','river']},
  stay:[['Auberge','Vieille-Ville',22,50.0870,14.4210],['Hôtel 3★','Nové Město',85,50.0800,14.4250],['Boutique-hôtel','Malá Strana',150,50.0880,14.4040],['Palace','Bord de la Vltava',320,50.0850,14.4130]],
  pl:[
    ['Château de Prague et Saint-Guy','mon','Hradčany',3,20,50.0905,14.4005,'Le plus grand château ancien du monde.'],
    ['Pont Charles au lever du jour','qua','Vltava',1,0,50.0865,14.4114,'Statues baroques, sans la foule à 7 h.'],
    ['Place de la Vieille-Ville et horloge','mon','Staré Město',1.5,12,50.0870,14.4208,'Horloge astronomique et vue depuis la tour.'],
    ['Quartier juif de Josefov','mon','Josefov',2,22,50.0900,14.4180,'Synagogues et vieux cimetière.'],
    ['Colline de Petřín','vue','Malá Strana',2,6,50.0833,14.3950,'Funiculaire, roseraie, petite tour Eiffel.'],
    ['Vyšehrad','vue','Vyšehrad',1.5,0,50.0645,14.4180,'Forteresse au-dessus du fleuve, peu de touristes.'],
    ['Musée Mucha','art','Nové Město',1,12,50.0850,14.4260,'Affiches Art nouveau.'],
    ['Jardin à bière de Letná','nui','Letná',2,0,50.0960,14.4170,'Bière sous les arbres, vue sur les ponts.','e'],
    ['Kutná Hora','mon','Bohême centrale',7,25,49.9620,15.2880,'Ossuaire de Sedlec et cathédrale Sainte-Barbe.','d']
  ],
  fd:[
    ['Café Louvre','Café historique','Nové Město',12,50.0820,14.4190,'Petit-déjeuner Art nouveau depuis 1902.','b'],
    ['Lokál','Brasserie tchèque','Staré Město',15,50.0910,14.4250,'Svíčková et pils au tank.','ld'],
    ['Marché de Náplavka','Marché','Quais',12,50.0700,14.4140,'Le samedi, au bord de l’eau.','l'],
    ['Pivnice traditionnelle','Taverne','Malá Strana',18,50.0880,14.4030,'Jarret de porc et knedlíky.','d'],
    ['Table gastronomique','Gastronomique','Staré Město',110,50.0900,14.4230,'Bohême revisitée.','d']
  ],
  xp:[
    ['Croisière du soir sur la Vltava','vue',1.5,25,'Château illuminé depuis l’eau.','s',50.0860,14.4130,'Vltava'],
    ['Concert classique dans une église','art',1,30,'Vivaldi et Dvořák sous les voûtes.','s',50.0880,14.4170,'Staré Město'],
    ['Tournée des micro-brasseries','gou',3,45,'Quatre brasseries, guide local.','s']
  ]
});

D('budapest','Budapest','Hongrie',47.4979,19.0402,'EU',{
  cur:'Forint (HUF)', lang:'Hongrois', plug:'C/F · 230 V', utc:'UTC+1, UTC+2 l’été', tip:'10 % au restaurant si le service n’est pas inclus.',
  best:[4,5,6,9,10,12], pk:[6,7,8,12], hi:[2,5,11,17,22,25,28,28,22,16,8,3], meal:[8,16,45], local:7,
  art:{sky:['#e99a72','#f9e3c6'],sun:'#fff4e2',far:'#cfae94',mid:'#8b4a38',near:'#3a2424',sea:'#3f6683',el:['house','parliament','house','dome','house'],feat:['bridge','river']},
  stay:[['Auberge','Quartier juif',20,47.4980,19.0620],['Hôtel 3★','Belváros',85,47.4930,19.0560],['Boutique-hôtel','Quartier juif',140,47.4970,19.0600],['Palace','Bord du Danube',330,47.4990,19.0480]],
  pl:[
    ['Parlement hongrois','mon','Lipótváros',1.5,17,47.5071,19.0456,'Néogothique sur le Danube, couronne de saint Étienne.'],
    ['Bains Széchenyi','nat','Városliget',3,36,47.5188,19.0817,'Bassins thermaux à ciel ouvert, même en hiver.'],
    ['Bastion des Pêcheurs','vue','Buda',1,3,47.5022,19.0348,'Tourelles blanches et vue sur Pest.'],
    ['Château de Buda','mon','Buda',2,0,47.4962,19.0396,'Colline du château et galerie nationale.'],
    ['Basilique Saint-Étienne','mon','Lipótváros',1,6,47.5008,19.0539,'Coupole accessible, vue à 360°.'],
    ['Grande synagogue','mon','Quartier juif',1.5,25,47.4958,19.0606,'La plus grande synagogue d’Europe.'],
    ['Grande Halle','sho','Fővám tér',1,0,47.4870,19.0585,'Paprika, salami et lángos.'],
    ['Citadelle et mont Gellért','vue','Gellért',1.5,0,47.4870,19.0470,'Le meilleur point de vue au coucher du soleil.'],
    ['Bars en ruine','nui','Quartier juif',2.5,0,47.4970,19.0633,'Immeubles abandonnés devenus bars.','e']
  ],
  fd:[
    ['Café New York','Café historique','Erzsébetváros',25,47.4985,19.0705,'Le « plus beau café du monde ».','b'],
    ['Lángos à la Grande Halle','Snack','Fővám tér',6,47.4870,19.0585,'Pâte frite, crème et fromage.','l'],
    ['Goulash en bisztró','Bistro','Belváros',18,47.4980,19.0600,'Soupe de bœuf au paprika.','ld'],
    ['Bistrot à Gozsdu','Bistro','Quartier juif',25,47.4975,19.0595,'Cour animée, vins hongrois.','d'],
    ['Table étoilée','Gastronomique','Belváros',120,47.4960,19.0530,'Cuisine hongroise moderne.','d']
  ],
  xp:[
    ['Croisière sur le Danube illuminé','vue',1,25,'Parlement et ponts éclairés.','s',47.4990,19.0480,'Danube'],
    ['Dégustation de vins hongrois','gou',2,45,'Tokaj, Egri bikavér, avec sommelier.','s'],
    ['Bains Gellért','nat',2,38,'Thermes Art nouveau.','j',47.4840,19.0520,'Gellért']
  ]
});

D('istanbul','Istanbul','Turquie',41.0082,28.9784,'EU',{
  cur:'Livre turque (TRY)', lang:'Turc', plug:'C/F · 230 V', utc:'UTC+3', tip:'5 à 10 % au restaurant.',
  best:[4,5,6,9,10], pk:[6,7,8], hi:[9,10,12,17,21,26,28,29,25,20,15,11], meal:[7,16,50], local:4,
  art:{sky:['#f08e6a','#fbe0c6'],sun:'#fff2e0',far:'#d7a594',mid:'#7d4a4f',near:'#33232b',sea:'#2f5f86',el:['house','hagia','minaret','house','dome','tower'],feat:['bridge']},
  stay:[['Auberge','Sultanahmet',18,41.0060,28.9760],['Hôtel 3★','Sultanahmet',75,41.0070,28.9750],['Boutique-hôtel','Karaköy',145,41.0240,28.9770],['Palace','Bosphore',400,41.0430,29.0050]],
  pl:[
    ['Sainte-Sophie','mon','Sultanahmet',1,25,41.0086,28.9802,'Basilique devenue mosquée, quinze siècles d’histoire.'],
    ['Mosquée Bleue','mon','Sultanahmet',0.75,0,41.0054,28.9768,'Six minarets et 20 000 carreaux d’Iznik.'],
    ['Palais de Topkapı et harem','mon','Sultanahmet',3,50,41.0115,28.9834,'Le palais des sultans ottomans.'],
    ['Citerne Basilique','mon','Sultanahmet',0.75,30,41.0084,28.9779,'Forêt de colonnes souterraine.'],
    ['Grand Bazar','sho','Beyazıt',2,0,41.0106,28.9681,'4 000 boutiques sous des voûtes peintes.'],
    ['Marché aux épices','sho','Eminönü',1,0,41.0166,28.9706,'Loukoums, safran, thé à la pomme.'],
    ['Ferry sur le Bosphore','vue','Eminönü',1.5,2,41.0170,28.9760,'Traversée Europe–Asie au prix d’un ticket.'],
    ['Tour de Galata','vue','Karaköy',1,30,41.0256,28.9742,'Panorama sur la Corne d’Or.'],
    ['Balat et Fener','qua','Fatih',2,0,41.0290,28.9490,'Maisons colorées et cafés de quartier.'],
    ['Istiklal et Beyoğlu by night','nui','Beyoğlu',2.5,0,41.0340,28.9790,'Meyhane, rooftops et musique live.','e']
  ],
  fd:[
    ['Simit et çay','Petit-déjeuner','Eminönü',2,41.0170,28.9730,'Anneau au sésame et thé noir.','b'],
    ['Balık ekmek','Street-food','Eminönü',5,41.0175,28.9740,'Sandwich au poisson grillé sur le quai.','l'],
    ['Kebab à Fatih','Grill','Eminönü',15,41.0168,28.9717,'Pistache et agneau, vue sur la Corne d’Or.','ld'],
    ['Meyhane à Beyoğlu','Taverne','Beyoğlu',35,41.0330,28.9770,'Mezzés, raki et musique.','d'],
    ['Table gastronomique','Gastronomique','Beyoğlu',110,41.0310,28.9760,'Cuisine anatolienne contemporaine.','d']
  ],
  xp:[
    ['Hammam traditionnel','nat',2,45,'Gommage et savonnage sur le marbre chaud.','j',41.0090,28.9720,'Sultanahmet'],
    ['Croisière au coucher du soleil','vue',2,30,'Palais et forteresses du Bosphore.','s',41.0170,28.9760,'Eminönü'],
    ['Cours de cuisine turque','gou',3,60,'Börek, dolma, baklava.','j']
  ]
});

D('marrakech','Marrakech','Maroc',31.6295,-7.9811,'AF',{
  cur:'Dirham (MAD)', lang:'Arabe, amazigh, français', plug:'C/E · 220 V', utc:'UTC+1', tip:'10 % au restaurant ; petite monnaie pour les services.',
  best:[3,4,5,10,11], pk:[3,4,10,12], hi:[19,20,23,25,29,33,37,37,32,28,23,20], meal:[6,15,50], local:5,
  art:{sky:['#f07a4f','#fbd7a8'],sun:'#fff0d6',far:'#e6b08a',mid:'#c0563a',near:'#6d2a1e',el:['wall','koutoubia','wall','house','wall'],feat:['atlas','palms']},
  stay:[['Riad-auberge','Médina',15,31.6280,-7.9880],['Riad 3★','Médina',75,31.6300,-7.9870],['Riad de charme','Mouassine',150,31.6310,-7.9900],['Palace','Hivernage',450,31.6210,-8.0100]],
  pl:[
    ['Place Jemaa el-Fna au crépuscule','qua','Médina',2,0,31.6258,-7.9891,'Conteurs, musiciens et fumée des grills.','e'],
    ['Jardin Majorelle et musée YSL','art','Guéliz',2,30,31.6417,-8.0033,'Bleu Majorelle et couture.'],
    ['Palais de la Bahia','mon','Kasbah',1,10,31.6216,-7.9831,'Plafonds peints et zellige.'],
    ['Médersa Ben Youssef','mon','Médina',1,5,31.6318,-7.9862,'Ancienne école coranique sculptée.'],
    ['Souks de la médina','sho','Médina',2.5,0,31.6295,-7.9860,'Cuir, lanternes, épices.'],
    ['Tombeaux saadiens','mon','Kasbah',0.75,7,31.6170,-7.9887,'Mausolée en marbre de Carrare.'],
    ['Le Jardin Secret','nat','Médina',1,9,31.6300,-7.9880,'Jardin islamique restauré.'],
    ['Vallée de l’Ourika','nat','Haut Atlas',8,35,31.3300,-7.7600,'Villages berbères et cascades.','d']
  ],
  fd:[
    ['Jus d’orange et msemen','Petit-déjeuner','Médina',3,31.6260,-7.9890,'Crêpe feuilletée et miel.','b'],
    ['Stands de Jemaa el-Fna','Street-food','Médina',10,31.6258,-7.9891,'Harira, brochettes, escargots.','d'],
    ['Tajine sur un rooftop','Marocain','Médina',22,31.6290,-7.9870,'Tajine citron confit, vue sur l’Atlas.','ld'],
    ['Café des épices','Café','Rahba Kedima',15,31.6302,-7.9862,'Terrasse au-dessus du marché.','l'],
    ['Dîner dans un riad','Gastronomique','Médina',70,31.6310,-7.9900,'Pastilla et méchoui, patio aux bougies.','d']
  ],
  xp:[
    ['Hammam et gommage','nat',2,35,'Savon noir et rhassoul.','j'],
    ['Désert d’Agafay au coucher du soleil','ave',5,70,'Dunes de pierre, chameau, dîner sous tente.','s',31.4560,-8.1640,'Agafay'],
    ['Montgolfière au lever du soleil','ave',4,180,'Vol au-dessus de la palmeraie.','j',31.6700,-7.9500,'Palmeraie'],
    ['Cours de cuisine marocaine','gou',3,45,'Marché, épices, tajine.','j']
  ]
});

D('reykjavik','Reykjavik','Islande',64.1466,-21.9426,'ISL',{
  cur:'Couronne islandaise (ISK)', lang:'Islandais (anglais partout)', plug:'C/F · 230 V', utc:'UTC+0', tip:'Pas de pourboire attendu.',
  best:[6,7,8,9,2,3], pk:[6,7,8], hi:[2,3,3,6,10,12,14,14,11,7,4,2], meal:[20,40,95], local:10,
  art:{sky:['#18324f','#4d7aa0'],sun:'#dfeffc',far:'#6d8ba8',mid:'#2d4660',near:'#162536',sea:'#21415f',el:['house','house','stepped','house','house'],feat:['aurora','mountain']},
  stay:[['Auberge','Centre',55,64.1460,-21.9330],['Hôtel 3★','Centre',225,64.1440,-21.9300],['Boutique-hôtel','Laugavegur',320,64.1440,-21.9250],['Hôtel de luxe','Port',650,64.1490,-21.9340]],
  pl:[
    ['Hallgrímskirkja','vue','Centre',1,10,64.1417,-21.9266,'Église en orgues basaltiques, tour panoramique.'],
    ['Harpa et front de mer','qua','Port',1,0,64.1504,-21.9326,'Façade de verre et sculpture Sun Voyager.'],
    ['Perlan','vue','Öskjuhlíð',2,37,64.1290,-21.9190,'Grotte de glace artificielle et vue.'],
    ['Sky Lagoon','nat','Kópavogur',3,85,64.1160,-21.9450,'Bain géothermal face à l’océan.'],
    ['Blue Lagoon','nat','Grindavík',4,85,63.8804,-22.4495,'Eaux laiteuses dans la lave.'],
    ['Laugavegur by night','nui','Centre',2.5,0,64.1450,-21.9290,'Bars minuscules et concerts.','e'],
    ['Cercle d’Or','nat','Sud-Ouest',8,90,64.2559,-21.1295,'Þingvellir, geysers et cascade de Gullfoss.','d'],
    ['Côte sud et plage noire','nat','Vík',10,110,63.5280,-19.5130,'Seljalandsfoss, Skógafoss, Reynisfjara.','d']
  ],
  fd:[
    ['Hot-dog du port','Snack','Centre',5,64.1484,-21.9400,'Le pylsa le plus célèbre du pays.','l'],
    ['Soupe de homard','Fruits de mer','Port',30,64.1510,-21.9420,'Bol fumant sur le vieux port.','l'],
    ['Halle Hlemmur','Halle gourmande','Hlemmur',25,64.1430,-21.9150,'Ancien terminal de bus devenu halle.','ld'],
    ['Boulangerie et kanelsnúður','Boulangerie','Centre',7,64.1460,-21.9310,'Brioche à la cannelle.','b'],
    ['Dîner néo-nordique','Gastronomique','Centre',115,64.1470,-21.9380,'Agneau, skyr et poissons du jour.','d']
  ],
  xp:[
    ['Chasse aux aurores boréales','nat',4,75,'De septembre à mars, selon la météo.','s'],
    ['Observation des baleines','nat',3,90,'Baie de Faxaflói, bateau chauffé.','j',64.1510,-21.9420,'Port'],
    ['Snorkeling à Silfra','ave',4,150,'Entre deux plaques tectoniques, eau à 2 °C.','j',64.2560,-21.1170,'Þingvellir']
  ]
});

D('santorin','Santorin','Grèce',36.3932,25.4615,'ISL',{
  cur:'Euro (EUR)', lang:'Grec', plug:'C/F · 230 V', utc:'UTC+2, UTC+3 l’été', tip:'Arrondir ou 5 à 10 %.',
  best:[5,6,9,10], pk:[6,7,8,9], hi:[14,15,16,19,23,27,29,29,26,23,19,16], meal:[12,28,90], local:12,
  art:{sky:['#f7a07a','#ffe6cc'],sun:'#fff7ea',far:'#d4a48c',mid:'#a86a50',near:'#5c3428',sea:'#1f5fa0',el:['cube','cube','cube','cube','cube'],feat:['caldera']},
  stay:[['Auberge','Perissa',40,36.3550,25.4760],['Hôtel 3★','Kamari',165,36.3770,25.4830],['Suite troglodyte','Imerovigli',330,36.4340,25.4220],['Hôtel de luxe','Oia',850,36.4610,25.3760]],
  pl:[
    ['Oia au coucher du soleil','vue','Oia',2.5,0,36.4618,25.3753,'Le coucher de soleil le plus photographié d’Europe.','e'],
    ['Randonnée Fira–Oia','nat','Caldeira',4,0,36.4300,25.4100,'10 km sur la crête de la caldeira.'],
    ['Fira et ses ruelles','qua','Fira',1.5,0,36.4167,25.4319,'Le village perché au-dessus du port.'],
    ['Site d’Akrotiri','mon','Akrotiri',1.5,20,36.3517,25.4033,'La Pompéi minoenne sous la cendre.'],
    ['Plage rouge','pla','Akrotiri',2.5,0,36.3486,25.3953,'Falaise rouge et eau turquoise.'],
    ['Plage de Perissa','pla','Perissa',3,0,36.3550,25.4760,'Sable volcanique noir.'],
    ['Skaros à Imerovigli','vue','Imerovigli',1.5,0,36.4340,25.4220,'Rocher fortifié face à la caldeira.'],
    ['Dégustation d’assyrtiko','gou','Pyrgos',1.5,30,36.3920,25.4380,'Vins volcaniques en terrasse.'],
    ['Village de Pyrgos','qua','Pyrgos',1.5,0,36.3830,25.4500,'Le village intérieur, calme et blanc.']
  ],
  fd:[
    ['Gyros à Fira','Street-food','Fira',5,36.4160,25.4320,'Pita, tzatziki, frites.','l'],
    ['Brunch à Imerovigli','Café','Imerovigli',25,36.4330,25.4230,'Yaourt, miel et vue sur la mer.','b'],
    ['Taverne de poissons à Ammoudi','Taverne','Oia',45,36.4600,25.3720,'Poulpe grillé au pied des falaises.','d'],
    ['Taverne à Pyrgos','Taverne','Pyrgos',30,36.3830,25.4510,'Fava et tomates séchées.','ld'],
    ['Restaurant face à la caldeira','Gastronomique','Fira',95,36.4200,25.4310,'Dîner au-dessus du volcan.','d']
  ],
  xp:[
    ['Catamaran dans la caldeira','vue',5,120,'Volcan, sources chaudes, dîner à bord.','j',36.3700,25.4300,'Vlychada'],
    ['Plongée sur les falaises volcaniques','ave',3,90,'Baptême ou exploration.','j'],
    ['Quad autour de l’île','ave',8,45,'Location à la journée, pistes et criques.','j']
  ]
});

D('newyork','New York','États-Unis',40.7128,-74.006,'NA',{
  cur:'Dollar (USD)', lang:'Anglais', plug:'A/B · 120 V (adaptateur)', utc:'UTC−5, UTC−4 l’été', tip:'Pourboire attendu : 18 à 22 %.',
  best:[4,5,6,9,10,12], pk:[6,7,12], hi:[4,6,10,17,22,27,29,29,25,18,12,6], meal:[18,38,120], local:9,
  art:{sky:['#f48b6a','#fde0c8'],sun:'#fff3e4',far:'#c9a3a3',mid:'#4a3f5a',near:'#211c2e',sea:'#2c4f75',el:['skyscraper','empire','skyscraper','tower','skyscraper','skyscraper'],feat:['bridge']},
  stay:[['Auberge','Upper West Side',70,40.7990,-73.9680],['Hôtel 3★','Midtown',265,40.7550,-73.9870],['Boutique-hôtel','Lower East Side',380,40.7200,-73.9880],['Palace','Central Park South',920,40.7650,-73.9760]],
  pl:[
    ['Statue de la Liberté et Ellis Island','mon','Battery Park',4,25,40.6892,-74.0445,'Ferry, musée de l’immigration.'],
    ['Central Park','nat','Midtown',2.5,0,40.7829,-73.9654,'341 hectares au milieu des tours.'],
    ['The Met','art','Upper East Side',3,28,40.7794,-73.9632,'5 000 ans d’art.'],
    ['MoMA','art','Midtown',2.5,28,40.7614,-73.9776,'Van Gogh, Warhol, Pollock.'],
    ['Top of the Rock','vue','Midtown',1,40,40.7593,-73.9794,'Vue frontale sur l’Empire State Building.'],
    ['High Line et Chelsea','qua','Chelsea',2,0,40.7480,-74.0048,'Voie ferrée devenue jardin suspendu.'],
    ['Pont de Brooklyn et DUMBO','qua','Brooklyn',2,0,40.7033,-73.9903,'Traversée à pied, vue sur Manhattan.'],
    ['Mémorial du 11-Septembre','mon','Financial District',2,33,40.7115,-74.0134,'Bassins et musée.'],
    ['Comédie musicale à Broadway','nui','Times Square',3,140,40.7590,-73.9845,'Soirée de spectacle.','e']
  ],
  fd:[
    ['Bagel à Lower East Side','Deli','Lower East Side',9,40.7225,-73.9883,'Saumon fumé et cream cheese.','b'],
    ['Pizza à la part','Pizzeria','Greenwich Village',5,40.7305,-74.0021,'La slice new-yorkaise.','l'],
    ['Pastrami chez Katz’s','Deli','Lower East Side',35,40.7223,-73.9874,'Sandwich pastrami depuis 1888.','l'],
    ['Chelsea Market','Halle gourmande','Chelsea',25,40.7424,-74.0061,'Tacos, homard, ramen.','ld'],
    ['Dîner à Williamsburg','Bistro','Brooklyn',45,40.7140,-73.9610,'Brooklyn branché.','d'],
    ['Steakhouse','Grill','Midtown',110,40.7580,-73.9800,'Côte de bœuf maturée.','d']
  ],
  xp:[
    ['Survol de Manhattan en hélicoptère','vue',0.5,230,'15 minutes au-dessus de l’Hudson.','j',40.7010,-74.0090,'Downtown'],
    ['Match NBA au Madison Square Garden','nui',3,150,'D’octobre à avril.','s',40.7505,-73.9934,'Midtown'],
    ['Gospel à Harlem','art',2,60,'Messe du dimanche avec chorale.','j',40.8116,-73.9465,'Harlem']
  ]
});

D('tokyo','Tokyo','Japon',35.6762,139.6503,'AS',{
  cur:'Yen (JPY)', lang:'Japonais', plug:'A/B · 100 V (adaptateur)', utc:'UTC+9', tip:'Pas de pourboire.',
  best:[3,4,5,10,11], pk:[3,4,8,10,11], hi:[10,10,14,19,23,26,30,31,27,22,17,12], meal:[8,22,90], local:7,
  art:{sky:['#f2909a','#ffe4d6'],sun:'#fff1ec',far:'#d9b4bf',mid:'#5a4a6b',near:'#271f33',el:['skyscraper','pagoda','tower','skyscraper','skytree','skyscraper'],feat:['fuji']},
  stay:[['Hôtel capsule','Asakusa',32,35.7120,139.7960],['Hôtel 3★','Shinjuku',145,35.6930,139.7000],['Boutique-hôtel','Shibuya',250,35.6600,139.7000],['Palace','Marunouchi',720,35.6810,139.7640]],
  pl:[
    ['Sanctuaire Meiji et Harajuku','mon','Harajuku',2,0,35.6764,139.6993,'Forêt sacrée puis rue Takeshita.'],
    ['Shibuya Crossing et Shibuya Sky','vue','Shibuya',1.5,15,35.6595,139.7005,'Le carrefour géant vu du toit.'],
    ['Senso-ji et Asakusa','mon','Asakusa',2,0,35.7148,139.7967,'Le plus vieux temple de Tokyo.'],
    ['teamLab Planets','art','Toyosu',2,25,35.6491,139.7898,'Art numérique immersif, pieds dans l’eau.'],
    ['Jardin Shinjuku Gyoen','nat','Shinjuku',1.5,3,35.6852,139.7100,'Cerisiers au printemps, érables en automne.'],
    ['Akihabara','sho','Akihabara',2,0,35.6984,139.7731,'Électronique, manga, arcades.'],
    ['Tokyo Skytree','vue','Sumida',1.5,20,35.7101,139.8107,'Plateforme à 350 m.'],
    ['Golden Gai et Omoide Yokocho','nui','Shinjuku',2.5,0,35.6938,139.7046,'Ruelles de bars de six places.','e'],
    ['Mont Fuji et Hakone','nat','Hakone',10,60,35.2324,139.1069,'Lac Ashi, téléphérique, onsen.','d']
  ],
  fd:[
    ['Petit-déjeuner au konbini','Konbini','Partout',5,35.6900,139.7000,'Onigiri, café, œuf onsen.','b'],
    ['Sushi au marché de Tsukiji','Marché','Tsukiji',20,35.6654,139.7707,'Thon et oursin au comptoir.','l'],
    ['Bol de ramen','Ramen','Shinjuku',10,35.6910,139.7030,'Tonkotsu ou shoyu, au ticket.','ld'],
    ['Izakaya à Shinjuku','Izakaya','Shinjuku',30,35.6930,139.7020,'Yakitori et bière pression.','d'],
    ['Omakase à Ginza','Gastronomique','Ginza',150,35.6717,139.7650,'Le chef choisit, pièce par pièce.','d']
  ],
  xp:[
    ['Cérémonie du thé','art',1.5,45,'Matcha et wagashi en tatami.','j',35.7140,139.7950,'Asakusa'],
    ['Cours de sushi','gou',2.5,80,'Riz, découpe, nigiri.','j',35.6654,139.7707,'Tsukiji'],
    ['Karaoké à Shinjuku','nui',2,15,'Cabine privée et boissons à volonté.','s',35.6930,139.7020,'Shinjuku']
  ]
});

D('bangkok','Bangkok','Thaïlande',13.7563,100.5018,'AS',{
  cur:'Baht (THB)', lang:'Thaï', plug:'A/B/C/O · 220 V', utc:'UTC+7', tip:'Arrondir ; 10 % dans les restaurants chics.',
  best:[11,12,1,2], pk:[12,1,4], hi:[32,33,34,35,34,33,33,32,32,32,32,31], meal:[3,12,60], local:4,
  art:{sky:['#f58a5c','#ffdcb0'],sun:'#fff0d8',far:'#e2a57f',mid:'#a2473a',near:'#4a1f1f',sea:'#5b6f6a',el:['prang','house','skyscraper','prang','house','skyscraper'],feat:['river','palms']},
  stay:[['Auberge','Banglamphu',12,13.7590,100.4970],['Hôtel 3★','Silom',55,13.7270,100.5300],['Boutique-hôtel','Riverside',110,13.7400,100.5120],['Palace','Bord du Chao Phraya',320,13.7236,100.5141]],
  pl:[
    ['Grand Palais et Wat Phra Kaew','mon','Rattanakosin',2.5,14,13.7500,100.4913,'Bouddha d’émeraude et dorures.'],
    ['Wat Pho','mon','Rattanakosin',1.5,8,13.7465,100.4927,'Bouddha couché de 46 mètres.'],
    ['Wat Arun','mon','Thonburi',1,5,13.7437,100.4889,'Le temple de l’Aube, porcelaine incrustée.'],
    ['Klongs en longtail','nat','Thonburi',1.5,30,13.7440,100.4870,'Canaux et maisons sur pilotis.'],
    ['Maison de Jim Thompson','art','Pathum Wan',1,6,13.7494,100.5280,'Maisons en teck et soie.'],
    ['Parc Lumphini','nat','Silom',1.5,0,13.7310,100.5410,'Varans et tai-chi au petit matin.'],
    ['Marché de Chatuchak','sho','Chatuchak',3,0,13.7999,100.5500,'15 000 stands, le week-end.'],
    ['Yaowarat by night','qua','Chinatown',2.5,0,13.7400,100.5100,'Néons et street-food.','e'],
    ['Rooftop bar','nui','Silom',2,25,13.7210,100.5170,'Cocktail au 63ᵉ étage.','e'],
    ['Ayutthaya','mon','Ayutthaya',8,30,14.3550,100.5680,'L’ancienne capitale du Siam.','d']
  ],
  fd:[
    ['Mango sticky rice','Dessert','Banglamphu',3,13.7580,100.4980,'Riz gluant, mangue, lait de coco.','b'],
    ['Pad thaï de Thip Samai','Street-food','Phra Nakhon',6,13.7527,100.5049,'Cuit au feu de bois, enveloppé d’omelette.','ld'],
    ['Street-food de Yaowarat','Street-food','Chinatown',8,13.7398,100.5093,'Crabe au curry, nouilles, dim sum.','d'],
    ['Food court d’Iconsiam','Halle gourmande','Thonburi',12,13.7266,100.5101,'Marché flottant intérieur.','l'],
    ['Table thaïe contemporaine','Gastronomique','Sukhumvit',80,13.7300,100.5400,'Menu dégustation de saison.','d']
  ],
  xp:[
    ['Massage thaï à l’école de Wat Pho','nat',1,15,'Le massage traditionnel à sa source.','j',13.7465,100.4927,'Rattanakosin'],
    ['Combat de muay-thaï','nui',3,60,'Stade de Rajadamnern.','s',13.7620,100.5050,'Rajadamnern'],
    ['Cours de cuisine thaïe','gou',4,40,'Marché, curry vert, tom yam.','j']
  ]
});

D('bali','Bali','Indonésie',-8.5069,115.2625,'AS',{
  cur:'Roupie (IDR)', lang:'Indonésien, balinais', plug:'C/F · 230 V', utc:'UTC+8', tip:'5 à 10 % si le service n’est pas inclus.',
  best:[4,5,6,7,8,9,10], pk:[7,8,12], hi:[31,31,31,32,31,30,30,30,31,32,32,31], meal:[4,12,55], local:12,
  art:{sky:['#f7a45b','#ffe7b8'],sun:'#fff6de',far:'#9cb38b',mid:'#3f6b4a',near:'#1d3a2a',sea:'#2a7a8c',el:['meru','house','meru'],feat:['volcano','terraces','palms']},
  stay:[['Auberge','Canggu',12,-8.6478,115.1385],['Hôtel 3★','Ubud',55,-8.5069,115.2625],['Villa avec piscine','Ubud',135,-8.5000,115.2600],['Resort de luxe','Uluwatu',460,-8.8150,115.0880]],
  pl:[
    ['Rizières de Tegallalang','nat','Ubud',1.5,2,-8.4342,115.2790,'Terrasses vertes au lever du jour.'],
    ['Forêt des singes','nat','Ubud',1.5,7,-8.5188,115.2585,'Temples moussus et macaques.'],
    ['Temple de Tirta Empul','mon','Tampaksiring',1.5,4,-8.4153,115.3153,'Sources sacrées et bain rituel.'],
    ['Cascade de Tegenungan','nat','Gianyar',1.5,2,-8.5753,115.2903,'Bassin naturel dans la jungle.'],
    ['Palais et marché d’Ubud','sho','Ubud',1.5,0,-8.5069,115.2625,'Artisanat et danse legong le soir.'],
    ['Temple de Tanah Lot','mon','Tabanan',1.5,5,-8.6212,115.0868,'Temple sur un rocher dans la mer.'],
    ['Plage de Seminyak','pla','Seminyak',3,0,-8.6913,115.1570,'Sable, surf et coucher de soleil.'],
    ['Uluwatu et danse kecak','mon','Uluwatu',3,15,-8.8291,115.0849,'Temple en falaise et danse au crépuscule.','e'],
    ['Lever du soleil au mont Batur','ave','Kintamani',7,45,-8.2420,115.3750,'Ascension de nuit, 2 h de marche.','d'],
    ['Nusa Penida','nat','Nusa Penida',10,60,-8.7278,115.5444,'Falaise de Kelingking et raies manta.','d']
  ],
  fd:[
    ['Smoothie bowl à Canggu','Café','Canggu',7,-8.6478,115.1385,'Fruits tropicaux et granola.','b'],
    ['Warung nasi campur','Warung','Ubud',4,-8.5070,115.2600,'Riz et petits plats du jour.','ld'],
    ['Babi guling','Spécialité','Ubud',6,-8.5060,115.2630,'Cochon de lait rôti aux épices.','l'],
    ['Fruits de mer à Jimbaran','Plage','Jimbaran',30,-8.7820,115.1640,'Grillades les pieds dans le sable.','d'],
    ['Table gastronomique','Gastronomique','Ubud',120,-8.5100,115.2630,'Produits de l’île, menu long.','d']
  ],
  xp:[
    ['Cours de cuisine balinaise','gou',4,35,'Marché du matin et repas.','j',-8.5069,115.2625,'Ubud'],
    ['Rafting sur l’Ayung','ave',3,40,'Rapides de classe II–III.','j',-8.4900,115.2400,'Ubud'],
    ['Cours de surf à Kuta','ave',2,30,'Vagues douces pour débuter.','j',-8.7180,115.1690,'Kuta']
  ]
});

D('mexico','Mexico','Mexique',19.4326,-99.1332,'NA',{
  cur:'Peso (MXN)', lang:'Espagnol', plug:'A/B · 127 V (adaptateur)', utc:'UTC−6', tip:'Pourboire attendu : 10 à 15 %.',
  best:[10,11,12,1,2,3,4], pk:[12,3,4], hi:[22,24,26,27,27,25,23,24,23,23,22,21], meal:[5,15,70], local:3,
  art:{sky:['#f2785a','#ffd9b0'],sun:'#fff0dc',far:'#e3a98c',mid:'#b0403e',near:'#4e1c2a',el:['house','dome','tower','house','pyramid'],feat:['volcano']},
  stay:[['Auberge','Centro',15,19.4340,-99.1360],['Hôtel 3★','Roma',72,19.4180,-99.1620],['Boutique-hôtel','Condesa',145,19.4120,-99.1720],['Palace','Polanco',410,19.4330,-99.1960]],
  pl:[
    ['Zócalo et Templo Mayor','mon','Centro',2,6,19.4352,-99.1312,'Cœur aztèque et cathédrale.'],
    ['Musée national d’anthropologie','art','Chapultepec',3,6,19.4260,-99.1863,'Pierre du Soleil et cultures précolombiennes.'],
    ['Palacio de Bellas Artes','art','Centro',1,5,19.4352,-99.1412,'Fresques de Rivera, coupole Art déco.'],
    ['Bois de Chapultepec et château','nat','Chapultepec',2.5,6,19.4204,-99.1819,'Château impérial sur la colline.'],
    ['Musée Frida Kahlo','art','Coyoacán',1.5,17,19.3551,-99.1625,'La Casa Azul, à réserver.'],
    ['Roma et Condesa','qua','Roma',2,0,19.4150,-99.1650,'Art déco, cafés, jacarandas.'],
    ['Xochimilco en trajinera','nat','Xochimilco',2.5,20,19.2573,-99.1049,'Barques colorées et mariachis.'],
    ['Lucha libre à l’Arena México','nui','Doctores',2.5,20,19.4245,-99.1520,'Masques et voltiges.','e'],
    ['Teotihuacan','mon','Teotihuacan',6,25,19.6925,-98.8438,'Pyramides du Soleil et de la Lune.','d']
  ],
  fd:[
    ['Churros El Moro','Goûter','Centro',5,19.4335,-99.1420,'Churros et chocolat depuis 1935.','b'],
    ['Tacos al pastor','Taquería','Centro',4,19.4330,-99.1400,'Porc à la broche et ananas.','ld'],
    ['Marché de Coyoacán','Marché','Coyoacán',8,19.3500,-99.1620,'Tostadas et jus frais.','l'],
    ['Cantina historique','Cantina','Centro',20,19.4340,-99.1370,'Mezcal et botanas.','d'],
    ['Table gastronomique','Gastronomique','Polanco',180,19.4330,-99.1960,'Mole vieilli, menu dégustation.','d']
  ],
  xp:[
    ['Montgolfière à Teotihuacan','ave',4,150,'Lever du soleil sur les pyramides.','j',19.6925,-98.8438,'Teotihuacan'],
    ['Cours de cuisine mexicaine','gou',4,55,'Salsas, tortillas, mole.','j'],
    ['Mezcal et street-food','gou',3,60,'Balade nocturne guidée.','s',19.4150,-99.1650,'Roma']
  ]
});

D('lecap','Le Cap','Afrique du Sud',-33.9249,18.4241,'AF',{
  cur:'Rand (ZAR)', lang:'Anglais, afrikaans, xhosa', plug:'M/N · 230 V (adaptateur)', utc:'UTC+2', tip:'10 à 15 % au restaurant.',
  best:[11,12,1,2,3], pk:[12,1], hi:[26,27,25,23,20,18,18,18,19,21,24,25], meal:[8,18,55], local:8,
  art:{sky:['#f5976a','#ffe2c4'],sun:'#fff3e4',far:'#c99c86',mid:'#5d4a5a',near:'#2b2230',sea:'#21678f',el:['house','house','tower','house'],feat:['tablemtn']},
  stay:[['Auberge','Gardens',18,-33.9330,18.4120],['Hôtel 3★','City Bowl',88,-33.9230,18.4200],['Boutique-hôtel','Camps Bay',165,-33.9510,18.3780],['Palace','V&A Waterfront',460,-33.9040,18.4200]],
  pl:[
    ['Montagne de la Table','vue','Table Mountain',3,25,-33.9628,18.4098,'Téléphérique rotatif et plateau.'],
    ['Plage de Boulders','nat','Simon’s Town',1.5,9,-34.1975,18.4510,'Colonie de manchots du Cap.'],
    ['Bo-Kaap','qua','Bo-Kaap',1,0,-33.9208,18.4140,'Maisons multicolores du quartier malais.'],
    ['V&A Waterfront','sho','Waterfront',2,0,-33.9036,18.4207,'Port, Zeitz MOCAA, marchés.'],
    ['Robben Island','mon','Robben Island',4,30,-33.8076,18.3712,'La prison de Nelson Mandela.'],
    ['Jardin de Kirstenbosch','nat','Newlands',2,12,-33.9875,18.4327,'Fynbos et passerelle dans les arbres.'],
    ['Plage de Camps Bay','pla','Camps Bay',3,0,-33.9510,18.3770,'Sable blanc sous les Douze Apôtres.'],
    ['Lion’s Head au coucher du soleil','vue','Signal Hill',3,0,-33.9351,18.3890,'Randonnée de 2 h, retour à la frontale.','e'],
    ['Cap de Bonne-Espérance','nat','Péninsule',8,25,-34.3568,18.4740,'Route de Chapman’s Peak et pointe sud.','d'],
    ['Route des vins de Stellenbosch','gou','Stellenbosch',8,60,-33.9321,18.8602,'Domaines historiques et dégustations.','d']
  ],
  fd:[
    ['Café et rusks','Café','Gardens',6,-33.9330,18.4130,'Petit-déjeuner local.','b'],
    ['Cuisine malaise au Bo-Kaap','Spécialité','Bo-Kaap',10,-33.9210,18.4150,'Bobotie et samoussas.','l'],
    ['Neighbourgoods Market','Marché','Woodstock',12,-33.9275,18.4573,'Le samedi, producteurs et food trucks.','l'],
    ['Fish & chips à Kalk Bay','Port','Kalk Bay',12,-34.1280,18.4490,'Poisson du jour sur le quai.','l'],
    ['Braai','Grill','City Bowl',25,-33.9250,18.4180,'Barbecue sud-africain.','d'],
    ['Table gastronomique','Gastronomique','City Bowl',90,-33.9230,18.4190,'Menu long, vins du Cap.','d']
  ],
  xp:[
    ['Baleines à Hermanus','nat',8,60,'De juin à novembre, depuis la falaise.','j',-34.4187,19.2345,'Hermanus'],
    ['Parapente depuis Lion’s Head','ave',1,110,'Atterrissage sur la plage.','j',-33.9351,18.3890,'Signal Hill'],
    ['Surf à Muizenberg','ave',2,35,'Cabines colorées et vagues douces.','j',-34.1080,18.4700,'Muizenberg']
  ]
});
