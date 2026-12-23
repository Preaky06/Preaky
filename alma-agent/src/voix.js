/* Lecteur unique : une seule voix à la fois sur toute la page.
   AlmaVoix.jouer(nom, {ligne, mot, niveau, etat, fin}) */
var AlmaVoix=(function(){
"use strict";
var V=__VOIX__;
var a=document.getElementById("almaAudio"),cours=null,boucle=0;
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}
function appelle(f){if(cours&&cours.o[f])cours.o[f].apply(null,[].slice.call(arguments,1));}
function pas(){
  cancelAnimationFrame(boucle);if(!cours)return;
  var v=V[cours.nom],t=a.currentTime,x=t*20,i=Math.floor(x),e=v.env,n=a.paused?0:((+e[i]||0)*(1-x+i)+(+e[i+1]||0)*(x-i))/9;
  var k=-1;v.lines.forEach(function(l,j){if(t>=l.start-.05)k=j;});
  var l=v.lines[k],parle=!!l&&t<=l.end+.1;
  if(k!==cours.k){cours.k=k;cours.m=-1;appelle("ligne",l,k);}
  if(l){var m=0;while(m<l.words.length&&l.words[m]<=t+.04)m++;if(m!==cours.m){cours.m=m;appelle("mot",m);}}
  appelle("niveau",n,parle?l.who:"",t,v);
  if(!a.paused)boucle=requestAnimationFrame(pas);
}
function finir(coupe){if(!cours)return;var c=cours;cours=null;cancelAnimationFrame(boucle);if(c.o.niveau)c.o.niveau(0,"",coupe?0:V[c.nom].duration,V[c.nom]);if(c.o.fin)c.o.fin(coupe);}
a.addEventListener("ended",function(){finir(false);});
a.addEventListener("seeked",pas);
a.addEventListener("play",function(){appelle("etat",true);pas();});
a.addEventListener("pause",function(){if(!a.ended){appelle("etat",false);pas();}});
return {V:V,esc:esc,
  jouer:function(nom,o,depuis){
    if(cours){finir(true);a.pause();}
    a.src=V[nom].src;cours={nom:nom,o:o||{},k:-2,m:-1};
    if(depuis)a.addEventListener("loadedmetadata",function(){a.currentTime=depuis;},{once:true});
    var p=a.play();if(p)p.catch(function(e){if(e.name!=="AbortError")finir(true);});
  },
  bascule:function(){if(a.paused)a.play();else a.pause();},
  aller:function(t){a.currentTime=t;},
  arreter:function(){if(cours){finir(true);a.pause();}},
  enCours:function(){return cours&&cours.nom;},
  phrase:function(l){return "<span>"+l.text.split(" ").map(function(w){return '<span class="w">'+esc(w)+"</span>";}).join(" ").replace(/ (<span class="w">[?!:»])/g,"\u00a0$1")+"</span>";},
  allumer:function(el,n){var w=el.querySelectorAll(".w");for(var i=0;i<w.length;i++)w[i].classList.toggle("dit",i<n);}
};
})();

/* Sphère vocale : trois membranes qui gonflent avec la voix */
function AlmaSphere(canvas,couleurs){
  var c=canvas.getContext("2d"),calme=matchMedia("(prefers-reduced-motion: reduce)").matches,n=0,cible=0,vu=false,T=Math.random()*50,avant=0;
  function trace(t){
    var d=Math.min(2,devicePixelRatio||1),L=canvas.clientWidth;if(!L)return;
    if(canvas.width!==Math.round(L*d))canvas.width=canvas.height=Math.round(L*d);
    var W=canvas.width,R=W*.33;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,W);c.translate(W/2,W/2);
    for(var k=0;k<3;k++){
      c.beginPath();
      for(var i=0;i<=120;i++){
        var q=i/120*Math.PI*2,b=.022+n*.085,r=R*(1-k*.05+n*.07)+R*b*(Math.sin(q*3+t*(1.1+k*.4)+k*2)+.7*Math.sin(q*5-t*(1.6-k*.3)+k)+.4*Math.sin(q*2+t*.7*(k+1)));
        c[i?"lineTo":"moveTo"](Math.cos(q)*r,Math.sin(q)*r);
      }
      c.closePath();
      var g=c.createLinearGradient(-R,-R,R*Math.cos(t*.3),R);g.addColorStop(0,couleurs[k][0]);g.addColorStop(1,couleurs[k][1]);c.fillStyle=g;c.globalAlpha=k===2?1:.42;c.fill();
    }
    c.globalAlpha=1;
  }
  function pas(ts){if(!vu)return;var dt=Math.min(.05,(ts-avant)/1000);avant=ts;n+=(cible-n)*.22;T+=dt*(1+n*2.4);trace(T);requestAnimationFrame(pas);}
  new IntersectionObserver(function(e){var v=e[e.length-1].isIntersecting;if(v&&!vu){vu=true;avant=performance.now();if(calme)trace(T);else requestAnimationFrame(pas);}else if(!v)vu=false;}).observe(canvas);
  return function(x){cible=x;};
}
var ALMA_BLEUS=[["#2447f9","#7c5cff"],["#4f7cff","#5a3df0"],["#2f56ff","#6a48f5"]];
