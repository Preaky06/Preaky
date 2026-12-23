// node src/essai.test.js : conversations types contre le moteur d'essai
const M=require("./moteur.js"),a=require("assert"),now=new Date(2026,11,23,15,0); // mercredi
const F={company:"Chez Marcel",hours:["","12h-14h, 19h-22h","12h-14h, 19h-22h","12h-14h, 19h-22h","12h-14h, 19h-23h","19h-23h","12h-15h"],address:"12 rue des Halles, Nantes. Parking gratuit derrière l'église",services:"Menu du midi : 19 €\nMenu dégustation : 48 €",booking:"table",max:"8",subjects:"devis, réclamation, privatisation",humanName:"Marcel",humanPhone:"0612345678",voice:"Alma"};
const L=[{question:"Acceptez-vous les chiens ?",answer:"Oui, tenus en laisse."}];let ok=0;
function t(nom,f,res,...tours){const c=M.appel({...F,...f},L,res,now);c.accueil();let r;for(const [dit,att] of tours){r=dit==="#decroche"?c.decroche():dit==="#absent"?c.absent():c.repondre(dit);a.match(r.texte,att,nom+" | "+dit+" => "+r.texte);}ok++;return c.bilan();}
let b=t("réservation",{},[],["Bonjour, je voudrais réserver une table pour samedi soir",/quelle heure/],["vers 20 heures",/combien/],["On sera quatre, et ma fille est allergique aux noix",/quel nom/],["Julie Bernard",/samedi 26 décembre, 20 h, 4 personnes, au nom de Julie Bernard, allergie signalée : noix/],["oui c'est ça",/réservé/],["non merci, au revoir",/bonne journée/]);
a.equal(b.result,"rdv");a.equal(b.resa.heure,1200);
b=t("tout d'un coup",{},[],["Une table pour 2 demain à 20h30",/quel nom/],["Au nom de Petit",/jeudi 24 décembre, 20 h 30, 2 personnes, au nom de Petit/],["non, plutôt 21h",/corrigé.*21 h, 2/],["parfait",/réservé/]);
t("jour fermé",{},[],["Je veux réserver lundi à midi pour 3",/fermés le lundi/],["mardi alors",/quel nom/],["Le Goff",/12 h, 3 personnes/]);
t("heure fermée",{},[],["une table samedi à 15h pour 2 personnes",/fermés.*19 h à 23 h/],["8 heures",/quel nom/],["Roy",/20 h, 2/]);
b=t("groupe",{},[],["On serait douze samedi, vous avez de la place ?",/À partir de 9 personnes.*Marcel/],["Claire",/Ne quittez pas/],["#decroche",/Claire.*12 personnes/]);a.equal(b.result,"transfere");
t("dimanche",{},[],["Vous êtes ouverts dimanche ?",/Oui, le dimanche.*12 h à 15 h/]);
t("lundi",{},[],["vous êtes ouvert lundi ?",/Non.*mardi/]);
t("horaires",{},[],["C'est quoi vos horaires ?",/du mardi au jeudi/]);
t("parking",{},[],["On peut se garer facilement ?",/Parking gratuit/],["Vous acceptez les chiens ?",/laisse/],["Le menu dégustation est à combien ?",/48 €/]);
b=t("humain",{},[],["Je veux parler à quelqu'un",/Marcel.*part de qui/],["c'est Karim Petit",/Ne quittez pas/],["#absent",/numéro/],["06 11 22 33 44",/06 11 22 33 44/]);a.equal(b.result,"message");
t("sujet réservé",{},[],["J'ai une réclamation à faire",/il vous faut Marcel/]);
b=t("inconnu",{},[],["Vous avez un aquarium ?",/ne rien inventer/],["non ça ira",/autre chose/],["au revoir",/Merci/]);a.deepEqual(b.inconnues,["Vous avez un aquarium ?"]);
t("deux inconnues",{},[],["Vous avez un aquarium ?",/inventer/],["Et des perroquets ?",/passe Marcel/]);
t("question pendant la réservation",{},[],["Je voudrais réserver",/quel jour/],["Il y a un parking ?",/Parking gratuit.*quel jour/],["vendredi 20h",/combien/],["six",/quel nom/]);
const R=[{jour:"2026-12-24",heure:840,nb:0,nom:"Inès Laurent",note:""}],S={booking:"rdv",hours:Array(7).fill("9h-19h"),services:"Coupe femme : 42 €"};
b=t("décaler",S,R,["Je voudrais décaler mon rendez-vous",/quel nom/],["Laurent",/retrouvé/],["samedi à 11h",/samedi 26 décembre, 11 h, au nom de Inès Laurent/],["oui",/déplacé/]);a.equal(R[0].annulee,true);
const Q=[{jour:"2026-12-24",heure:840,nb:0,nom:"X",note:""}];
t("créneau pris",S,Q,["Un rendez-vous demain à 14h",/déjà pris.*14 h 30 ou 15 h/],["14h30",/quel nom/]);
t("annuler",S,Q,["Je dois annuler mon rendez-vous",/quel nom/],["X",/./]);
t("sans réservation",{booking:"aucun"},[],["Je voudrais un rendez-vous",/Je vous passe Marcel/]);
t("sans numéro d'équipe",{humanPhone:""},[],["je veux un humain",/message/],["Paul",/numéro/]);
t("urgence",{},[],["mon mari est inconscient",/112/]);
t("fiche vide",{hours:[],services:"",address:"",humanName:"",humanPhone:""},[],["vos horaires ?",/pas cette information/]);
console.log(ok+" conversations OK");
