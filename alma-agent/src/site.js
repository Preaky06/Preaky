(function(){
"use strict";
var $=function(i){return document.getElementById(i);},V=AlmaVoix.V,esc=AlmaVoix.esc,calme=matchMedia("(prefers-reduced-motion: reduce)").matches;
function insec(s){return esc(s).replace(/ ([:?!;»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");}
addEventListener("scroll",function(){$("nav").classList.toggle("scrolled",scrollY>30);},{passive:true});

/* Apparitions, l'une après l'autre dans un même groupe */
document.querySelectorAll(".trio,.offres,.etapes").forEach(function(g){[].forEach.call(g.children,function(e,i){e.style.setProperty("--d",i);});});
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}});},{rootMargin:"0px 0px -9% 0px"});
document.querySelectorAll(".rv").forEach(function(e){io.observe(e);});

/* 1 · La sphère se présente */
var voix="alma",ht=$("heroTexte"),sph=$("sphere"),gonfle=AlmaSphere($("sphereCanvas"),ALMA_BLEUS);
function presenter(){
  if(AlmaVoix.enCours()==="bonjour_"+voix){AlmaVoix.arreter();return;}
  AlmaVoix.jouer("bonjour_"+voix,{etat:function(p){sph.classList.toggle("parle",p);},ligne:function(l){if(l)ht.innerHTML=AlmaVoix.phrase(l);},mot:function(n){AlmaVoix.allumer(ht,n);},niveau:gonfle,
    fin:function(coupe){sph.classList.remove("parle");if(coupe)ht.innerHTML='<span class="invite">Touchez la sphère pour l\'écouter</span>';}});
}
sph.addEventListener("click",presenter);
$("choixVoix").querySelectorAll("button").forEach(function(b){b.addEventListener("click",function(){
  AlmaVoix.arreter();voix=b.dataset.voix;$("choixVoix").classList.toggle("droite",voix==="hugo");
  $("choixVoix").querySelectorAll("button").forEach(function(x){var on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on);});
  sph.setAttribute("aria-label","Écouter "+b.textContent+" se présenter");presenter();
});});

/* Demandes aspirées par la sphère */
var DEM=["Appelle le dentiste","Fais le devis de madame Petit","Relance la facture","Décale ma livraison","Rappelle ce client","Bloque mon vendredi","Préviens l'équipe","Trouve-moi un créneau"],PLACES=[[-1,-.55],[1,-.4],[-1.06,.42],[1.04,.5]],nd=0;
function demande(){
  if(document.hidden||scrollY>innerHeight||$("siteView").hidden)return;
  var s=document.createElement("span"),p=PLACES[nd%4],L=$("demandes").clientWidth,x=Math.min(L*.36,370);
  if(L<700){if(nd%4>1){nd++;p=PLACES[nd%4];}x=L*.2;p=[p[0]*.6,nd%2?.8:-.8];}
  s.textContent=DEM[nd++%DEM.length];s.style.setProperty("--x",p[0]*x+"px");s.style.setProperty("--y",p[1]*$("demandes").parentNode.clientHeight*.47+"px");
  s.addEventListener("animationend",function(){s.remove();});$("demandes").appendChild(s);
}
if(!calme){setTimeout(demande,1300);setInterval(demande,1900);}

/* 2 · Les échanges */
var ECH={
 matin:{t:"Le point du matin",n:"Karim",r:"restaurateur",i:"Alma parle pendant que Karim prépare son service.",f:["Cuisine prévenue","Traiteur relancé","Sofia prévenue"],q:[.36,.76,.8]},
 telephone:{t:"Le rendez-vous par téléphone",n:"Léa",r:"coiffeuse",i:"Hugo appelle un cabinet dentaire à la place de Léa.",f:["Rendez-vous jeudi, 13 h","Agenda à jour","Créneau bloqué au salon"],q:[.72,.82,.88]},
 devis:{t:"Le devis dicté",n:"Karim",r:"plombier",i:"Alma prépare un devis que Karim valide avant l'envoi.",f:["Devis préparé","Validé par Karim","Relance prévue vendredi"],q:[.55,.78,.95]},
 client:{t:"L'appel d'une cliente",n:"Une cliente",r:"au téléphone",i:"Hugo décroche pour le Salon Camille.",f:["Couleur samedi, 14 h","Deux heures bloquées","Message la veille"],q:[.72,.78,.88]}
},cle="matin",rep=$("replique"),gens=$("gens"),ICO_J='<path d="M8 5v14l11-7z"/>',ICO_P='<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>';
$("onglets").innerHTML=Object.keys(ECH).map(function(k){return '<button type="button" role="tab" data-ech="'+k+'">'+esc(ECH[k].t)+"</button>";}).join("");
$("barres").innerHTML=new Array(34).join("<i></i>");var barres=$("barres").children;
$("faits").innerHTML="";
function mmss(t){t=Math.round(t);return Math.floor(t/60)+":"+("0"+t%60).slice(-2);}
function repos(){
  rep.innerHTML='<span class="invite">'+insec(ECH[cle].i)+"</span>";gens.className="gens";
  gens.querySelectorAll(".pers").forEach(function(p){p.classList.remove("muet");});
  $("faits").querySelectorAll("li").forEach(function(l){l.classList.remove("la");});$("temps").textContent=mmss(V[cle].duration);$("avanceFil").style.transform="scaleX(0)";$("avance").setAttribute("aria-valuenow",0);
}
function choisir(k){
  AlmaVoix.arreter();cle=k;var e=ECH[k];
  $("onglets").querySelectorAll("button").forEach(function(b){var on=b.dataset.ech===k;b.classList.toggle("on",on);b.setAttribute("aria-selected",on);});
  $("nomClient").textContent=e.n;$("roleClient").textContent=e.r;$("rondClient").textContent=e.n==="Une cliente"?"C":e.n[0];
  $("nomAgent").textContent=V[k].lines.filter(function(l){return l.who==="agent";})&&(k==="matin"||k==="devis"?"Alma":"Hugo");$("rondAgent").textContent=$("nomAgent").textContent[0];
  $("faits").innerHTML=e.f.map(function(x){return "<li>"+esc(x)+"</li>";}).join("");repos();
}
function icone(p){$("jouerIco").innerHTML=p?ICO_P:ICO_J;$("jouer").setAttribute("aria-label",p?"Mettre en pause":"Écouter l'échange");}
function lire(depuis){
  var e=ECH[cle],k=cle,ap=V[k].appel,fils=gens.querySelectorAll(".fil");
  AlmaVoix.jouer(k,{etat:icone,
    ligne:function(l){if(l)rep.innerHTML=AlmaVoix.phrase(l);},mot:function(n){AlmaVoix.allumer(rep,n);},
    niveau:function(n,qui,t){
      var enAppel=!!ap&&t>=ap[0]&&t<ap[1],lt=ap&&V[k].lines.filter(function(l){return l.who==="tiers";})[0];
      gens.classList.toggle("appel",enAppel);gens.classList.toggle("sonne",enAppel&&t<lt.start);
      gens.querySelectorAll(".pers").forEach(function(p){var r=p.dataset.role;p.classList.toggle("muet",enAppel?r==="client":!!qui&&qui!==r);p.querySelector(".rond").style.setProperty("--v",qui===r?n.toFixed(2):0);});
      if(enAppel&&t<lt.start){rep.innerHTML='<span class="invite">'+(t<ap[0]+.1?"":"Hugo appelle le cabinet…")+"</span>";}
      fils[0].setAttribute("class","fil"+(!enAppel&&qui?qui==="agent"?" revient":" va":""));fils[1].setAttribute("class","fil fil-tiers"+(enAppel?qui==="tiers"?" revient":" va":""));
      $("barres").classList.toggle("autre",!!qui&&qui!=="agent");
      for(var i=0;i<barres.length;i++){var d=Math.abs(i-16)/16;barres[i].style.transform="scaleY("+Math.max(.07,n*(1-d*d*.85)*(.55+.45*Math.abs(Math.sin(i*1.9+t*9)))).toFixed(3)+")";}
      var p=t/V[k].duration;$("avanceFil").style.transform="scaleX("+p+")";$("avance").setAttribute("aria-valuenow",Math.round(p*100));if(t)$("temps").textContent=mmss(t);
      [].forEach.call($("faits").children,function(li,i){li.classList.toggle("la",p>=e.q[i]);});
    },
    fin:function(coupe){icone(false);if(coupe)repos();else{gens.className="gens";gens.querySelectorAll(".pers").forEach(function(p){p.classList.remove("muet");});}}
  },depuis);
}
$("onglets").addEventListener("click",function(ev){var b=ev.target.closest("button");if(b){choisir(b.dataset.ech);lire();}});
$("jouer").addEventListener("click",function(){if(AlmaVoix.enCours()===cle)AlmaVoix.bascule();else lire();});
function viser(x){var r=$("avance").getBoundingClientRect(),t=Math.max(0,Math.min(.995,(x-r.left)/r.width))*V[cle].duration;if(AlmaVoix.enCours()===cle)AlmaVoix.aller(t);else lire(t);}
var tire=false;$("avance").addEventListener("pointerdown",function(e){tire=true;this.setPointerCapture(e.pointerId);viser(e.clientX);});
$("avance").addEventListener("pointermove",function(e){if(tire&&AlmaVoix.enCours()===cle)viser(e.clientX);});
["pointerup","pointercancel"].forEach(function(n){$("avance").addEventListener(n,function(){tire=false;});});
$("avance").addEventListener("keydown",function(e){var d={ArrowRight:5,ArrowLeft:-5}[e.key];if(d&&AlmaVoix.enCours()===cle){e.preventDefault();AlmaVoix.aller(Math.max(0,Math.min(V[cle].duration-.1,$("almaAudio").currentTime+d)));}});
choisir("matin");

/* 3 · Ce qu'elle retient d'un métier (les deux derniers demandent un accord) */
var MET={
 restaurant:["Restaurant",["Fermé le lundi","Allergies notées","Service à 19 h","Livraisons le matin","Groupe de plus de 8","Privatisation"]],
 coiffure:["Coiffure",["Couleur : 2 heures","Coupe : 45 minutes","10 minutes entre deux","Clientes habituelles","Remise","Annulation tardive"]],
 artisan:["Artisan",["Fuite : tout de suite","Tarif de pose","Zone de déplacement","Photos avant visite","Envoi d'un devis","Commande de pièces"]],
 immobilier:["Immobilier",["Budget demandé","Financement vérifié","Clés à l'agence","Visites groupées","Offre d'achat","Baisse de prix"]],
 garage:["Garage",["Plaque et kilométrage","Forfait révision","Voiture de prêt","Client prévenu","Devis de réparation","Geste commercial"]],
 boutique:["Boutique en ligne",["Suivi des colis","Délais par pays","Tailles et stocks","Échanges","Remboursement","Code promo"]]
},POS=[[20,14],[80,14],[13,50],[87,50],[21,86],[79,86]],met="restaurant",mt=$("metierTexte");
$("metiers").innerHTML=Object.keys(MET).map(function(k){return '<button type="button" data-met="'+k+'">'+MET[k][0]+"</button>";}).join("");
function metier(k){
  met=k;$("metiers").querySelectorAll("button").forEach(function(b){var on=b.dataset.met===k;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);});
  $("savoirs").innerHTML=MET[k][1].map(function(s,i){return '<span class="'+(i>3?"accord":"")+'" style="--i:'+i+";--x:"+POS[i][0]+"%;--y:"+POS[i][1]+'%">'+insec(s)+(i>3?" : vous décidez".replace(" :","\u00a0:"):"")+"</span>";}).join("");
  var L=$("liens"),w=L.clientWidth,h=L.clientHeight;L.innerHTML=POS.map(function(p,i){var x=p[0]/100*w,y=p[1]/100*h;return '<path pathLength="1" style="--i:'+i+'" d="M'+w/2+" "+h/2+"Q"+(w/2+x)/2+" "+y+" "+x+" "+y+'"/>';}).join("");
}
function direMetier(){
  var k="m_"+met;if(AlmaVoix.enCours()===k){AlmaVoix.arreter();return;}
  AlmaVoix.jouer(k,{ligne:function(l){if(l)mt.innerHTML=AlmaVoix.phrase(l);},mot:function(n){AlmaVoix.allumer(mt,n);},niveau:function(n){$("noyau").style.setProperty("--v",n.toFixed(2));},fin:function(c){if(c)invite();}});
}
function invite(){mt.innerHTML='<span class="invite" style="color:var(--muted)">Touchez Alma pour l\'entendre en parler</span>';}
$("metiers").addEventListener("click",function(e){var b=e.target.closest("button");if(b){AlmaVoix.arreter();metier(b.dataset.met);direMetier();}});
$("noyau").addEventListener("click",direMetier);invite();metier(met);
var rt,larg=innerWidth;addEventListener("resize",function(){if(innerWidth===larg)return;larg=innerWidth;clearTimeout(rt);rt=setTimeout(function(){metier(met);},200);});

/* 4 · Demandes qui défilent, pictogrammes */
var T1=["Appelle le garage pour ma camionnette","Envoie la facture de monsieur Roux","Rappelle-moi l'anniversaire de Sofia","Qui vient demain matin ?","Demande un délai au fournisseur","Réserve une salle pour mardi","Relance les devis de la semaine"],
 T2=["Annule mon rendez-vous de 16 h","Trouve un remplaçant pour samedi","Préviens la cliente que j'ai du retard","Résume mes appels de la journée","Prends rendez-vous chez le comptable","Prépare un message pour les clients","Commande les mêmes pièces"];
[[T1,"defile1"],[T2,"defile2"]].forEach(function(x){var h=function(c){return x[0].map(function(s){return "<span"+c+">"+insec(s)+"</span>";}).join("");};$(x[1]).innerHTML=h("")+h(' aria-hidden="true"')+h(' aria-hidden="true"')+h(' aria-hidden="true"');});
var P={tel:'<g class="anim-tel"><path d="M9 6h5l2.5 7-3.5 2.6a20 20 0 0 0 9.4 9.4L25 21.5l7 2.5v5a3.4 3.4 0 0 1-3.7 3.4A27 27 0 0 1 5.6 9.7 3.4 3.4 0 0 1 9 6z"/></g>',
 doc:'<path d="M9 4h15l6 6v24H9z"/><path class="anim-ligne" d="M14 16h12"/><path class="anim-ligne" d="M14 22h12"/><path class="anim-ligne" d="M14 28h8"/>',
 cal:'<rect x="5" y="8" width="28" height="25" rx="4"/><path d="M5 16h28M13 4v7M25 4v7"/><path class="anim-ok" d="M13.5 24l4 4 7.5-7.5"/>'};
document.querySelectorAll(".picto").forEach(function(e){e.innerHTML='<svg viewBox="0 0 38 38" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[e.dataset.p]+"</svg>";});

/* 5 · Calcul du temps */
var aff=22,anim=0;
function calcul(){
  var a=+$("cTaches").value,b=+$("cMin").value,h=a*b*22/60,vise=Math.round(h),j=Math.round(h/7*2)/2;
  $("oTaches").textContent=a;$("oMin").textContent=b;
  ["cTaches","cMin"].forEach(function(i){var e=$(i);e.style.setProperty("--p",(e.value-e.min)/(e.max-e.min)*100+"%");});
  $("gainU").textContent=vise>1?"heures par mois":"heure par mois";$("gainJ").textContent=j>=1?"Soit environ "+String(j).replace(".",",")+(j>=2?" journées":" journée")+" de sept heures.":"Soit moins d'une journée de sept heures.";
  cancelAnimationFrame(anim);(function pas(){aff+=calme?vise-aff:(vise-aff)*.18;if(Math.abs(vise-aff)<.5)aff=vise;$("gainH").textContent=Math.round(aff);if(aff!==vise)anim=requestAnimationFrame(pas);})();
}
$("cTaches").addEventListener("input",calcul);$("cMin").addEventListener("input",calcul);calcul();
new IntersectionObserver(function(e,o){if(e[0].isIntersecting){o.disconnect();if(!calme){aff=0;calcul();}}},{threshold:.4}).observe($("gainH"));

/* 6 · La ligne des étapes suit le défilement */
function ligne(){var r=$("etapes").getBoundingClientRect(),p=(innerHeight*.82-r.top)/(innerHeight*.45);$("etapes").style.setProperty("--t",calme?1:Math.max(0,Math.min(1,p)).toFixed(3));}
addEventListener("scroll",ligne,{passive:true});ligne();
})();
