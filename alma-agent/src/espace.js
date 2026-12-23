/* Espace client : parler à Alma, tâches, fiche métier, crédit.
   Tout est gardé dans ce navigateur. Alma répond avec les phrases enregistrées r_* de conversations.json. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var siteView=$("siteView"),dashView=$("dashboardView");
var FREE_MINUTES=15,STORE_KEY="alma-accueil-v1";
var PLANS=[
 {key:"starter",price:"299 €",minutes:1000,minutesLabel:"1 000 minutes / mois",label:"Formule 1 000 min / mois",tag:"Pour commencer"},
 {key:"growth",price:"499 €",minutes:2000,minutesLabel:"2 000 minutes / mois",label:"Formule 2 000 min / mois"},
 {key:"scale",price:"899 €",minutes:4000,minutesLabel:"4 000 minutes / mois",label:"Formule 4 000 min / mois"}
];
var ETATS={accord:"À valider",note:"À faire",fait:"Fait"};
var TYPES={rdv:"Appel ou rendez-vous",devis:"Devis ou facture",relance:"Relance",message:"Message",agenda:"Agenda",autre:"Tâche"};
var FILTERS=[{key:"tous",label:"Toutes"},{key:"accord",label:"À valider"},{key:"note",label:"À faire"},{key:"fait",label:"Faites"}];
var MONTHS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
var MONTHS_SHORT=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];

function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/ ([:?!;»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");}
function round2(n){return Math.round(n*100)/100;}
function fmtMin(n){var r=round2(n);return Number.isInteger(r)?r.toLocaleString("fr-FR"):String(r).replace(".",",");}
function todayKey(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function fmtDateShort(key){var p=key.split("-");return Number(p[2])+" "+(MONTHS_SHORT[Number(p[1])-1]||"");}
function fmtTime(t){return t.replace(":"," h ");}

/* État gardé dans ce navigateur (même appareil, même page) */
var storageOk=true;
function freshState(){return {account:null,planLabel:"Démo gratuite",totalMinutes:FREE_MINUTES,calls:[],nextId:1,signedOut:false,profile:{}};}
var state=freshState();
try{
  var raw=window.localStorage.getItem(STORE_KEY);
  if(raw){var parsed=JSON.parse(raw);if(parsed&&Array.isArray(parsed.calls))state=parsed;}
}catch(e){storageOk=false;}
if(!state.profile||typeof state.profile!=="object")state.profile={};
/* données de la version précédente */
state.calls.forEach(function(c){if(!c.etat)c.etat=c.result==="message"?"note":"fait";});
if(Array.isArray(state.profile.hours))state.profile.hours=["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"].map(function(d,i){return state.profile.hours[i]?d+" : "+state.profile.hours[i]:"";}).filter(Boolean).join("\n");
function save(){
  if(!storageOk)return;
  try{window.localStorage.setItem(STORE_KEY,JSON.stringify(state));}
  catch(e){storageOk=false;renderStorageNote();}
}
function usedMinutes(){return round2(state.calls.reduce(function(s,c){return s+c.durationMinutes;},0));}
function remainingMinutes(){return round2(Math.max(0,state.totalMinutes-usedMinutes()));}
function sortedCalls(){return state.calls.slice().sort(function(a,b){
  return (a.callDate+a.callTime).localeCompare(b.callDate+b.callTime)||a.id-b.id;});}

/* Vue mois / année, filtre, saisies */
var now=new Date();
var view="mois",year=now.getFullYear(),month=now.getMonth(),filter="tous";
var confirmDeleteId=null,confirmReset=false,notice="",accountError="";

function periodPrefix(){return view==="mois"?year+"-"+String(month+1).padStart(2,"0"):String(year);}
function periodLabel(){return view==="mois"?MONTHS[month]+" "+year:"année "+year;}
function periodCalls(){var p=periodPrefix();return sortedCalls().filter(function(c){return c.callDate.indexOf(p)===0;});}

/* Fiche métier */
var CHAMPS={company:"dbCompany",activity:"dbActivity",hours:"dbHours",address:"dbAddress",services:"dbServices",habits:"dbHabits",people:"dbPeople",voice:"dbVoice"};
var EXEMPLE={company:"Salon Camille",activity:"Coiffure femme et homme, surtout de la couleur. On est trois.",hours:"Mardi au samedi, 9 h à 19 h. Fermé dimanche et lundi.",address:"12 rue des Halles, Nantes. Parking derrière l'église.",
 services:"Coupe femme : 42 €\nCoupe homme : 26 €\nCouleur : 65 €",habits:"Deux heures pour une couleur, dix minutes entre deux clientes.",people:"Sofia, coiffeuse. Paul, comptable.",voice:"Alma",accord:["message"]};
var offerNotice="",cases=[].slice.call(document.querySelectorAll(".db-accord input:not([disabled])"));
function lireFiche(){var o={};Object.keys(CHAMPS).forEach(function(k){o[k]=$(CHAMPS[k]).value.trim();});o.accord=cases.filter(function(c){return c.checked;}).map(function(c){return c.value;});return o;}
function populateFiche(){
  var f=state.profile;Object.keys(CHAMPS).forEach(function(k){$(CHAMPS[k]).value=f[k]||(k==="voice"?"Alma":"");});
  cases.forEach(function(c){c.checked=(f.accord||[]).indexOf(c.value)>=0;});
}
function etatFiche(f){var c=["company","activity","hours","address","services","habits","people"],n=c.filter(function(k){return f[k];}).length;return {done:n,total:c.length,complete:n===c.length};}
function renderFiche(){
  var c=etatFiche(state.profile),pct=Math.round(c.done/c.total*100);
  $("dbOfferProgressText").innerHTML=c.complete?"<strong>Fiche complète.</strong>":"<strong>"+c.done+" sur "+c.total+"</strong> informations remplies.";
  $("dbOfferBar").setAttribute("aria-valuenow",String(pct));$("dbOfferBarFill").style.width=pct+"%";
  $("dbExample").hidden=c.done>0;
  var on=$("dbOfferNotice");on.hidden=!offerNotice;on.textContent=offerNotice;
}

/* Parler à Alma */
var Reco=window.SpeechRecognition||window.webkitSpeechRecognition,microOk=!!Reco,micro=null,attend=null,epuise=false;
var gonfler=AlmaSphere($("dbSphereCanvas"),ALMA_BLEUS),rep=$("dbReplique");
var EXEMPLES=["Prends-moi un rendez-vous chez le comptable","Prépare le devis de madame Petit","Relance la facture de monsieur Roux","Préviens Sofia que j'ai du retard","Bloque mon vendredi après-midi"];
function agent(){return state.profile.voice==="Hugo"?"Hugo":"Alma";}
function comprendre(t){
  t=" "+t.toLowerCase().replace(/’/g,"'")+" ";
  if(/relanc|impay|pas (encore |toujours )?(payé|répondu|réglé)/.test(t))return "relance";
  if(/devis|factur/.test(t))return "devis";
  if(/rappelle[- ]moi|bloque|agenda|note[- ]|décale|déplace|annule/.test(t))return "agenda";
  if(/prévien|message|sms|mail|\bdis[- ](à|a|lui|leur)|envoie/.test(t))return "message";
  if(/rendez|rdv|appel|téléphon|réserv|créneau|contacte/.test(t))return "rdv";
  return "autre";
}
function dire(cle,apres){
  AlmaVoix.jouer(cle+"_"+agent().toLowerCase(),{etat:function(p){$("dbSphere").classList.toggle("parle",p);},ligne:function(l){if(l)rep.innerHTML=AlmaVoix.phrase(l);},mot:function(n){AlmaVoix.allumer(rep,n);},niveau:gonfler,
    fin:function(coupe){$("dbSphere").classList.remove("parle");if(!coupe&&apres)apres();}});
}
function demander(texte){
  texte=texte.trim();if(!texte||epuise)return;couperMicro();
  $("dbDit").textContent="« "+texte+" »".replace(" »","\u00a0»");$("dbDit").textContent=$("dbDit").textContent.replace("« ","«\u00a0");
  var d=new Date(),cle,mots=texte.split(/\s+/).length;
  if(attend){   /* elle avait demandé pour quand */
    var c=state.calls.filter(function(x){return x.id===attend;})[0];attend=null;cle="r_agenda";
    if(c){c.summary+=" · "+texte;c.durationMinutes=round2(c.durationMinutes+Math.min(remainingMinutes(),duree(cle,mots)));}
  }else{
    var ty=comprendre(texte),ac=ty==="devis"||(state.profile.accord||[]).indexOf(ty)>=0;cle=ty==="devis"?"r_devis":ac?"r_accord":"r_"+ty;
    var t={id:state.nextId++,name:TYPES[ty],callDate:todayKey(),callTime:String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"),durationMinutes:Math.min(remainingMinutes(),duree(cle,mots)),result:ty,etat:ac?"accord":"note",summary:texte};
    state.calls.push(t);if(ty==="autre")attend=t.id;
  }
  year=d.getFullYear();month=d.getMonth();save();render();dire(cle,cle==="r_autre"?ecouter:null);
}
function duree(cle,mots){return round2(Math.max(.1,(AlmaVoix.V[cle+"_alma"].duration+mots/2.6)/60));}
function couperMicro(){if(micro){var m=micro;micro=null;m.onend=m.onresult=m.onerror=null;try{m.abort();}catch(e){}}$("dbSphere").classList.remove("ecoute");}
function sansMicro(){microOk=false;couperMicro();rep.innerHTML='<span class="invite">Le micro n\'est pas disponible ici. Touchez une demande ou écrivez-la.</span>';sousTitre();}
function ecouter(){
  if(!microOk||epuise){if(!attend&&!epuise)rep.innerHTML='<span class="invite">Touchez une demande ou écrivez-la.</span>';return;}
  micro=new Reco();micro.lang="fr-FR";micro.interimResults=true;var dernier="";
  micro.onresult=function(e){dernier=[].map.call(e.results,function(r){return r[0].transcript;}).join(" ");$("dbDit").textContent=dernier;if(e.results[e.results.length-1].isFinal)demander(dernier);};
  micro.onerror=function(e){if(e.error==="no-speech"||e.error==="aborted"){couperMicro();rep.innerHTML='<span class="invite">Je n\'ai rien entendu. Touchez la sphère pour recommencer.</span>';}else sansMicro();};
  micro.onend=function(){couperMicro();if(dernier)demander(dernier);};
  try{micro.start();$("dbSphere").classList.add("ecoute");}catch(e){sansMicro();}
}
function sousTitre(){$("dbTrySub").textContent=epuise?"Votre crédit est épuisé.":microOk?"Touchez la sphère, puis parlez.":"Touchez une demande : elle vous répond à voix haute.";}
function renderEssai(exhausted){
  epuise=exhausted;$("dbTryTitle").textContent="Parlez à "+agent();$("dbSphere").setAttribute("aria-label","Parler à "+agent());sousTitre();
  $("dbSphere").disabled=exhausted;$("dbChatInput").disabled=exhausted;
  $("dbQuick").innerHTML=exhausted?"":(attend?["Pour demain","Pour vendredi","La semaine prochaine"]:EXEMPLES).map(function(x){return '<button type="button">'+esc(x)+"</button>";}).join("");
}
$("dbQuick").addEventListener("click",function(e){var b=e.target.closest("button");if(b)demander(b.textContent);});
$("dbSphere").addEventListener("click",function(){
  if(micro){couperMicro();rep.innerHTML="";return;}
  if($("dbSphere").classList.contains("parle")){AlmaVoix.arreter();return;}
  $("dbDit").textContent="";dire("r_ecoute",ecouter);
});
function renderStorageNote(){
  if(!storageOk)$("dbStorageNote").textContent="Attention : ce navigateur n'autorise pas le stockage local, vos données ne resteront que pendant cette visite. La connexion Google, le téléphone, les SMS, l'agenda et le paiement Stripe ne sont pas encore branchés.";
}

function render(){
  var hasAccount=!!(state.account&&state.account.name&&state.account.email);
  var showEntry=!hasAccount||state.signedOut;
  var remaining=remainingMinutes(),used=usedMinutes(),total=state.totalMinutes;
  var exhausted=remaining<=0,low=remaining>0&&remaining<=3;
  var rappeler=state.calls.filter(function(c){return c.etat==="accord";}).length;

  /* Bandeau : crédit toujours visible une fois connecté */
  var pill=$("dbCreditPill");
  pill.hidden=showEntry;
  pill.classList.toggle("exhausted",exhausted);
  pill.setAttribute("aria-label","Crédit restant : "+fmtMin(remaining)+" minutes");
  $("dbCreditPillText").innerHTML=fmtMin(remaining)+' min <span class="rest">restantes</span>';

  /* Entrée */
  $("dbEntry").hidden=!showEntry;
  $("dbMain").hidden=showEntry;
  if(showEntry){
    var returning=state.signedOut&&hasAccount;
    $("dbEntryTitle").textContent=returning?"Retrouver mon compte":"Créer mon compte";
    $("dbEntrySub").textContent=returning
      ?"Reconnectez-vous avec le même e-mail pour retrouver vos données et votre crédit restant."
      :"Créez votre compte et recevez vos 15 minutes offertes. Votre métier, vos tâches et votre crédit restent enregistrés sur cet appareil.";
    var en=$("dbEntryNotice");en.hidden=!notice;en.textContent=notice;
    var ae=$("dbAccountError");ae.hidden=!accountError;ae.textContent=accountError;
    return;
  }

  /* Compte et crédit en très grand */
  $("dbAvatar").textContent=(state.account.name||"A").charAt(0).toUpperCase();
  $("dbAccountTitle").textContent="Compte de "+state.account.name;
  $("dbAccountMail").textContent=state.account.email+(state.account.provider==="google"?" · Google":"");
  $("dbPlanTag").textContent=state.planLabel+(state.planLabel==="Démo gratuite"?" · 15 minutes offertes":"");
  $("dbRemaining").textContent=fmtMin(remaining);
  var bar=$("dbBar");bar.setAttribute("aria-valuemax",String(total));bar.setAttribute("aria-valuenow",String(used));
  $("dbBarFill").style.width=(total>0?Math.min(100,used/total*100):0)+"%";
  $("dbCreditNote").innerHTML="<strong>"+fmtMin(used)+" min</strong> utilisées sur <strong>"+fmtMin(total)+" min</strong>.";
  var pend=$("dbPending");pend.hidden=rappeler===0;
  pend.textContent=rappeler+" tâche"+(rappeler>1?"s attendent":" attend")+" votre accord.";
  $("dbExhausted").hidden=!exhausted;
  var lowEl=$("dbLow");lowEl.hidden=!low;
  lowEl.textContent="Plus que "+fmtMin(remaining)+" min gratuites. Choisissez une formule pour continuer.";

  /* Compteurs de la période */
  var pc=periodCalls();
  var compte=function(r){return String(pc.filter(function(c){return c.etat===r;}).length);};
  var counters=[{label:"Demandes",value:String(pc.length)},{label:"À valider",value:compte("accord")},{label:"Faites",value:compte("fait")}];
  $("dbCounters").innerHTML=counters.map(function(s){
    return '<div class="db-counter"><b>'+esc(s.value)+'</b><span>'+esc(s.label)+"</span></div>";}).join("");
  $("dbCountersLabel").textContent="Compteurs : "+periodLabel();

  var nt=$("dbNotice");nt.hidden=!notice;nt.innerHTML=esc(notice);

  renderFiche();

  renderEssai(exhausted);

  /* Outils du tableau */
  $("dbViewMois").classList.toggle("on",view==="mois");
  $("dbViewMois").setAttribute("aria-pressed",view==="mois"?"true":"false");
  $("dbViewAnnee").classList.toggle("on",view==="annee");
  $("dbViewAnnee").setAttribute("aria-pressed",view==="annee"?"true":"false");
  $("dbPeriodLabel").textContent=periodLabel();
  $("dbPeriodPrev").setAttribute("aria-label",view==="mois"?"Mois précédent":"Année précédente");
  $("dbPeriodNext").setAttribute("aria-label",view==="mois"?"Mois suivant":"Année suivante");

  var yearCard=$("dbYearCard");
  if(view==="annee"){
    var months=MONTHS.map(function(label,m){
      var prefix=year+"-"+String(m+1).padStart(2,"0");
      var inMonth=state.calls.filter(function(c){return c.callDate.indexOf(prefix)===0;});
      return {label:label,short:MONTHS_SHORT[m],
        appels:inMonth.length,
        rdv:inMonth.filter(function(c){return c.etat==="fait";}).length,
        minutes:round2(inMonth.reduce(function(s,c){return s+c.durationMinutes;},0))};
    });
    var maxMin=Math.max.apply(null,[1].concat(months.map(function(m){return m.minutes;})));
    yearCard.hidden=false;
    yearCard.innerHTML="<p>Minutes utilisées par mois en "+year+"</p>"+
      '<div class="db-months">'+months.map(function(m,idx){
        return '<button type="button" class="db-month" data-month="'+idx+'" aria-label="Voir '+esc(m.label)+" "+year+" : "+m.appels+" demandes, "+m.rdv+" faites, "+fmtMin(m.minutes)+' minutes">'+
          '<span class="m-name">'+esc(m.short)+'</span><span class="m-min">'+fmtMin(m.minutes)+' min</span>'+
          '<span class="m-bar"><i style="width:'+(m.minutes/maxMin*100)+'%"></i></span>'+
          '<span class="m-sub">'+m.appels+" demande"+(m.appels>1?"s":"")+" · "+m.rdv+" faite"+(m.rdv>1?"s":"")+"</span></button>";
      }).join("")+"</div>";
    yearCard.querySelectorAll("[data-month]").forEach(function(b){
      b.addEventListener("click",function(){month=Number(b.dataset.month);view="mois";render();});
    });
  }else yearCard.hidden=true;

  $("dbFilters").innerHTML=FILTERS.map(function(f){
    return '<button type="button" data-filter="'+f.key+'" aria-pressed="'+(filter===f.key)+'"'+
      (filter===f.key?' class="on"':"")+">"+esc(f.label)+"</button>";
  }).join("");
  $("dbFilters").querySelectorAll("[data-filter]").forEach(function(b){
    b.addEventListener("click",function(){filter=b.dataset.filter;render();});
  });

  renderTable(pc);
  renderPlans(exhausted);
  renderReset();
  renderStorageNote();
}

function renderTable(pc){
  var visible=(filter==="tous"?pc:pc.filter(function(c){return c.etat===filter;})).slice().reverse();
  var html='<div class="db-thead"><span>Jour · heure</span><span>Demande</span><span class="r">Durée · état</span></div>';
  if(!visible.length)html+='<p class="db-empty">'+(state.calls.length===0?"Rien pour le moment. Demandez quelque chose à Alma, la tâche s'ajoutera ici.":filter!=="tous"?"Aucune tâche « "+ETATS[filter]+" » en "+periodLabel()+".":"Aucune demande en "+periodLabel()+".")+"</p>";
  else html+=visible.map(function(c){
    var row='<div class="db-row"><div class="db-row-main"><span class="db-when">'+esc(fmtDateShort(c.callDate))+"<b>"+esc(fmtTime(c.callTime))+"</b></span>"+
      '<span class="db-prospect"><span class="name">'+esc(c.name)+'</span><span class="summary">'+esc(c.summary)+"</span>"+
      '</span><span class="db-right"><span class="db-dur">'+fmtMin(c.durationMinutes)+' min</span><span class="db-chip '+c.etat+'">'+ETATS[c.etat]+'</span></span></div><div class="db-row-actions">';
    row+=confirmDeleteId===c.id?'<span class="confirm-text">Supprimer cette tâche et rendre '+fmtMin(c.durationMinutes)+' min ?</span><button type="button" class="confirm-yes" data-delete-confirm="'+c.id+'">Oui, supprimer</button><button type="button" data-delete-cancel>Non</button>'
      :(c.etat!=="fait"?'<button type="button" class="done" data-done="'+c.id+'">'+(c.etat==="accord"?"Donner mon accord":"Marquer comme fait")+"</button>":"")+'<button type="button" data-delete="'+c.id+'" aria-label="Supprimer : '+esc(c.name)+'">Supprimer</button>';
    return row+"</div></div>";
  }).join("");
  var table=$("dbTable");table.innerHTML=html;
  table.querySelectorAll("[data-done]").forEach(function(b){b.addEventListener("click",function(){
    var c=state.calls.filter(function(x){return x.id===Number(b.dataset.done);})[0];c.etat=c.etat==="accord"?"note":"fait";save();render();});});
  table.querySelectorAll("[data-delete]").forEach(function(b){b.addEventListener("click",function(){confirmDeleteId=Number(b.dataset.delete);render();});});
  table.querySelectorAll("[data-delete-cancel]").forEach(function(b){b.addEventListener("click",function(){confirmDeleteId=null;render();});});
  table.querySelectorAll("[data-delete-confirm]").forEach(function(b){b.addEventListener("click",function(){
    var id=Number(b.dataset.deleteConfirm);state.calls=state.calls.filter(function(c){return c.id!==id;});confirmDeleteId=null;save();render();});});
}
function renderPlans(exhausted){
  $("dbPlansTitle").textContent=exhausted?"Crédit épuisé : choisissez une formule":"Passer à une formule mensuelle";
  $("dbPlans").innerHTML=PLANS.map(function(plan){
    return '<div class="db-card db-plan'+(plan.tag?" pop":"")+'"><div>'+
      (plan.tag?'<span class="tag">'+esc(plan.tag)+"</span>":"")+
      '<p class="price"><b>'+esc(plan.price)+'</b><span>HT / mois</span></p>'+
      '<p class="mins">'+esc(plan.minutesLabel)+"</p></div>"+
      '<button type="button" class="choose" data-plan="'+plan.key+'" aria-label="Choisir la formule '+esc(plan.price)+" HT par mois, "+esc(plan.minutesLabel)+'">Choisir</button></div>';
  }).join("");
  $("dbPlans").querySelectorAll("[data-plan]").forEach(function(b){
    b.addEventListener("click",function(){
      var plan=PLANS.filter(function(p){return p.key===b.dataset.plan;})[0];
      state.planLabel=plan.label;
      state.totalMinutes=round2(state.totalMinutes+plan.minutes);
      notice=plan.label+" activée (test local, paiement Stripe pas encore branché) : +"+fmtMin(plan.minutes)+" minutes ajoutées à votre crédit.";
      save();render();
      $("dbNotice").scrollIntoView({behavior:"smooth",block:"center"});
    });
  });
}

function renderReset(){
  var el=$("dbReset");
  if(confirmReset){
    el.innerHTML='<span class="confirm-text">Tout effacer, compte compris, et repartir de la création de compte avec 15 minutes gratuites ?</span>'+
      '<button type="button" class="yes" id="dbResetYes">Oui, réinitialiser</button>'+
      '<button type="button" id="dbResetNo">Non</button>';
    $("dbResetYes").addEventListener("click",function(){
      state=freshState();confirmDeleteId=null;confirmReset=false;attend=null;AlmaVoix.arreter();$("dbDit").textContent="";rep.innerHTML="";
      notice="Espace réinitialisé : créez votre compte pour recevoir vos 15 minutes gratuites.";
      accountError="";offerNotice="";
      populateFiche();save();render();window.scrollTo(0,0);
    });
    $("dbResetNo").addEventListener("click",function(){confirmReset=false;render();});
  }else{
    el.innerHTML='<button type="button" id="dbResetBtn">Réinitialiser la démo</button>';
    $("dbResetBtn").addEventListener("click",function(){confirmReset=true;render();});
  }
}

/* Actions */
function createAccount(name,email,provider){
  name=name.trim();email=email.trim().toLowerCase();
  if(!name){accountError="Indiquez votre nom pour créer le compte.";render();return;}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){accountError="Indiquez une adresse e-mail valide.";render();return;}
  var returning=!!(state.account&&state.account.email&&state.account.email.toLowerCase()===email);
  state.account={name:name,email:email,provider:provider};
  state.totalMinutes=Math.max(state.totalMinutes,FREE_MINUTES);
  state.signedOut=false;accountError="";
  notice=returning
    ?"Bon retour, "+name+"\u00a0: vos données et votre crédit de "+fmtMin(remainingMinutes())+" min sont retrouvés."
    :"Compte créé, "+name+" : vos 15 minutes gratuites sont créditées. Il vous reste "+fmtMin(remainingMinutes())+" min.";
  save();render();window.scrollTo(0,0);
}
/* Saisies et boutons fixes */
$("dbGoogleBtn").addEventListener("click",function(){
  var form=$("dbGoogleForm"),open=form.hidden;
  form.hidden=!open;
  this.setAttribute("aria-expanded",open?"true":"false");
  if(open)$("dbGoogleName").focus();
});
$("dbGoogleForm").addEventListener("submit",function(e){
  e.preventDefault();notice="";
  createAccount($("dbGoogleName").value,$("dbGoogleEmail").value,"google");
});
$("dbEmailForm").addEventListener("submit",function(e){
  e.preventDefault();notice="";
  createAccount($("dbAccountName").value,$("dbAccountEmail").value,"email");
});
$("dbSignOutBtn").addEventListener("click",function(){
  state.signedOut=true;notice="";save();render();window.scrollTo(0,0);
});
$("dbOfferForm").addEventListener("submit",function(e){
  e.preventDefault();state.profile=lireFiche();var c=etatFiche(state.profile);
  offerNotice=c.complete?"C'est enregistré, votre fiche est complète.":"C'est enregistré ("+c.done+" sur "+c.total+").";save();render();
});
$("dbExample").addEventListener("click",function(){state.profile=JSON.parse(JSON.stringify(EXEMPLE));populateFiche();offerNotice="Exemple rempli. Remplacez-le par votre métier.";save();render();});
$("dbChatForm").addEventListener("submit",function(e){e.preventDefault();var v=$("dbChatInput").value;$("dbChatInput").value="";demander(v);});
$("dbViewMois").addEventListener("click",function(){view="mois";render();});
$("dbViewAnnee").addEventListener("click",function(){view="annee";render();});
function shiftPeriod(delta){
  if(view==="annee"){year+=delta;}
  else{var d=new Date(year,month+delta,1);year=d.getFullYear();month=d.getMonth();}
  render();
}
$("dbPeriodPrev").addEventListener("click",function(){shiftPeriod(-1);});
$("dbPeriodNext").addEventListener("click",function(){shiftPeriod(1);});

/* Bascule site / dashboard dans la même page */
var dashOpen=false,siteScrollY=0;
function openDashboard(){
  if(dashOpen)return;
  dashOpen=true;siteScrollY=window.scrollY;
  AlmaVoix.arreter();
  siteView.hidden=true;dashView.hidden=false;
  document.body.style.background="#07070d";
  render();window.scrollTo(0,0);
}
function closeDashboard(){
  if(!dashOpen)return;
  dashOpen=false;couperMicro();AlmaVoix.arreter();
  dashView.hidden=true;siteView.hidden=false;
  document.body.style.background="";
  window.scrollTo(0,siteScrollY);
}
document.querySelectorAll("[data-open-dashboard]").forEach(function(a){
  a.addEventListener("click",function(e){
    e.preventDefault();
    try{history.pushState(null,"","#espace-client-app");}catch(err){}
    openDashboard();
  });
});
$("dbBackBtn").addEventListener("click",function(){
  try{history.pushState(null,"","#top");}catch(err){}
  closeDashboard();
});
window.addEventListener("hashchange",function(){
  if(location.hash==="#espace-client-app")openDashboard();
  else if(dashOpen)closeDashboard();
});
window.addEventListener("popstate",function(){
  if(location.hash==="#espace-client-app")openDashboard();
  else if(dashOpen)closeDashboard();
});

populateFiche();
render();
if(location.hash==="#espace-client-app")openDashboard();
})();
