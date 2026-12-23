/* Espace client : fiche de l'établissement, essai écrit d'Alma, journal des appels.
   Tout est gardé dans ce navigateur. L'essai remplace la téléphonie tant qu'elle n'est pas branchée. */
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
var RESULT_META={
 rdv:{label:"Réservé"},transfere:{label:"Transféré"},message:{label:"À rappeler"},renseigne:{label:"Renseigné"}
};
var FILTERS=[{key:"tous",label:"Tous"},{key:"rdv",label:"Réservés"},{key:"message",label:"À rappeler"},{key:"transfere",label:"Transférés"},{key:"renseigne",label:"Renseignés"}];
var MONTHS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
var MONTHS_SHORT=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];

function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/ ([:?!;»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");}
function round2(n){return Math.round(n*100)/100;}
function fmtMin(n){var r=round2(n);return Number.isInteger(r)?r.toLocaleString("fr-FR"):String(r).replace(".",",");}
function todayKey(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function fmtDateShort(key){var p=key.split("-");return Number(p[2])+" "+(MONTHS_SHORT[Number(p[1])-1]||"");}
function fmtTime(t){return t.replace(":","h");}

/* État gardé dans ce navigateur (même appareil, même page) */
var storageOk=true;
function freshState(){return {account:null,planLabel:"Démo gratuite",totalMinutes:FREE_MINUTES,calls:[],nextId:1,signedOut:false,profile:{},learnedAnswers:[],pending:[],nextAnswerId:1};}
var state=freshState();
try{
  var raw=window.localStorage.getItem(STORE_KEY);
  if(raw){var parsed=JSON.parse(raw);if(parsed&&Array.isArray(parsed.calls))state=parsed;}
}catch(e){storageOk=false;}
if(!state.profile||typeof state.profile!=="object")state.profile={};
if(!Array.isArray(state.pending))state.pending=[];
if(!Array.isArray(state.learnedAnswers))state.learnedAnswers=[];
if(!state.nextAnswerId)state.nextAnswerId=state.learnedAnswers.length+1;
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

/* Fiche de l'établissement */
var CHAMPS={company:"dbCompany",address:"dbAddress",services:"dbServices",booking:"dbBooking",max:"dbMax",subjects:"dbSubjects",humanName:"dbHumanName",humanPhone:"dbHumanPhone",voice:"dbVoice",greeting:"dbGreeting"};
var EXEMPLE={company:"Chez Marcel",hours:["","12h-14h, 19h-22h","12h-14h, 19h-22h","12h-14h, 19h-22h","12h-14h, 19h-23h","19h-23h","12h-15h"],
 address:"12 rue des Halles, à Nantes. Le parking derrière l'église est gratuit.",services:"Menu du midi : 19 €\nMenu dégustation : 48 €\nPlat du jour : 14 €\nMenu enfant : 11 €",
 booking:"table",max:"8",subjects:"privatisation, réclamation, facture",humanName:"Marcel",humanPhone:"06 12 34 56 78",voice:"Alma",greeting:""};
var offerNotice="",learnedError="";
function lireFiche(){
  var o={hours:[0,1,2,3,4,5,6].map(function(i){return $("dbH"+i).value.trim();})};
  Object.keys(CHAMPS).forEach(function(k){o[k]=$(CHAMPS[k]).value.trim();});return o;
}
function populateFiche(){
  var f=state.profile;
  Object.keys(CHAMPS).forEach(function(k){$(CHAMPS[k]).value=f[k]||(k==="booking"?"table":k==="voice"?"Alma":"");});
  for(var i=0;i<7;i++)$("dbH"+i).value=(f.hours||[])[i]||"";
  apercuAccueil();
}
function apercuAccueil(){
  $("dbMaxField").hidden=$("dbBooking").value!=="table";
  $("dbGreetingPreview").textContent=AlmaMoteur.appel(lireFiche(),[],[],new Date()).accueil().texte;
}
function etatFiche(f){
  var c=[!!f.company,(f.hours||[]).some(function(h){return AlmaMoteur.plages(h).length;}),!!f.address,!!f.services,!!f.subjects,!!f.humanName,!!f.humanPhone];
  var fait=c.filter(Boolean).length;return {done:fait,total:c.length,complete:fait===c.length};
}
function renderFiche(){
  var c=etatFiche(state.profile),pct=Math.round(c.done/c.total*100);
  $("dbOfferProgressText").innerHTML=c.complete?"<strong>Fiche complète.</strong> Alma peut répondre.":"<strong>"+c.done+" sur "+c.total+"</strong> informations essentielles remplies.";
  $("dbOfferBar").setAttribute("aria-valuenow",String(pct));$("dbOfferBarFill").style.width=pct+"%";
  $("dbExample").hidden=!!state.profile.company;
  var on=$("dbOfferNotice");on.hidden=!offerNotice;on.textContent=offerNotice;
  var le=$("dbLearnedError");le.hidden=!learnedError;le.textContent=learnedError;
  var pl=$("dbPendingList");
  pl.innerHTML=state.pending.map(function(q,i){
    return '<form class="db-learned-item wait" data-pending="'+i+'"><b>'+esc(q)+'</b><textarea class="db-input" aria-label="Réponse à : '+esc(q)+'" placeholder="Votre réponse"></textarea>'+
      '<span class="db-item-actions"><button type="submit">Enregistrer la réponse</button><button type="button" data-ignore="'+i+'">Ignorer</button></span></form>';}).join("");
  pl.querySelectorAll("[data-pending]").forEach(function(f){f.addEventListener("submit",function(e){
    e.preventDefault();var i=Number(f.dataset.pending),v=f.querySelector("textarea").value.trim();if(!v){f.querySelector("textarea").focus();return;}
    state.learnedAnswers.push({id:state.nextAnswerId++,question:state.pending[i],answer:v});state.pending.splice(i,1);save();render();});});
  pl.querySelectorAll("[data-ignore]").forEach(function(b){b.addEventListener("click",function(){state.pending.splice(Number(b.dataset.ignore),1);save();render();});});
  var list=$("dbLearnedList");
  list.innerHTML=state.learnedAnswers.length?state.learnedAnswers.map(function(a){
      return '<div class="db-learned-item"><b>'+esc(a.question)+"</b><p>"+esc(a.answer)+"</p>"+
        '<button type="button" data-learned-delete="'+a.id+'" aria-label="Retirer : '+esc(a.question)+'">Retirer</button></div>';}).join("")
    :state.pending.length?"":'<p class="db-learned-empty">Aucune pour le moment. Posez à Alma une question inattendue, elle apparaîtra ici.</p>';
  list.querySelectorAll("[data-learned-delete]").forEach(function(b){b.addEventListener("click",function(){
    var id=Number(b.dataset.learnedDelete);state.learnedAnswers=state.learnedAnswers.filter(function(a){return a.id!==id;});save();render();});});
}

/* Essai écrit */
var essai=null,fil=[];
function reservations(){return state.calls.filter(function(c){return c.resa;}).map(function(c){return c.resa;});}
function bulle(qui,texte,cls){fil.push({qui:qui,texte:texte,cls:cls||""});}
function renderEssai(exhausted){
  var f=state.profile,ag=f.voice||"Alma",on=!!essai,pret=!!f.company;
  $("dbTryAvatar").textContent=ag.charAt(0);
  $("dbTryTitle").textContent=f.company||"Votre établissement";
  $("dbTryStatus").textContent=on?(essai.attente?"Transfert vers "+(f.humanName||"l'équipe"):ag+" est en ligne"):fil.length?"Appel terminé":ag+" est prête à répondre".replace("prête",ag==="Hugo"?"prêt":"prête");
  $("dbHang").hidden=!on;$("dbChatForm").hidden=!on||essai.attente;
  var cb=$("dbCallBtn");cb.hidden=on;cb.disabled=exhausted||!pret;cb.textContent=fil.length?"Rappeler":"Appeler";
  $("dbChat").innerHTML=fil.length?fil.map(function(b){return '<p class="'+b.qui+(b.cls?" "+b.cls:"")+'">'+esc(b.texte)+"</p>";}).join("")
    :'<p class="vide">'+(exhausted?"Crédit épuisé : choisissez une formule ci-dessous.":pret?"Appuyez sur « Appeler », puis parlez comme un client.":"Remplissez d'abord votre fiche, ou l'exemple de restaurant.")+"</p>";
  $("dbChat").scrollTop=1e6;
  var q=[];
  if(on&&essai.attente)q=[(f.humanName||"L'équipe")+" décroche","Personne ne décroche"];
  else if(on&&essai.oui)q=["Oui","Non"];
  else if(on&&fil.length<2)q=["Vous êtes ouverts dimanche ?",f.booking==="rdv"?"Je voudrais un rendez-vous":"Je voudrais réserver une table","Vous êtes où exactement ?","Quels sont vos tarifs ?","Je veux parler à quelqu'un"];
  $("dbQuick").innerHTML=q.map(function(x){return '<button type="button">'+esc(x)+"</button>";}).join("");
  Array.prototype.forEach.call($("dbQuick").children,function(b,i){b.addEventListener("click",function(){
    if(essai.attente){essai.attente=false;if(i===0){var h=essai.m.decroche();bulle("humain",h.texte);raccrocher();}else{suivre(essai.m.absent());}}
    else parler(q[i]);});});
}
function suivre(rep){bulle("alma",rep.texte);essai.oui=!!rep.oui;essai.attente=!!rep.transfert;if(rep.fin)raccrocher();else renderEssai(false);}
function parler(texte){if(!essai||!texte.trim())return;bulle("client",texte.trim());suivre(essai.m.repondre(texte.trim()));if(essai&&!essai.attente&&window.matchMedia("(hover:hover)").matches)$("dbChatInput").focus({preventScroll:true});}
function raccrocher(){
  var b=essai.m.bilan();essai=null;
  if(b.tours){
    var d=new Date(),min=Math.min(b.minutes,remainingMinutes());
    state.calls.push({id:state.nextId++,name:b.nom,callDate:todayKey(),callTime:String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"),
      durationMinutes:min,result:b.result,summary:b.resume,resa:b.resa});
    b.inconnues.forEach(function(q){if(state.pending.indexOf(q)<0)state.pending.push(q);});
    bulle("bilan",RESULT_META[b.result].label+" · "+b.resume+" · "+fmtMin(min)+" min");
    year=d.getFullYear();month=d.getMonth();save();
  }
  render();
}
function renderStorageNote(){
  if(!storageOk)$("dbStorageNote").textContent="Attention : ce navigateur n'autorise pas le stockage local, vos données ne resteront que pendant cette visite. La connexion Google, le téléphone, les SMS, l'agenda et le paiement Stripe ne sont pas encore branchés.";
}

function render(){
  var hasAccount=!!(state.account&&state.account.name&&state.account.email);
  var showEntry=!hasAccount||state.signedOut;
  var remaining=remainingMinutes(),used=usedMinutes(),total=state.totalMinutes;
  var exhausted=remaining<=0,low=remaining>0&&remaining<=3;
  var rappeler=state.calls.filter(function(c){return c.result==="message";}).length;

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
      :"Créez votre compte et recevez immédiatement vos 15 minutes gratuites. Votre fiche, vos essais et votre crédit restent enregistrés sur cet appareil.";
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
  pend.textContent=rappeler+" client"+(rappeler>1?"s":"")+" à rappeler.";
  $("dbExhausted").hidden=!exhausted;
  var lowEl=$("dbLow");lowEl.hidden=!low;
  lowEl.textContent="Plus que "+fmtMin(remaining)+" min gratuites. Choisissez une formule pour qu'Alma continue de répondre.";

  /* Compteurs de la période */
  var pc=periodCalls();
  var compte=function(r){return String(pc.filter(function(c){return c.result===r;}).length);};
  var counters=[{label:"Appels pris",value:String(pc.length)},{label:"Réservations et rendez-vous",value:compte("rdv")},{label:"Passés à l'équipe",value:compte("transfere")}];
  $("dbCounters").innerHTML=counters.map(function(s){
    return '<div class="db-counter"><b>'+esc(s.value)+'</b><span>'+esc(s.label)+"</span></div>";}).join("");
  $("dbCountersLabel").textContent="Compteurs : "+periodLabel();

  var nt=$("dbNotice");nt.hidden=!notice;nt.textContent=notice;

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
        rdv:inMonth.filter(function(c){return c.result==="rdv";}).length,
        minutes:round2(inMonth.reduce(function(s,c){return s+c.durationMinutes;},0))};
    });
    var maxMin=Math.max.apply(null,[1].concat(months.map(function(m){return m.minutes;})));
    yearCard.hidden=false;
    yearCard.innerHTML="<p>Minutes d'appel par mois en "+year+"</p>"+
      '<div class="db-months">'+months.map(function(m,idx){
        return '<button type="button" class="db-month" data-month="'+idx+'" aria-label="Voir '+esc(m.label)+" "+year+" : "+m.appels+" appels, "+m.rdv+" réservations, "+fmtMin(m.minutes)+' minutes">'+
          '<span class="m-name">'+esc(m.short)+'</span><span class="m-min">'+fmtMin(m.minutes)+' min</span>'+
          '<span class="m-bar"><i style="width:'+(m.minutes/maxMin*100)+'%"></i></span>'+
          '<span class="m-sub">'+m.appels+" appel"+(m.appels>1?"s":"")+" · "+m.rdv+" réservé"+(m.rdv>1?"s":"")+"</span></button>";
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
  var visible=(filter==="tous"?pc:pc.filter(function(c){return c.result===filter;})).slice().reverse();
  var html='<div class="db-thead"><span>Jour · heure</span><span>Client</span><span class="r">Durée · résultat</span></div>';
  if(!visible.length)html+='<p class="db-empty">'+(state.calls.length===0?"Aucun appel pour le moment. Appelez Alma ci-dessus : l'échange s'ajoutera ici.":filter!=="tous"?"Aucun appel « "+RESULT_META[filter].label+" » en "+periodLabel()+".":"Aucun appel en "+periodLabel()+".")+"</p>";
  else html+=visible.map(function(c){
    var row='<div class="db-row"><div class="db-row-main"><span class="db-when">'+esc(fmtDateShort(c.callDate))+"<b>"+esc(fmtTime(c.callTime))+"</b></span>"+
      '<span class="db-prospect"><span class="name">'+esc(c.name)+'</span><span class="summary">'+esc(c.summary)+"</span>"+
      (c.resa&&c.resa.annulee?'<span class="contact">Réservation annulée ou déplacée depuis</span>':"")+
      '</span><span class="db-right"><span class="db-dur">'+fmtMin(c.durationMinutes)+' min</span><span class="db-chip '+c.result+'">'+RESULT_META[c.result].label+'</span></span></div><div class="db-row-actions">';
    row+=confirmDeleteId===c.id?'<span class="confirm-text">Supprimer cet essai et rendre '+fmtMin(c.durationMinutes)+' min ?</span><button type="button" class="confirm-yes" data-delete-confirm="'+c.id+'">Oui, supprimer</button><button type="button" data-delete-cancel>Non</button>'
      :(c.result==="message"?'<button type="button" class="done" data-done="'+c.id+'">Marquer comme rappelé</button>':"")+'<button type="button" data-delete="'+c.id+'" aria-label="Supprimer l\'appel de '+esc(c.name)+'">Supprimer</button>';
    return row+"</div></div>";
  }).join("");
  var table=$("dbTable");table.innerHTML=html;
  table.querySelectorAll("[data-done]").forEach(function(b){b.addEventListener("click",function(){
    var c=state.calls.filter(function(x){return x.id===Number(b.dataset.done);})[0];c.result="renseigne";c.summary+=" · Rappelé";save();render();});});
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
      state=freshState();confirmDeleteId=null;confirmReset=false;essai=null;
      notice="Espace réinitialisé : créez votre compte pour recevoir vos 15 minutes gratuites.";
      accountError="";offerNotice="";learnedError="";fil=[];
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
    ?"Bon retour, "+name+" : vos données et votre crédit de "+fmtMin(remainingMinutes())+" min sont retrouvés."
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
$("dbOfferForm").addEventListener("input",apercuAccueil);
$("dbOfferForm").addEventListener("submit",function(e){
  e.preventDefault();state.profile=lireFiche();
  var faux=state.profile.hours.map(function(h,i){return h&&!AlmaMoteur.plages(h).length?["lundi","mardi","mercredi","jeudi","vendredi","samedi","dimanche"][i]:"";}).filter(Boolean),c=etatFiche(state.profile);
  offerNotice=faux.length?"Fiche enregistrée, mais je n'ai pas compris l'horaire du "+faux.join(", ")+". Écrivez par exemple 9h-12h30, 14h-19h."
    :c.complete?"Fiche enregistrée. Appelez Alma juste en dessous pour l'essayer.":"Fiche enregistrée ("+c.done+" sur "+c.total+").";
  save();render();$("dbOfferNotice").scrollIntoView({behavior:"smooth",block:"center"});
});
$("dbExample").addEventListener("click",function(){
  state.profile=JSON.parse(JSON.stringify(EXEMPLE));populateFiche();offerNotice="";save();render();$("dbTry").scrollIntoView({behavior:"smooth",block:"start"});
});
$("dbCopyHours").addEventListener("click",function(){for(var i=1;i<5;i++)$("dbH"+i).value=$("dbH0").value;});
$("dbCallBtn").addEventListener("click",function(){
  fil=[];essai={m:AlmaMoteur.appel(state.profile,state.learnedAnswers,reservations(),new Date())};suivre(essai.m.accueil());
});
$("dbHang").addEventListener("click",function(){if(essai)raccrocher();});
$("dbChatForm").addEventListener("submit",function(e){e.preventDefault();var v=$("dbChatInput").value;$("dbChatInput").value="";parler(v);});
$("dbLearnedForm").addEventListener("submit",function(e){
  e.preventDefault();var q=$("dbLearnedQuestion").value.trim(),a=$("dbLearnedAnswer").value.trim();
  if(!q||!a){learnedError="Écrivez la question et votre réponse.";render();return;}
  state.learnedAnswers.push({id:state.nextAnswerId++,question:q,answer:a});$("dbLearnedQuestion").value="";$("dbLearnedAnswer").value="";learnedError="";save();render();
});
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
  var audio=$("almaAudio");if(audio&&!audio.paused)audio.pause();
  siteView.hidden=true;dashView.hidden=false;
  document.body.style.background="#07070d";
  render();window.scrollTo(0,0);
}
function closeDashboard(){
  if(!dashOpen)return;
  dashOpen=false;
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
