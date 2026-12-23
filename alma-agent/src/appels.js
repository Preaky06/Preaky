(function(){
"use strict";
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function toast(msg){var t=document.getElementById("toast");t.textContent=msg;t.classList.add("show");
  clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove("show");},3200);}
var check='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 12.5l5 5L20 6.5"/></svg>';
function esc(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/ ([:?!;»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");}

/* Nav */
var nav=document.getElementById("nav");
function onScroll(){nav.classList.toggle("scrolled",window.scrollY>30);}
addEventListener("scroll",onScroll,{passive:true});onScroll();

/* Apparition douce */
var io=new IntersectionObserver(function(entries){
  entries.forEach(function(e){
    if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}
  });
},{threshold:.12});
document.querySelectorAll(".reveal").forEach(function(el){io.observe(el);});

/* Empilement « Ce qu'elle sait faire » : la carte recouverte recule légèrement */
(function stackCards(){
  var cards=Array.prototype.slice.call(document.querySelectorAll(".skills .skill"));
  if(!cards.length||reduced)return;
  var ticking=false;
  function update(){
    ticking=false;
    cards.forEach(function(card,i){
      var next=cards[i+1];
      if(!next){card.style.transform="";card.style.filter="";return;}
      var rect=card.getBoundingClientRect(),nextRect=next.getBoundingClientRect();
      var progress=1-(nextRect.top-rect.top)/Math.max(rect.height,1);
      progress=Math.max(0,Math.min(1,progress));
      var scale=1-progress*.045;
      card.style.transform="scale("+scale.toFixed(4)+")";
      card.style.filter="brightness("+(1-progress*.07).toFixed(4)+")";
    });
  }
  function request(){if(!ticking){ticking=true;requestAnimationFrame(update);}}
  addEventListener("scroll",request,{passive:true});
  addEventListener("resize",request);
  update();
})();

/* Forme d'onde */
(function buildWave(){
  var el=document.getElementById("demoWave"),html="";
  for(var i=0;i<42;i++){
    var h=Math.round(18+Math.abs(Math.sin(i*.55))*58+Math.random()*14);
    html+='<i style="--i:'+i+';--h:'+h+'%"></i>';
  }
  el.innerHTML=html;
})();

/* Appels d'exemple. Le son et le début de chaque mot viennent de voix.py :
   construire.py remplace __APPELS__ par { resto:{src,duration,lines}, … }. */
var appels=__APPELS__;
var ICONES={
 resto:'<path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 12.500V21M17 21v-7M17 14c-1.8 0-2.5-1.6-2.5-4.500S15.5 3 17 3z"/>',
 horaires:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5.200l3.4 2"/>',
 rdv:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
 humain:'<circle cx="9" cy="8" r="3.6"/><path d="M2.8 20c.6-3.8 3-5.8 6.2-5.8 1.6 0 3 .5 4.1 1.500M15 18h6.500M18.7 15l3 3-3 3"/>'
};
/* moment : étiquette sous une réplique · etapes : [libellé, réplique qui la valide] */
var scenes={
 resto:{nom:"Réserver une table",sous:"Restaurant · Alma",agent:"Alma",lieu:"Chez Marcel",client:"Julie",
  titre:"Chez Marcel",detail:"Julie appelle pour samedi soir · Alma décroche",fin:"RÉSERVÉ",
  moments:{0:"SE PRÉSENTE COMME UNE IA",4:"PROPOSE UN AUTRE HORAIRE",6:"ALLERGIE NOTÉE",8:"RÉPÈTE AVANT DE CONFIRMER"},
  etapes:[["Annonce l'IA",1],["Jour et nombre de personnes",4],["Autre horaire proposé",5],["Allergie notée",7],["Réservation confirmée",11]],
  bilan:["Table pour 4, samedi à 19 h 30, au nom de Bernard","20 h était complet : deux autres horaires proposés","Allergie aux noix ajoutée à la réservation, à revoir avec la cuisine à l'arrivée","Confirmation par SMS"]},
 horaires:{nom:"Demander les horaires",sous:"Commerce · Hugo",agent:"Hugo",lieu:"Jardinerie des Tilleuls",client:"Marc",
  titre:"Jardinerie des Tilleuls",detail:"Marc veut passer dimanche · Hugo décroche",fin:"RENSEIGNÉ",
  moments:{0:"SE PRÉSENTE COMME UNE IA",2:"HORAIRES",4:"ADRESSE PAR SMS"},
  etapes:[["Annonce l'IA",1],["Horaires du dimanche",3],["Parking",5],["Adresse envoyée",7]],
  bilan:["Ouverture du dimanche donnée : 10 h à 18 h","Parking confirmé, adresse envoyée par SMS","Personne n'a eu à quitter la caisse"]},
 rdv:{nom:"Décaler un rendez-vous",sous:"Salon de coiffure · Hugo",agent:"Hugo",lieu:"Salon Camille",client:"Inès",
  titre:"Salon Camille",detail:"Inès a un empêchement · Hugo décroche",fin:"DÉPLACÉ",
  moments:{0:"SE PRÉSENTE COMME UNE IA",4:"DEUX CRÉNEAUX LIBRES",6:"TARIF ET CONFIRMATION"},
  etapes:[["Annonce l'IA",1],["Rendez-vous retrouvé",4],["Créneaux proposés",5],["Tarif donné",7],["Rendez-vous déplacé",8]],
  bilan:["Coupe déplacée à vendredi, 16 h 30, avec Camille","Le créneau de demain, 14 h, est de nouveau libre","Tarif donné : 42 €, brushing compris","Confirmation par SMS"]},
 humain:{nom:"Passer à un humain",sous:"Garage · Alma, puis Nadia",agent:"Alma",lieu:"Garage Moreau",client:"Karim",humain:"Nadia",
  titre:"Garage Moreau",detail:"Karim a un souci après une réparation · Alma décroche",fin:"TRANSFÉRÉ",
  moments:{0:"SE PRÉSENTE COMME UNE IA",2:"SUJET RÉSERVÉ À L'ATELIER",4:"TRANSFERT AVEC LE RÉSUMÉ",6:"NADIA SAIT DÉJÀ POURQUOI IL APPELLE"},
  etapes:[["Annonce l'IA",1],["Sujet pour l'atelier",3],["Nom et véhicule notés",4],["Nadia prend l'appel",6],["Rien à répéter",7]],
  bilan:["Alma n'a pas tenté de diagnostic : le sujet est réservé à l'atelier","Nom, véhicule et problème transmis à Nadia avant qu'elle décroche","Nadia reprend l'appel, Karim n'a rien eu à répéter"]}
};
var ordre=["resto","horaires","rdv","humain"];
ordre.forEach(function(k){var s=scenes[k],a=appels[k];
  s.src=a.src;s.duration=a.duration;s.transfert=a.transfert;s.lines=a.lines;
  a.lines.forEach(function(l,i){if(s.moments[i])l.moment=s.moments[i];});
  s.steps=s.etapes.map(function(e){return {label:e[0],at:a.lines[e[1]].start};});});
document.getElementById("scenes").innerHTML=ordre.map(function(k,i){var s=scenes[k];
  return '<button type="button" class="voice-btn'+(i?"":" on")+'" data-voice="'+k+'" aria-pressed="'+(i?"false":"true")+'">'+
   '<span class="v-ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+ICONES[k]+"</svg></span>"+
   "<span><b>"+esc(s.nom)+"</b><span>"+esc(s.sous)+" · "+fmtClock(s.duration)+'</span></span><span class="v-check"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M4 12.500l5 5L20 6.5"/></svg></span></button>';
}).join("");
var currentVoice="resto",conv=scenes[currentVoice],convLines=conv.lines;

/* Lecteur conversation : choix de l'appel, transcription synchronisée mot à mot */
var demoBox=document.getElementById("demoTranscript"),demoTimer=document.getElementById("demoTimer"),
    demoStatus=document.getElementById("demoStatus"),demoProgress=document.getElementById("demoProgress"),
    demoProgressBar=document.getElementById("demoProgressBar"),demoTime=document.getElementById("demoTime"),
    demoSummary=document.getElementById("demoSummary"),demoBadge=document.getElementById("demoBadge"),
    demoBadgeWrap=document.getElementById("demoBadgeWrap"),demoWave=document.getElementById("demoWave"),
    demoAvatar=document.getElementById("demoAvatar"),speakingLine=document.getElementById("speakingLine"),
    speakingText=document.getElementById("speakingText"),liveStepsEl=document.getElementById("liveSteps"),
    playBtn=document.getElementById("playBtn"),playIcon=document.getElementById("playIcon"),
    restartBtn=document.getElementById("restartBtn");
var almaAudio=document.getElementById("almaAudio");
var lineEls=[],wordEls=[],wordStarts=[],readEls=[],stepEls=[],liveSteps=[],convHint=null,pendingScroll=false,lastSyncKey="";
var lastActive=-2,lastWordCount=-1,rafId=0,ringing=false,ringTimer=0;
var readCheck='<svg width="17" height="11" viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 6.5l3.5 3.5L11 2.5"/><path d="M8.5 9.5l1.5 1.5L17 3.5"/></svg>';
var talkDots='<span class="talk-dots" aria-hidden="true"><i></i><i></i><i></i></span>';
function fmtClock(sec){
  if(!isFinite(sec)||sec<0)sec=0;
  var m=Math.floor(sec/60),r=Math.floor(sec%60);
  return m+":"+(r<10?"0":"")+r;
}
function nomDe(who){return who==="agent"?conv.agent:who==="humain"?conv.humain:conv.client;}
function statutPret(){return ("Écouter l'appel · "+conv.lieu).toUpperCase();}
function statutEcoute(){return (conv.lieu+" · en écoute").toUpperCase();}
function setBadge(text,cls){
  demoBadge.textContent=text;
  demoBadgeWrap.className="badge"+(cls?" "+cls:"");
}
function renderConversation(){
  document.getElementById("demoTitle").textContent=conv.titre;
  document.getElementById("demoSubtitle").textContent=conv.detail;
  demoTime.textContent="0:00 / "+fmtClock(conv.duration);
  demoBox.innerHTML='<div class="conv-hint" id="convHint">La transcription apparaîtra ici, réplique par réplique, au rythme de l’appel.</div>';
  convHint=document.getElementById("convHint");
  demoBox.scrollTop=0;
  wordEls=[];wordStarts=[];readEls=[];lastActive=-2;lastWordCount=-1;lastSyncKey="";pendingScroll=false;
  lineEls=convLines.map(function(l,idx){
    var d=document.createElement("div");d.className="msg "+l.who;
    var words=l.text.split(" ").map(function(w){return '<span class="w">'+esc(w)+"</span>";}).join(" ");
    var meta='<span class="msg-meta"><span>'+fmtClock(l.start)+"</span>"+
      (l.who==="client"?'<span class="read-check" aria-hidden="true">'+readCheck+"</span>":"")+"</span>";
    d.innerHTML="<small>"+esc((nomDe(l.who)+(l.who==="agent"?" · assistant"+(conv.agent==="Alma"?"e":"")+" IA":l.who==="humain"?" · équipe":"")).toUpperCase())+talkDots+"</small>"+words+
      (l.moment?'<br><span class="moment">'+l.moment+"</span>":"")+meta;
    demoBox.appendChild(d);
    wordEls.push(Array.prototype.slice.call(d.querySelectorAll(".w")));
    wordStarts.push(l.words&&l.words.length===wordEls[idx].length?l.words:computeWordStarts(l));
    readEls.push(d.querySelector(".read-check"));
    return d;
  });
  liveSteps=conv.steps;
  liveStepsEl.innerHTML=liveSteps.map(function(st){
    return '<span class="live-step"><span class="ls-ico">'+check+"</span>"+esc(st.label)+"</span>";
  }).join("");
  stepEls=Array.prototype.slice.call(liveStepsEl.children);
  liveStepsEl.classList.remove("show");
  demoSummary.innerHTML="<h4>Ce qui a été fait pendant l'appel</h4><ul>"+
    conv.bilan.map(function(t){return "<li>"+check+"<span>"+esc(t)+"</span></li>";}).join("")+"</ul>";
  demoSummary.classList.remove("show");
  setBadge("PRÊT","");demoStatus.textContent=statutPret();
  demoAvatar.classList.remove("speaking","ringing");
  setPlayIcon(false);syncTranscript();
}
/* Secours seulement si une réplique n’a pas ses débuts de mots mesurés :
   répartition selon les syllabes et les pauses de ponctuation, en temps absolu */
function computeWordStarts(line){
  var words=line.text.split(" "),weights=words.map(function(w){
    var clean=w.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9]/g,"");
    var base=clean.length===0?0.6:Math.max(2.2,clean.length*0.92+1.2);
    if(/\.\.\.$/.test(w))base+=5.5;
    else if(/[.!?]$/.test(w))base+=4.5;
    else if(/[:;]$/.test(w))base+=3;
    else if(/,$/.test(w))base+=2.2;
    return base;
  });
  var total=weights.reduce(function(a,b){return a+b;},0),acc=0;
  return weights.map(function(w){
    var f=acc/total;acc+=w;
    return line.start+f*(line.end-line.start);
  });
}
/* Synchronisation pilotée uniquement par almaAudio.currentTime :
   juste après pause, reprise, redémarrage, changement de voix et seek */
function syncTranscript(){
  var dur=almaAudio.duration||conv.duration,t=almaAudio.currentTime||0;
  var ended=almaAudio.ended,playing=!almaAudio.paused&&!ended;
  var started=ended||playing||t>0.001;
  var frac=dur>0?Math.min(1,Math.max(0,t/dur)):0,active=-1;
  if(started)convLines.forEach(function(l,i){if(t>=l.start)active=i;});
  if(ended)active=convLines.length-1;
  if(convHint)convHint.style.display=started?"none":"";
  lineEls.forEach(function(el,i){
    el.classList.toggle("show",started&&i<=active);
    el.classList.toggle("active",started&&i===active&&!ended);
  });
  /* Coche de lecture : le client est entendu dès qu'on lui répond */
  readEls.forEach(function(el,i){
    if(!el)return;
    var next=convLines[i+1];
    el.classList.toggle("read",ended||(started&&next&&t>=next.start));
  });
  /* Texte en blanc mot à mot, calé sur start/end réels de la réplique */
  var wordIdx=-1;
  if(active>=0){
    var line=convLines[active];
    if(ended||t>=line.end)wordIdx=(wordEls[active]||[]).length;
    else{
      /* Débuts de mots mesurés sur l’audio, en secondes absolues :
         le mot en blanc suit la voix, pauses comprises */
      var starts=wordStarts[active]||[];
      wordIdx=0;
      for(var i=0;i<starts.length;i++){if(t>=starts[i])wordIdx=i;}
    }
  }
  var syncKey=active+":"+wordIdx+":"+(ended?1:0)+":"+(started?1:0);
  if(syncKey!==lastSyncKey){
    wordEls.forEach(function(words,i){
      words.forEach(function(w,j){
        var said=started&&(i<active||(i===active&&j<wordIdx)||ended);
        var now=started&&!ended&&i===active&&j===wordIdx&&wordIdx<words.length;
        w.classList.toggle("said",said);
        w.classList.toggle("now",now);
      });
    });
    lastSyncKey=syncKey;lastWordCount=wordIdx;
  }
  /* Résumé vivant : chaque étape se valide à son moment réel */
  stepEls.forEach(function(el,i){
    var at=liveSteps[i].at;
    var done=ended||(started&&at<dur&&t>=at);
    var prevAt=i===0?0:liveSteps[i-1].at;
    var current=playing&&!done&&t>=prevAt&&(at>=dur||t<at);
    el.classList.toggle("done",done);
    el.classList.toggle("current",current);
  });
  /* Qui parle vraiment, avatar et onde : seulement pendant start..end */
  var inSpeech=started&&!ended&&active>=0&&t>=convLines[active].start&&t<convLines[active].end;
  var clientSpeaking=inSpeech&&convLines[active].who==="client";
  var closerSpeaking=inSpeech&&!clientSpeaking;
  /* Transfert : tonalité, puis la personne de l'équipe remplace l'agent */
  var transfert=started&&!ended&&conv.transfert&&t>=conv.transfert&&t<convLines[6].start;
  var humain=started&&conv.humain&&t>=convLines[6].start;
  var ini=(humain?conv.humain:conv.agent).charAt(0),iniEl=document.getElementById("demoInitial");
  if(iniEl.textContent!==ini)iniEl.textContent=ini;
  demoAvatar.classList.toggle("human",!!humain);
  demoWave.classList.toggle("human",closerSpeaking&&!!humain);
  if(playing)setBadge(transfert?"TRANSFERT":"EN COURS",transfert?"ringing":"");
  demoAvatar.classList.toggle("speaking",closerSpeaking&&playing&&!reduced);
  demoWave.classList.toggle("client",clientSpeaking);
  if(ringing){
    speakingText.textContent=conv.client.toUpperCase()+" APPELLE";
    speakingLine.className="speaking-line live";
  }else if(playing&&inSpeech){
    speakingText.textContent=nomDe(convLines[active].who).toUpperCase()+" PARLE";
    speakingLine.className="speaking-line live"+(clientSpeaking?" client":"");
  }else if(playing&&started){
    speakingText.textContent=transfert?conv.agent.toUpperCase()+" TRANSFÈRE À "+conv.humain.toUpperCase():"EN COURS D’APPEL";
    speakingLine.className="speaking-line live";
  }else if(ended){
    speakingText.textContent="APPEL TERMINÉ";
    speakingLine.className="speaking-line";
  }else if(t>0){
    speakingText.textContent="EN PAUSE";
    speakingLine.className="speaking-line";
  }else{
    speakingText.textContent="PRÊT À ÉCOUTER";
    speakingLine.className="speaking-line";
  }
  /* Défilement doux : la réplique en cours reste bien visible */
  if(active>=0&&(active!==lastActive||pendingScroll)&&(playing||pendingScroll||ended)){
    var el=lineEls[active];
    var target=el.offsetTop-demoBox.offsetTop-Math.max(18,(demoBox.clientHeight-el.offsetHeight)/2);
    demoBox.scrollTo({top:Math.max(0,target),behavior:(reduced||pendingScroll)?"auto":"smooth"});
  }
  if(active!==lastActive)lastActive=active;
  pendingScroll=false;
  demoProgress.style.width=(frac*100)+"%";
  demoProgressBar.setAttribute("aria-valuenow",String(Math.round(frac*100)));
  demoTimer.textContent="0"+Math.floor(t/60)+":"+((Math.floor(t)%60)<10?"0":"")+(Math.floor(t)%60);
  demoTime.textContent=fmtClock(t)+" / "+fmtClock(Math.round(dur));
}
function rafLoop(){
  syncTranscript();
  if(!almaAudio.paused&&!almaAudio.ended)rafId=requestAnimationFrame(rafLoop);
}
function setPlayIcon(playing){
  playIcon.innerHTML=playing
    ?'<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
    :'<path d="M7 4.5v15l13-7.5z"/>';
  playBtn.setAttribute("aria-label",playing?"Mettre l'appel en pause":"Écouter l'appel");
  playBtn.classList.toggle("playing",playing&&!reduced);
  demoWave.classList.toggle("paused",!playing||reduced);
}
/* Sonnerie comme un vrai appel téléphonique français, générée en Web Audio :
   tonalité de retour d’appel 440 Hz colorée façon ligne téléphonique (bande
   300 à 3400 Hz, harmoniques faibles, léger souffle), bip bip au rythme d’un
   vrai appel, déclic de décrochage, court silence, puis la voix sans
   chevauchement. Ne démarre qu’au clic, arrêt propre et immédiat dès
   l’annulation, la pause, le redémarrage ou le changement de voix. */
var audioCtx=null,ringNodes=[],ringTimers=[],phoneChain=null;
function ensureAudioCtx(){
  if(!audioCtx){
    var AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return null;
    audioCtx=new AC();
    /* Coloration ligne téléphonique : passe-haut 300 Hz, passe-bas 3400 Hz,
       très légère saturation comme un codec d’appel */
    var hp=audioCtx.createBiquadFilter();hp.type="highpass";hp.frequency.value=300;hp.Q.value=.4;
    var lp=audioCtx.createBiquadFilter();lp.type="lowpass";lp.frequency.value=3400;lp.Q.value=.4;
    var shaper=audioCtx.createWaveShaper();
    var curve=new Float32Array(256);
    for(var i=0;i<256;i++){var x=i/128-1;curve[i]=Math.tanh(1.6*x)/Math.tanh(1.6);}
    shaper.curve=curve;
    var out=audioCtx.createGain();out.gain.value=.9;
    hp.connect(shaper);shaper.connect(lp);lp.connect(out);out.connect(audioCtx.destination);
    phoneChain=hp;
  }
  if(audioCtx.state==="suspended")audioCtx.resume();
  return audioCtx;
}
function stopRingSound(){
  ringTimers.forEach(clearTimeout);ringTimers=[];
  ringNodes.forEach(function(n){
    try{
      var now=audioCtx?audioCtx.currentTime:0;
      n.gain.gain.cancelScheduledValues(now);
      n.gain.gain.setTargetAtTime(0,now,.012);
      n.src.stop(now+.07);
    }catch(e){}
  });
  ringNodes=[];
}
function ringTone(at,dur,level){
  /* Fondamentale 440 Hz et harmoniques faibles, comme entendu dans un combiné */
  [[440,1],[880,.14],[1320,.045]].forEach(function(part){
    var osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
    osc.type="sine";osc.frequency.value=part[0];
    var peak=level*part[1];
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(peak,at+.025);
    gain.gain.setValueAtTime(peak,at+Math.max(.03,dur-.035));
    gain.gain.linearRampToValueAtTime(0,at+dur);
    osc.connect(gain);gain.connect(phoneChain);
    osc.start(at);osc.stop(at+dur+.05);
    ringNodes.push({src:osc,gain:gain});
  });
  /* Léger souffle de ligne pendant la tonalité */
  var len=Math.max(1,Math.floor(audioCtx.sampleRate*dur));
  var buffer=audioCtx.createBuffer(1,len,audioCtx.sampleRate);
  var data=buffer.getChannelData(0);
  for(var i=0;i<len;i++)data[i]=(Math.random()*2-1)*.5;
  var noise=audioCtx.createBufferSource();noise.buffer=buffer;
  var bp=audioCtx.createBiquadFilter();bp.type="bandpass";bp.frequency.value=1200;bp.Q.value=.6;
  var ng=audioCtx.createGain();
  ng.gain.setValueAtTime(0,at);
  ng.gain.linearRampToValueAtTime(.0035,at+.05);
  ng.gain.setValueAtTime(.0035,at+Math.max(.06,dur-.05));
  ng.gain.linearRampToValueAtTime(0,at+dur);
  noise.connect(bp);bp.connect(ng);ng.connect(phoneChain);
  noise.start(at);noise.stop(at+dur+.05);
  ringNodes.push({src:noise,gain:ng});
}
function pickupClick(){
  /* Déclic de décrochage : petit choc sourd et bruit bref, pas un bip propre */
  if(!ensureAudioCtx())return;
  var t=audioCtx.currentTime;
  var len=Math.floor(audioCtx.sampleRate*.05);
  var buffer=audioCtx.createBuffer(1,len,audioCtx.sampleRate);
  var data=buffer.getChannelData(0);
  for(var i=0;i<len;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(len*.18));
  var noise=audioCtx.createBufferSource();noise.buffer=buffer;
  var bp=audioCtx.createBiquadFilter();bp.type="bandpass";bp.frequency.value=900;bp.Q.value=.8;
  var ng=audioCtx.createGain();ng.gain.value=.5;
  noise.connect(bp);bp.connect(ng);ng.connect(phoneChain);
  noise.start(t);noise.stop(t+.07);
  ringNodes.push({src:noise,gain:ng});
  var osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
  osc.type="sine";
  osc.frequency.setValueAtTime(210,t);
  osc.frequency.exponentialRampToValueAtTime(95,t+.07);
  gain.gain.setValueAtTime(.14,t);
  gain.gain.exponentialRampToValueAtTime(.001,t+.09);
  osc.connect(gain);gain.connect(phoneChain);
  osc.start(t);osc.stop(t+.11);
  ringNodes.push({src:osc,gain:gain});
}
function startRingSound(){
  if(!ensureAudioCtx())return;
  stopRingSound();
  var t=audioCtx.currentTime+.03;
  /* Une seule tonalité : l'agent décroche tout de suite */
  ringTone(t,1.35,.085);
}
function cancelRing(){
  ringing=false;clearTimeout(ringTimer);
  stopRingSound();
  demoAvatar.classList.remove("ringing");
}
function playAudio(){
  ringing=false;demoAvatar.classList.remove("ringing");
  var pr=almaAudio.play();
  if(pr&&pr.catch)pr.catch(function(){
    cancelRing();
    demoStatus.textContent="LECTURE IMPOSSIBLE · TRANSCRIPTION CI-DESSUS";
    lineEls.forEach(function(el){el.classList.add("show");});
  });
}
/* Démarrage d’appel : sonnerie, décrochage, court silence, puis la conversation */
function startCall(){
  if(almaAudio.ended){almaAudio.currentTime=0;lastActive=-2;lastSyncKey="";demoSummary.classList.remove("show");demoBox.scrollTop=0;}
  liveStepsEl.classList.add("show");
  if(almaAudio.currentTime>0.2){playAudio();return;}
  ringing=true;
  setBadge("SONNERIE","ringing");
  demoStatus.textContent=("Sonnerie · "+conv.client+" appelle "+conv.lieu).toUpperCase();
  demoAvatar.classList.add("ringing");
  setPlayIcon(true);syncTranscript();
  startRingSound();
  ringTimer=setTimeout(function(){
    stopRingSound();
    pickupClick();
    setBadge("EN COURS","");
    demoStatus.textContent=statutEcoute();
    speakingText.textContent="DÉCROCHÉ";
    /* Silence naturel après le déclic, la voix démarre sans chevauchement */
    ringTimer=setTimeout(playAudio,320);
  },1650);
}
playBtn.addEventListener("click",function(){
  if(ringing){
    cancelRing();setBadge("PRÊT","");demoStatus.textContent=statutPret();
    setPlayIcon(false);syncTranscript();return;
  }
  if(almaAudio.paused)startCall();else almaAudio.pause();
});
restartBtn.addEventListener("click",function(){
  cancelRing();almaAudio.pause();almaAudio.currentTime=0;
  demoSummary.classList.remove("show");lastActive=-2;
  syncTranscript();startCall();
});
document.querySelectorAll(".voice-btn").forEach(function(b){
  b.addEventListener("click",function(){
    if(b.dataset.voice===currentVoice){
      if(almaAudio.paused&&!ringing)startCall();
      return;
    }
    document.querySelectorAll(".voice-btn").forEach(function(x){
      var on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on?"true":"false");
    });
    cancelRing();almaAudio.pause();
    var phone=document.querySelector(".conv-phone");
    function swap(){
      currentVoice=b.dataset.voice;conv=scenes[currentVoice];convLines=conv.lines;
      almaAudio.src=conv.src;almaAudio.load();
      renderConversation();
      phone.classList.remove("switching");
      startCall();
    }
    if(reduced){swap();}
    else{phone.classList.add("switching");setTimeout(swap,210);}
  });
});
almaAudio.addEventListener("play",function(){
  setBadge("EN COURS","");demoStatus.textContent=statutEcoute();
  liveStepsEl.classList.add("show");
  demoSummary.classList.remove("show");setPlayIcon(true);
  cancelAnimationFrame(rafId);rafLoop();
});
almaAudio.addEventListener("pause",function(){
  stopRingSound();
  if(almaAudio.ended)return;
  setBadge("PAUSE","paused");demoStatus.textContent="EN PAUSE · REPRENDRE L’ÉCOUTE";
  setPlayIcon(false);cancelAnimationFrame(rafId);syncTranscript();
});
almaAudio.addEventListener("ended",function(){
  stopRingSound();
  setBadge(conv.fin,"");demoStatus.textContent="APPEL TERMINÉ · RÉÉCOUTER";
  setPlayIcon(false);cancelAnimationFrame(rafId);syncTranscript();
  demoSummary.classList.add("show");
});
almaAudio.addEventListener("loadedmetadata",function(){syncTranscript();});
almaAudio.addEventListener("seeked",function(){pendingScroll=true;syncTranscript();});
almaAudio.addEventListener("timeupdate",function(){if(almaAudio.paused)syncTranscript();});
almaAudio.addEventListener("error",function(){
  cancelRing();
  demoStatus.textContent="AUDIO INDISPONIBLE · TRANSCRIPTION CI-DESSUS";
  lineEls.forEach(function(el){el.classList.add("show");});
});
function seekTo(frac){
  var dur=almaAudio.duration||conv.duration;
  if(ringing){cancelRing();setPlayIcon(!almaAudio.paused);}
  almaAudio.currentTime=Math.min(.999,Math.max(0,frac))*dur;
  lastActive=-2;lastWordCount=-1;pendingScroll=true;
  if(almaAudio.currentTime>0)liveStepsEl.classList.add("show");
  if(almaAudio.paused&&almaAudio.currentTime>0){setBadge("PAUSE","paused");demoStatus.textContent="EN PAUSE · REPRENDRE L’ÉCOUTE";}
  syncTranscript();
}
var scrubbing=false;
function scrub(e){
  var r=demoProgressBar.getBoundingClientRect();
  seekTo((e.clientX-r.left)/r.width);
}
demoProgressBar.addEventListener("pointerdown",function(e){
  scrubbing=true;
  if(demoProgressBar.setPointerCapture)demoProgressBar.setPointerCapture(e.pointerId);
  scrub(e);
});
demoProgressBar.addEventListener("pointermove",function(e){if(scrubbing)scrub(e);});
demoProgressBar.addEventListener("pointerup",function(){scrubbing=false;});
demoProgressBar.addEventListener("pointercancel",function(){scrubbing=false;});
demoProgressBar.addEventListener("keydown",function(e){
  var dur=almaAudio.duration||conv.duration;
  if(e.key==="ArrowRight"){seekTo((almaAudio.currentTime+3)/dur);e.preventDefault();}
  if(e.key==="ArrowLeft"){seekTo((almaAudio.currentTime-3)/dur);e.preventDefault();}
});
almaAudio.src=conv.src;
renderConversation();

/* Espace client : aperçu mois / année */
var dashData={
 mois:{appels:"132",rdv:"41",humain:"17",rows:[
  ["Julie Bernard","Table pour 4, samedi 19 h 30 · allergie aux noix","RÉSERVÉ","ok","1 min"],
  ["Karim Petit","Voyant du moteur · passé à Nadia, atelier","TRANSFÉRÉ","info","1 min"],
  ["Numéro masqué","Demande un devis · rappeler demain matin","À RAPPELER","wait","2 min"],
  ["Marc","Horaires du dimanche, parking","RENSEIGNÉ","ok","1 min"]]},
 annee:{appels:"1 486",rdv:"463",humain:"192",rows:[
  ["Décembre","132 appels · 41 rendez-vous et réservations","EN COURS","info","214 min"],
  ["Novembre","148 appels · 47 rendez-vous et réservations","TERMINÉ","ok","241 min"],
  ["Octobre","121 appels · 38 rendez-vous et réservations","TERMINÉ","ok","196 min"]]}
};
function renderDash(period){
  var d=dashData[period];
  document.getElementById("statAppels").textContent=d.appels;
  document.getElementById("statRdv").textContent=d.rdv;
  document.getElementById("statHumain").textContent=d.humain;
  document.getElementById("dashRows").innerHTML=d.rows.map(function(r){
    return '<div class="dash-row"><span><b>'+esc(r[0])+'</b><span class="sub2">'+esc(r[1])+'</span></span>'+
      '<span class="pill '+r[3]+'">'+r[2]+'</span><span class="dur">'+r[4]+'</span></div>';
  }).join("");
}
document.querySelectorAll("[data-period]").forEach(function(b){
  b.addEventListener("click",function(){
    document.querySelectorAll("[data-period]").forEach(function(x){
      var on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on?"true":"false");
    });
    renderDash(b.dataset.period);
  });
});
renderDash("mois");

/* Pour quels métiers : ce qu'Alma règle, ce qu'elle passe */
var metiers=[
 ["Restaurant",[["Vous avez une terrasse ?","Oui, vingt places, sans réservation. Je peux vous garder une table en salle si vous préférez."],["On serait douze samedi, c'est possible ?","À partir de huit personnes, c'est Marcel qui organise. Je vous le passe."]],["Réserver, modifier, annuler","Horaires, carte, terrasse, accès","Allergies notées pour la cuisine"],["Groupes et privatisations","Réclamations"]],
 ["Coiffure et beauté",[["Une coupe et une couleur, il faut compter combien ?","Deux heures, à partir de 85 €. Je vous propose jeudi à 14 h ou samedi à 9 h."],["Ma couleur ne tient pas du tout.","Je suis désolée. Je vous passe Camille, elle va regarder ça avec vous."]],["Prendre, décaler, annuler un rendez-vous","Tarifs et durées","Liste d'attente"],["Réclamations","Allergie à un produit"]],
 ["Garage",[["Ma voiture est prête ?","Oui, elle est prête depuis 11 h. L'atelier ferme à 18 h 30."],["Combien pour changer l'embrayage ?","Il faut voir le véhicule pour vous répondre. Je vous passe l'atelier pour le devis."]],["Rendez-vous révision et pneus","Véhicule prêt ou non","Horaires et prêt de voiture"],["Pannes et devis","Sinistres"]],
 ["Hôtel",[["Je peux arriver à 23 h ?","Oui. La réception ferme à 22 h : je vous envoie le code d'entrée par SMS."],["Il y a du bruit dans la chambre d'à côté.","Je préviens tout de suite le veilleur et je vous le passe."]],["Arrivée, départ, petit-déjeuner, parking","Disponibilités et réservation","Bagages et taxi"],["Incident pendant le séjour","Remboursements"]],
 ["Artisan",[["Vous intervenez à Vannes ?","Oui, dans un rayon de 30 km. C'est pour une panne ou des travaux ?"],["J'ai une fuite, ça coule partout.","Coupez l'arrivée d'eau si vous le pouvez. Je vous passe Yann immédiatement."]],["Zone d'intervention","Demande de rendez-vous avec adresse et photos par SMS","Suivi d'un chantier"],["Urgences","Devis et factures"]],
 ["Immobilier",[["L'appartement rue Foch est encore disponible ?","Oui. Je peux vous inscrire à la visite de mercredi, 17 h 30."],["Je voudrais faire une offre.","Très bien. Je vous passe Sarah, qui suit ce bien."]],["Disponibilité d'un bien","Inscription aux visites","Pièces du dossier à fournir"],["Offres et négociation","Litiges locatifs"]],
 ["Clinique vétérinaire",[["C'est pour le rappel de vaccin de mon chat.","Je vous propose mardi à 10 h ou mercredi à 17 h."],["Mon chien a avalé du chocolat.","Je vous passe la clinique tout de suite."]],["Rendez-vous et rappels de vaccin","Horaires et garde","Tarif d'une consultation"],["Toute urgence, sans question supplémentaire","Résultats et avis médical"]],
 ["Boutique en ligne",[["Où est ma commande ?","Donnez-moi son numéro… Elle est chez le transporteur, livraison prévue demain."],["J'ai reçu un article cassé.","Je suis désolée. Je note le numéro de commande et je vous passe le service client."]],["Suivi de commande","Délais, retours, échanges","Disponibilité d'un produit"],["Article abîmé ou manquant","Remboursements"]]
];
var chips=document.getElementById("jobChips"),card=document.getElementById("jobCard");
function renderJob(i){
  var m=metiers[i];
  Array.prototype.forEach.call(chips.children,function(b,j){b.classList.toggle("on",j===i);b.setAttribute("aria-pressed",j===i?"true":"false");});
  card.innerHTML='<div class="job-talk">'+m[1].map(function(e,j){
      return '<p class="b-client">'+esc(e[0])+'</p><p class="b-alma'+(j?" passe":"")+'">'+esc(e[1])+"</p>";}).join("")+
    '</div><div class="job-lists"><div><h3>Alma règle</h3><ul>'+m[2].map(function(x){return "<li>"+check+esc(x)+"</li>";}).join("")+
    '</ul></div><div class="passe"><h3>Alma vous passe</h3><ul>'+m[3].map(function(x){
      return '<li><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>'+esc(x)+"</li>";}).join("")+"</ul></div></div>";
}
chips.innerHTML=metiers.map(function(m){return '<button type="button">'+esc(m[0])+"</button>";}).join("");
Array.prototype.forEach.call(chips.children,function(b,i){b.addEventListener("click",function(){renderJob(i);});});
renderJob(0);
})();
