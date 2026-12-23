/* Essai écrit d'Alma : règles simples, réponses tirées de la fiche et de rien d'autre.
   AlmaMoteur.appel(fiche, reponses, reservations, maintenant) -> {accueil, repondre, decroche, absent, bilan} */
var AlmaMoteur=(function(){
"use strict";
var JOURS=["lundi","mardi","mercredi","jeudi","vendredi","samedi","dimanche"];
var MOIS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
var NB={un:1,une:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10,onze:11,douze:12,quinze:15,vingt:20};
var NBRE="(\\d{1,3}|"+Object.keys(NB).join("|")+")";
function n(t){return String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe").replace(/[’']/g," ").replace(/[^a-z0-9:\/ ]+/g," ").replace(/\s+/g," ").trim();}
function val(x){return NB[x]||parseInt(x,10);}
function maj(s){return s.charAt(0).toUpperCase()+s.slice(1);}
function heure(m){m=m%1440;var h=Math.floor(m/60),r=m%60;return h+" h"+(r?" "+String(r).padStart(2,"0"):"");}
function jourSem(d){return (d.getDay()+6)%7;}
function cle(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function dateDite(d){return JOURS[jourSem(d)]+" "+d.getDate()+" "+MOIS[d.getMonth()];}
function plages(txt){
  var re=/(\d{1,2})\s*(?:h|:)?\s*(\d{2})?\s*(?:-|–|—|à|a)\s*(\d{1,2})\s*(?:h|:)?\s*(\d{2})?/gi,m,o=[];
  while((m=re.exec(txt||""))){var a=+m[1]*60+ +(m[2]||0),b=+m[3]*60+ +(m[4]||0);if(b<=a)b+=1440;if(a<1440&&b<=2160)o.push([a,b]);}
  return o;
}
function dire(pl){return pl.map(function(p){return "de "+heure(p[0])+" à "+heure(p[1]);}).join(" et ");}
var VIDES=" le la les un une des de du d l et ou a au aux en est ce que qu vous nous je j on y il elle avez avoir etes sont pour par sur dans avec chez votre vos mon ma mes me moi se si pas ne plus c s t bonjour bonsoir svp plait peut peux puis faire fait faites est quel quelle quels quelles combien prix tarif tarifs coute cout voudrais savoir ";
function mots(t){return n(t).split(" ").filter(function(w){return w.length>1&&VIDES.indexOf(" "+w+" ")<0;}).map(function(w){return w.replace(/(es|s|x|e)$/,"");});}
function proche(a,b){return a===b||(a.length>4&&b.length>4&&a.slice(0,5)===b.slice(0,5));}
function commun(a,b){return a.filter(function(x){return b.some(function(y){return proche(x,y);});}).length;}

function appel(fiche,reponses,reservations,maintenant){
  var now=maintenant||new Date(),ag=fiche.voice||"Alma",f=ag==="Alma";
  var hum=(fiche.humanName||"").trim()||"l'équipe",table=fiche.booking!=="rdv",max=parseInt(fiche.max,10)||0;
  var H=JOURS.map(function(_,i){return plages((fiche.hours||[])[i]);}),connus=H.some(function(p){return p.length;});
  var sujets=String(fiche.subjects||"").split(/[,;\n]/).map(function(x){return x.trim();}).filter(Boolean);
  var services=String(fiche.services||"").split("\n").map(function(l){var k=l.lastIndexOf(":");return k>0?{nom:l.slice(0,k).trim(),prix:l.slice(k+1).trim()}:{nom:l.trim(),prix:""};}).filter(function(x){return x.nom;});
  var attend=null,r=null,rates=0,etat={nom:"",tel:"",sujet:"",resa:null,annulee:null,transfere:false,message:false,faits:[],inconnues:[],mots:0,tours:0,fini:false};
  function sortie(t,x){etat.mots+=t.split(/\s+/).length;return Object.assign({texte:t,oui:/^(confirme|passe|annule)$/.test(attend||"")},x||{});}
  function fait(x){if(etat.faits.indexOf(x)<0)etat.faits.push(x);}
  var AUTRE=" Je peux vous aider pour autre chose ?";

  function lireJour(t){
    var d=new Date(now.getFullYear(),now.getMonth(),now.getDate()),m,i;
    if(/apres demain/.test(t)){d.setDate(d.getDate()+2);return d;}
    if(/\bdemain\b/.test(t)){d.setDate(d.getDate()+1);return d;}
    if(/aujourd hui|ce soir|ce midi|cet apres midi/.test(t))return d;
    m=t.match(new RegExp("\\b(\\d{1,2}|premier) ("+MOIS.map(n).join("|")+")"));
    if(m){i=MOIS.map(n).indexOf(m[2]);var x=new Date(now.getFullYear(),i,parseInt(m[1],10)||1);if(x<d)x.setFullYear(x.getFullYear()+1);return x;}
    m=t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
    if(m&&+m[2]<=12){x=new Date(now.getFullYear(),+m[2]-1,+m[1]);if(x<d)x.setFullYear(x.getFullYear()+1);return x;}
    for(i=0;i<7;i++)if(new RegExp("\\b"+JOURS[i]+"\\b").test(t)){d.setDate(d.getDate()+((i-jourSem(d)+7)%7)+(/prochain/.test(t)&&i===jourSem(d)?7:0));return d;}
    return null;
  }
  function lireHeure(t){
    var m=t.match(new RegExp("\\b"+NBRE+" ?(?:h|heures?|:) ?(\\d{2}|et demie|et quart)?(?![a-z])")),v;
    if(m){v=val(m[1])*60+(/demie/.test(m[2]||"")?30:/quart/.test(m[2]||"")?15:+(m[2]||0));if(/du soir|ce soir/.test(t)&&v<720)v+=720;return v<1440?v:null;}
    if(/\bmidi\b/.test(t)&&!/apres midi/.test(t))return 720;
    if(attend==="heure"&&(m=t.match(new RegExp("\\b"+NBRE+"\\b")))&&val(m[1])<24)return val(m[1])*60;
    return null;
  }
  function lireNombre(t){
    var u=t.replace(new RegExp("\\b"+NBRE+" ?(h|heures?|:) ?(\\d{2}\\b)?","g")," ").replace(/\d{1,2}\/\d{1,2}/g," ").replace(new RegExp("\\b\\d{1,2} ("+MOIS.map(n).join("|")+")","g")," ");
    var m=u.match(new RegExp("\\b"+NBRE+" (?:personnes?|couverts?|adultes?)"))||u.match(new RegExp("(?:on (?:est|sera|serait|serons)|nous (?:sommes|serons|serions)|table (?:de|pour)|pour|tous les|a) "+NBRE+"(?! (?:coupe|table|rendez))\\b"));
    if(m&&!/^une?$/.test(m[1]))return val(m[1]);
    if(m&&/personne/.test(m[0]))return 1;
    if(attend==="nombre"){if(/seul/.test(t))return 1;m=u.match(new RegExp("\\b"+NBRE+"\\b"));if(m)return val(m[1]);}
    return null;
  }
  function lireNom(brut){
    var x=brut.replace(/[.,!?;]+/g," ").replace(/\b(bonjour|oui|alors|euh|c['’]est|au nom de|de la part de|je m['’]appelle|je suis|mon nom est|nom|madame|monsieur|mme|mr|m)\b\.?/gi," ").replace(/\d+/g," ").replace(/\s+/g," ").trim();
    return x&&x.split(" ").length<=4?x.split(" ").map(function(w){return /^(de|du|le|la|des)$/.test(w)?w:maj(w);}).join(" "):"";
  }
  function lireTel(t){var x=t.replace(/[^\d+]/g,"");return x.length>=10?x.replace(/(\d{2})(?=\d)/g,"$1 "):"";}

  function passer(sujet,intro){
    etat.sujet=etat.sujet||sujet;r=null;
    if(!(fiche.humanPhone||"").trim()){attend=etat.nom?"tel":"nomMsg";return sortie((intro||"")+"Je prends un message pour "+hum+", qui vous rappellera. "+(etat.nom?"À quel numéro ?":"C'est de la part de qui ?"));}
    if(etat.nom){attend="transfert";return sortie((intro||"")+"Je vous passe "+hum+" et je lui transmets votre demande. Ne quittez pas.",{transfert:true});}
    attend="nomTransfert";return sortie((intro||"")+"Je vous passe "+hum+". C'est de la part de qui ?");
  }
  function libre(d,h){return !reservations.concat(etat.resa?[etat.resa]:[]).some(function(x){return !x.annulee&&x.jour===cle(d)&&x.heure===h&&x!==r.ancienne;});}
  function suite(debut){
    debut=debut||"";
    if(table&&max&&r.nb>max){var nb=r.nb;fait("Demande pour "+nb+" personnes");return passer("Réservation pour "+nb+" personnes"+(r.jour?", "+dateDite(r.jour):""),"À partir de "+(max+1)+" personnes, c'est "+hum+" qui organise. ");}
    if(r.jour){
      var p=H[jourSem(r.jour)],nomJ=JOURS[jourSem(r.jour)];
      if(connus&&!p.length){r.jour=null;attend="jour";return sortie(debut+"Nous sommes fermés le "+nomJ+". Quel autre jour vous irait ?");}
      if(r.heure!=null){
        var ok=function(h){return !connus||p.some(function(q){return (h>=q[0]&&h<q[1])||(h+1440>=q[0]&&h+1440<q[1]);});};
        if(!ok(r.heure)&&r.heure<720&&ok(r.heure+720))r.heure+=720;
        if(!ok(r.heure)){var mauvaise=r.heure;r.heure=null;attend="heure";return sortie(debut+"À "+heure(mauvaise)+", nous sommes fermés. Le "+nomJ+", nous sommes ouverts "+dire(p)+". Quelle heure vous irait ?");}
        if(cle(r.jour)===cle(now)&&r.heure<=now.getHours()*60+now.getMinutes()){r.heure=null;attend="heure";return sortie(debut+"Cet horaire est déjà passé. Plus tard aujourd'hui, ou un autre jour ?");}
        if(!table&&!libre(r.jour,r.heure)){
          for(var k=1,alt=[];k<12&&alt.length<2;k++)if(ok(r.heure+30*k)&&libre(r.jour,r.heure+30*k))alt.push(heure(r.heure+30*k));
          var prise=r.heure;r.heure=null;attend=alt.length?"heure":"jour";
          return sortie(debut+heure(prise)+" est déjà pris. "+(alt.length?"Je peux vous proposer "+alt.join(" ou ")+".":"Quel autre jour vous irait ?"));
        }
      }
    }
    if(!r.jour){attend="jour";return sortie(debut+(r.heure==null?"Pour quel jour, et vers quelle heure ?":"Pour quel jour ?"));}
    if(r.heure==null){attend="heure";return sortie(debut+"Vers quelle heure ?");}
    if(table&&!r.nb){attend="nombre";return sortie(debut+"Vous serez combien ?");}
    if(!r.nom&&etat.nom)r.nom=etat.nom;
    if(!r.nom){attend="nom";return sortie(debut+"C'est à quel nom ?");}
    attend="confirme";
    return sortie(debut+"Je récapitule : "+recap(r)+". C'est bien ça ?");
  }
  function recap(x){var d=x.jour instanceof Date?x.jour:new Date(x.jour+"T12:00");return dateDite(d)+", "+heure(x.heure)+(x.nb?", "+x.nb+" personne"+(x.nb>1?"s":""):"")+", au nom de "+x.nom+(x.note?", "+x.note:"");}
  function remplir(t){
    var j=lireJour(t),h=lireHeure(t),b=table?lireNombre(t):null,ch=false;
    if(j){r.jour=j;ch=true;} if(h!=null){r.heure=h;ch=true;} if(b){r.nb=b;ch=true;} return ch;
  }
  function info(t,brut){
    var mt=mots(t),best=null,sc=0;
    reponses.forEach(function(a){var m=mots(a.question),c=m.length?commun(m,mt)/m.length:0;if(c>sc){sc=c;best=a;}});
    if(best&&sc>=.6){fait("Question : "+best.question);return best.answer;}
    var prix=/\b(prix|tarifs?|combien|cou?te|cher)\b/.test(t);
    var lignes=services.map(function(s){return {s:s,c:commun(mots(s.nom),mt)};}).filter(function(x){return x.c;}).sort(function(a,b){return b.c-a.c;});
    if(lignes.length&&(prix||/\b(vous (faites|avez|proposez)|menu|carte)\b/.test(t))){
      lignes=lignes.filter(function(x){return x.c===lignes[0].c;}).slice(0,3);fait("Tarif : "+lignes.map(function(x){return x.s.nom;}).join(", "));
      return lignes.map(function(x){return maj(x.s.nom)+(x.s.prix?" : "+x.s.prix:"");}).join(". ")+".";
    }
    if(prix&&services.length){fait("Tarifs");return "Voici nos tarifs : "+services.slice(0,4).map(function(s){return s.nom+(s.prix?", "+s.prix:"");}).join(" ; ")+".";}
    if(/\b(horaires?|ouvert\w*|ouvre\w*|ouverture|ferme\w*|fermeture|quelle heure)\b/.test(t)&&connus){
      var d=lireJour(t);
      if(d){var i=jourSem(d);fait("Horaires du "+JOURS[i]);
        if(H[i].length)return "Oui, le "+JOURS[i]+", nous sommes ouverts "+dire(H[i])+".";
        for(var k=1;k<8;k++)if(H[(i+k)%7].length)return "Non, nous sommes fermés le "+JOURS[i]+". Nous rouvrons le "+JOURS[(i+k)%7]+", "+dire(H[(i+k)%7])+".";}
      fait("Horaires");
      var g=[];H.forEach(function(p,i){var s=p.length?dire(p):"";var der=g[g.length-1];if(der&&der.s===s)der.b=i;else g.push({a:i,b:i,s:s});});
      return "Nous sommes ouverts "+g.filter(function(x){return x.s;}).map(function(x){return (x.a===x.b?"le "+JOURS[x.a]:"du "+JOURS[x.a]+" au "+JOURS[x.b])+" "+x.s;}).join(", ")+".";
    }
    if(/\b(adresse|parking|garer|stationne\w*|acces|situes?|ou etes vous|ou se trouve|vous trouver|vous etes ou|quelle rue)\b/.test(t)&&(fiche.address||"").trim()){fait("Adresse et accès");return fiche.address.trim().replace(/([^.!?])$/,"$1.");}
    return null;
  }
  function trouver(nom){var w=mots(nom);return reservations.concat(etat.resa?[etat.resa]:[]).filter(function(x){return !x.annulee&&w.length&&commun(mots(x.nom),w);}).pop();}

  function repondre(brut){
    etat.tours++;etat.mots+=brut.split(/\s+/).length;
    var t=n(brut),oui=/^(oui|ouais|ok|d accord|c est (bien )?ca|parfait|exact|volontiers|je veux bien|avec plaisir)\b/.test(t),non=/^(non|pas vraiment|nan)\b/.test(t),x;
    if(/\b(inconscient\w*|ne respire|incendie|au feu|en danger|arret cardiaque)\b/.test(t))return passer("Urgence","Si quelqu'un est en danger, raccrochez et appelez le 112. ");
    if(!/^(nom|nomTransfert|nomMsg|tel)$/.test(attend||"")){
      if(/\b(humain|vraie personne|un responsable|conseiller)\b/.test(t)||(/\b(parler|passer|passez|joindre|avoir)\b/.test(t)&&(/\b(quelqu|responsable|patron\w*|gerant\w*|equipe|personne)\b/.test(t)||commun(mots(hum),mots(t)))))return passer("Demande à parler à quelqu'un","Bien sûr. ");
      x=sujets.filter(function(s){var m=mots(s);return m.length&&commun(m,mots(t))===m.length;})[0];
      if(x&&attend!=="transfert"){return passer(maj(x),"Pour ce sujet, il vous faut "+(hum==="l'équipe"?"quelqu'un de l'équipe":hum)+". ");}
    }
    if(/allerg/.test(t)){
      x=(t.match(/allergi\w* (?:au |aux |a la |a l |a )?([a-z ]+)/)||[])[1];x="allergie signalée"+(x?" : "+x.trim().split(" ").slice(0,3).join(" "):"");
      if(r){r.note=x;var plus=remplir(t);return suite("Je note l'allergie, l'équipe fera le point avec vous. ");}
      if(etat.resa){etat.resa.note=x;return sortie("Je l'ajoute à votre réservation, et l'équipe fera le point avec vous."+AUTRE);}
      if(!/reserv|table/.test(t))return passer("Question sur une allergie","Pour une allergie, je préfère que l'équipe vous réponde. ");
    }
    if(attend==="passe"){attend=null;if(oui)return passer(etat.sujet);if(non)return sortie("D'accord."+AUTRE);}
    if(attend==="nomTransfert"){x=lireNom(brut);if(!x)return sortie("Je n'ai pas bien compris votre nom. Vous pouvez répéter ?");etat.nom=x;return passer(etat.sujet,"Merci, "+x+". ");}
    if(attend==="nomMsg"){x=lireNom(brut);if(!x)return sortie("Je n'ai pas bien compris votre nom. Vous pouvez répéter ?");etat.nom=x;attend="tel";return sortie("Merci, "+x+". À quel numéro peut-on vous rappeler ?");}
    if(attend==="tel"){x=lireTel(brut);if(!x)return sortie("Il me faut un numéro à dix chiffres, s'il vous plaît.");etat.tel=x;etat.message=true;attend=null;return sortie("C'est noté : "+x+". "+maj(hum)+" vous rappelle."+AUTRE);}
    if(attend==="nomResa"||attend==="annule"){
      if(attend==="nomResa"){
        x=trouver(lireNom(brut));
        if(!x){attend=null;etat.nom=lireNom(brut);return passer((r&&r.but)+" un rendez-vous introuvable","Je ne retrouve rien à ce nom. ");}
        etat.nom=x.nom;
        if(r.but==="Décaler"){r={ancienne:x,nb:x.nb,nom:x.nom,note:x.note};return suite("Je l'ai retrouvé : "+recap(x)+". ");}
        r.ancienne=x;attend="annule";return sortie("Je l'ai retrouvé : "+recap(x)+". Je l'annule ?");
      }
      if(oui){r.ancienne.annulee=true;fait("Annulation : "+recap(r.ancienne));r=null;attend=null;return sortie("C'est annulé."+AUTRE);}
      r=null;attend=null;return sortie("D'accord, je n'y touche pas."+AUTRE);
    }
    if(attend==="confirme"){
      if(oui){if(r.ancienne)r.ancienne.annulee=true;etat.resa={jour:cle(r.jour),heure:r.heure,nb:r.nb||0,nom:r.nom,note:r.note||"",deplace:!!r.ancienne};etat.nom=r.nom;
        var d=r.jour;r=null;attend=null;return sortie((etat.resa.deplace?"C'est déplacé":table?"C'est réservé":"Votre rendez-vous est noté")+". À "+JOURS[jourSem(d)]+" !"+AUTRE);}
      if(remplir(t))return suite("C'est corrigé. ");
      if(non){attend="corrige";return sortie("Qu'est-ce que je corrige ?");}
    }
    if(!r&&/\b(au revoir|c est tout|bonne (journee|soiree)|a bientot)\b/.test(t)||(!r&&!attend&&non)){etat.fini=true;return sortie("Merci de votre appel, "+(now.getHours()>=18?"bonne soirée":"bonne journée")+" !",{fin:true});}
    if(r){
      if(attend==="nom"&&!/\?/.test(brut)){x=lireNom(brut);if(x){r.nom=x;return suite();}}
      if(/\b(laisse\w* tomber|j annule|finalement non)\b/.test(t)){r=null;attend=null;return sortie("D'accord, je n'enregistre rien."+AUTRE);}
      if(/\?/.test(brut)||!/^(jour|heure|nombre|corrige|nom)$/.test(attend||"")){x=info(t,brut);if(x)return suite(x+" ");}
      if(remplir(t))return suite();
      x=info(t,brut);if(x)return suite(x+" ");
      if(++rates>1)return passer("Réservation à finaliser","Je ne veux pas vous faire perdre de temps. ");
      return suite("Je n'ai pas bien compris. ");
    }
    x=t.match(/\b(annul|decal|deplac|report|chang)\w*/);
    if(x&&/rendez vous|rdv|reserv|table|heure|jour|annul|decal/.test(t)&&fiche.booking!=="aucun"){r={but:/annul/.test(x[0])?"Annuler":"Décaler"};attend="nomResa";return sortie("Bien sûr. À quel nom est "+(table?"la réservation":"le rendez-vous")+" ?");}
    var veut=/\b(reserv\w*|une table|rendez vous|rdv|creneau|de la place)\b/.test(t);
    if(veut&&!/faut il|obligatoire/.test(t)){
      if(fiche.booking==="aucun")return passer(table?"Demande de réservation":"Demande de rendez-vous","Je ne prends pas les réservations moi-même. ");
      r={};remplir(t);rates=0;return suite("Avec plaisir. ");
    }
    x=info(t,brut);if(x){rates=0;return sortie(x+AUTRE);}
    if(/^(bonjour|bonsoir|allo|salut)( (alma|hugo|madame|monsieur))?$/.test(t))return sortie((now.getHours()>=18?"Bonsoir":"Bonjour")+", je vous écoute.");
    if(/^(merci|super|parfait|genial|d accord|ok|oui)( beaucoup| bien)?$/.test(t))return sortie(oui&&!/merci|parfait|super/.test(t)?"Je vous écoute.":"Avec plaisir."+AUTRE);
    if(etat.inconnues.indexOf(brut.trim())<0)etat.inconnues.push(brut.trim());
    if(++rates>1)return passer(brut.trim(),"Je n'ai pas non plus cette information. ");
    etat.sujet=brut.trim();attend="passe";
    return sortie("Je n'ai pas cette information et je préfère ne rien inventer. Je transmets votre question. Voulez-vous que je vous passe "+(hum==="l'équipe"?"quelqu'un":hum)+" ?");
  }
  var debut=(now.getHours()>=18?"bonsoir":"bonjour");
  return {
    accueil:function(){return sortie((fiche.company||"Votre établissement")+", "+debut+" ! Je suis "+ag+", "+(f?"l'assistante virtuelle":"l'assistant virtuel")+" de l'établissement. "+((fiche.greeting||"").trim()?fiche.greeting.trim().replace(/([^.!?])$/,"$1.")+" ":"")+"Je vous écoute.");},
    repondre:repondre,
    decroche:function(){etat.transfere=true;etat.fini=true;attend=null;return {texte:"Bonjour "+etat.nom+", "+(hum==="l'équipe"?"l'équipe à l'appareil":"c'est "+hum)+". "+ag+" m'a transmis votre demande : "+etat.sujet.charAt(0).toLowerCase()+etat.sujet.slice(1)+".",fin:true};},
    absent:function(){attend="tel";return sortie(maj(hum)+" n'est pas disponible pour le moment. À quel numéro peut-on vous rappeler ?");},
    bilan:function(){
      var res=etat.message?"message":etat.transfere?"transfere":etat.resa?"rdv":"renseigne",l=[];
      if(etat.resa)l.push((etat.resa.deplace?"Déplacé au ":"")+recap(etat.resa));
      if(etat.message)l.push("À rappeler au "+etat.tel+" : "+etat.sujet);
      if(etat.transfere)l.push("Passé à "+hum+" : "+etat.sujet);
      if(r)l.push("A raccroché avant de confirmer la réservation");
      l=l.concat(etat.faits);l=l.map(maj);
      if(etat.inconnues.length)l.push("Sans réponse : "+etat.inconnues.join(" / "));
      return {tours:etat.tours,nom:etat.nom||"Client",result:res,resume:l.join(" · ")||"A raccroché sans demande précise",resa:etat.resa,inconnues:etat.inconnues,
        minutes:Math.max(.2,Math.round((etat.mots/2.6+etat.tours*1.3)/6)/10)};
    }
  };
}
return {appel:appel,plages:plages};
})();
if(typeof module!=="undefined")module.exports=AlmaMoteur;
