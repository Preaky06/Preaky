// Interface : accueil, HUD, sac à dos (le dessin en morceaux), carte, bus, menus.
import { PIECES, drawing } from './pieces.js';
import { BUS_STOPS } from './layout.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = PIECES.length;

export const SECRETS = [
  { id: 'bell', name: 'La cloche du bois', hint: 'Sonne la cloche à la porte de la chapelle.' },
  { id: 'wish', name: 'Un vœu', hint: 'Fais un vœu à la fontaine de la place.' },
  { id: 'scope', name: "Vue d'en haut", hint: 'Regarde dans la longue-vue du belvédère.' },
  { id: 'goal', name: 'But !', hint: 'Marque un but au stade.' },
  { id: 'pet', name: 'Bonne chienne', hint: 'Caresse Biscotte.' },
  { id: 'duck', name: 'Coin-coin', hint: 'Va saluer les canards au bout du ponton.' },
  { id: 'tv', name: 'Dessin animé', hint: 'Allume la télé du salon, chez toi.' },
  { id: 'horn', name: 'Tchou-tchou', hint: 'Fais klaxonner la locomotive à la gare.' },
  { id: 'wash', name: 'Tout propre', hint: 'Traverse les rouleaux du lavage, à la station-service.' },
  { id: 'crepe', name: 'Crêpe au sucre', hint: 'Goûte une crêpe aux Arcades.' },
  { id: 'swim', name: 'Plouf', hint: 'Va te baigner dans le lac des Saules.' },
];

export const plural = (n, one, many) => (n > 1 ? many : one);

export class UI {
  constructor(state) {
    this.state = state;
    this.el = {
      loading: $('loading'), loadBar: $('loadBar'), loadText: $('loadText'),
      title: $('title'), play: $('play'), titleBag: $('titleBag'), titleHelp: $('titleHelp'), titleCount: $('titleCount'), titleSound: $('titleSound'),
      hud: $('hud'), zone: $('zoneName'), minimap: $('minimap'), hMap: $('hMap'), hBag: $('hBag'), hPause: $('hPause'), hudCount: $('hudCount'),
      banner: $('banner'), prompt: $('prompt'), promptText: $('promptText'), toasts: $('toasts'), hint: $('hint'),
      touch: $('touch'), joy: $('joy'), knob: $('knob'), tJump: $('tJump'), tAct: $('tAct'),
      scope: $('scope'), fade: $('fade'),
      bag: $('bag'), bagGrid: $('bagGrid'), bagDetail: $('bagDetail'), bagCount: $('bagCount'), bagBar: $('bagBar'), secCount: $('secCount'), secChips: $('secChips'), secHint: $('secHint'),
      map: $('map'), bigmap: $('bigmap'), help: $('help'), pause: $('pause'), done: $('done'), confetti: $('confetti'),
      bus: $('bus'), busList: $('busList'),
      pMusic: $('pMusic'), pSfx: $('pSfx'), pConfirm: $('pConfirm'),
    };
    this.openModal = null;
    this.sel = null;
    this.newOnes = new Set();
    this.bannerTimer = 0;
    for (const m of [this.el.bag, this.el.map, this.el.help, this.el.pause, this.el.done, this.el.bus]) {
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-close]')) this.close();
      });
    }
    this.el.bagGrid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (!b) return;
      this.sel = b.dataset.id;
      this.newOnes.delete(this.sel);
      this.renderBag();
    });
    this.el.busList.addEventListener('click', (e) => {
      const b = e.target.closest('[data-stop]');
      if (!b || b.disabled) return;
      this.onBus?.(b.dataset.stop);
    });
  }
  get art() {
    return drawing();
  }
  progress(f, text) {
    this.el.loadBar.style.width = Math.round(f * 100) + '%';
    if (text) this.el.loadText.textContent = text + '…';
  }
  hideLoading() {
    this.el.loading.classList.add('out');
    setTimeout(() => (this.el.loading.hidden = true), 700);
  }
  count() {
    return PIECES.filter((d) => this.state.pieces[d.id]).length;
  }
  refreshCounts() {
    const n = this.count();
    this.el.titleCount.textContent = `${n}/${N}`;
    this.el.hudCount.textContent = String(n);
    this.el.play.textContent = n > 0 || this.state.pos ? 'Continuer' : 'Jouer';
  }
  setSoundIcons() {
    const on = this.state.music;
    this.el.titleSound.classList.toggle('off', !on);
    this.el.titleSound.setAttribute('aria-label', on ? 'Couper la musique' : 'Remettre la musique');
    this.el.pMusic.textContent = `Musique : ${on ? 'oui' : 'non'}`;
    this.el.pSfx.textContent = `Bruitages : ${this.state.sfx ? 'oui' : 'non'}`;
  }

  // ---------- Sac à dos : le dessin à reconstituer ----------
  renderBag() {
    const n = this.count();
    const all = n === N;
    this.el.bagCount.textContent = String(n);
    $('bagWord').textContent = plural(n, 'morceau', 'morceaux');
    this.el.bagBar.style.width = (n / N) * 100 + '%';
    const art = this.art;
    const byTile = [];
    for (const d of PIECES) byTile[d.tile] = d;
    this.el.bagGrid.classList.toggle('whole', all);
    this.el.bagGrid.innerHTML = all
      ? `<img class="art" src="${art.full}" alt="Le vieux dessin de Mirabelle, reconstitué : une croix rouge au pied du Vieux Chêne">`
      : byTile.map((d) => {
      const got = this.state.pieces[d.id];
      const num = PIECES.indexOf(d) + 1;
      const cls = ['slot', got ? 'got' : '', this.sel === d.id ? 'sel' : '', got && this.newOnes.has(d.id) ? 'new' : ''].join(' ');
      const label = got ? `Morceau ${num}, trouvé : ${esc(d.zone)}` : `Morceau ${num}, pas encore trouvé`;
      return `<button type="button" class="${cls}" data-id="${d.id}" aria-label="${label}">${got ? `<img src="${art.urls[d.tile]}" alt="">` : '<span class="q">?</span>'}</button>`;
    }).join('');
    let html;
    if (all) {
      html = '<h3>Le dessin est complet !</h3>'
        + (this.state.dug
          ? '<p>Tu as déterré le trésor de Mirabelle. Le coffre ouvert t\'attend toujours au pied du Vieux Chêne.</p>'
          : '<p>La croix rouge est au pied du Vieux Chêne, au cœur de la Grande Forêt. Va creuser là-bas !</p><p class="where">Indice : suis le chemin pointillé rouge sur la carte.</p>');
    } else {
      const d = PIECES.find((x) => x.id === this.sel) || PIECES.find((x) => !this.state.pieces[x.id]) || PIECES[0];
      const got = this.state.pieces[d.id];
      const num = PIECES.indexOf(d) + 1;
      html = got
        ? `<div class="pic"><img src="${art.urls[d.tile]}" alt=""></div><h3>Morceau ${num}</h3><p>Un bout du vieux dessin de la ville.</p><p class="where">Trouvé : ${esc(d.zone)}</p>`
        : `<div class="pic locked">?</div><h3>Morceau ${num}</h3><p>Pas encore trouvé.</p><p class="where">Indice : ${esc(d.hint)}</p>`;
    }
    this.el.bagDetail.innerHTML = html;
    const sc = SECRETS.filter((s) => this.state.secrets[s.id]).length;
    this.el.secCount.textContent = `${sc}/${SECRETS.length}`;
    this.el.secChips.innerHTML = SECRETS.map((s) => `<span class="chip ${this.state.secrets[s.id] ? 'got' : ''}">${this.state.secrets[s.id] ? esc(s.name) : '?'}</span>`).join('');
    const next = SECRETS.find((s) => !this.state.secrets[s.id]);
    this.el.secHint.textContent = next ? `Indice : ${next.hint}` : 'Tous les petits secrets sont découverts !';
  }

  // ---------- Bus ----------
  renderBus(here) {
    this.el.busList.innerHTML = BUS_STOPS.map((s) => {
      const known = this.state.visited[s.zone];
      const cur = s.id === here;
      const lab = cur ? 'Tu es ici' : known ? 'Y aller' : 'Pas encore visité';
      return `<li><button type="button" class="stop ${cur ? 'here' : ''}" data-stop="${s.id}" ${cur || !known ? 'disabled' : ''}><b>${esc(s.name)}</b><span>${lab}</span></button></li>`;
    }).join('');
  }

  // ---------- Fenêtres ----------
  show(name) {
    if (this.openModal) this.el[this.openModal].hidden = true;
    this.openModal = name;
    if (name === 'bag') this.renderBag();
    this.el[name].hidden = false;
    const f = this.el[name].querySelector('.x, .btn');
    f?.focus({ preventScroll: true });
    this.onModal?.(name);
  }
  close() {
    if (!this.openModal) return;
    const was = this.openModal;
    this.el[was].hidden = true;
    this.openModal = null;
    if (was === 'pause') this.el.pConfirm.hidden = true;
    this.onClose?.(was);
  }

  // ---------- HUD ----------
  zone(name, sub) {
    this.el.zone.textContent = name;
    this.el.banner.innerHTML = esc(name) + (sub ? `<small>${esc(sub)}</small>` : '');
    this.el.banner.classList.add('on');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.el.banner.classList.remove('on'), 2600);
  }
  prompt(text, isTouch) {
    if (!text) {
      this.el.prompt.hidden = true;
      this.el.tAct.hidden = true;
      return;
    }
    if (isTouch) {
      this.el.tAct.hidden = false;
      if (this.el.tAct.textContent !== text) this.el.tAct.textContent = text;
      this.el.prompt.hidden = true;
    } else {
      if (this.el.promptText.textContent !== text) this.el.promptText.textContent = text;
      this.el.prompt.hidden = false;
    }
  }
  toast(def, n) {
    const t = document.createElement('div');
    t.className = 'toast';
    const left = N - n;
    const sub = left === 0 ? 'Le dessin est complet !' : `${n} sur ${N} · encore ${left} ${plural(left, 'morceau', 'morceaux')}`;
    t.innerHTML = `<img src="${this.art.urls[def.tile]}" alt=""><div><b>Morceau de dessin !</b><span>${esc(def.zone)}</span><br><small>${sub}</small></div>`;
    this._pushToast(t, 3600);
  }
  note(title, text) {
    const t = document.createElement('div');
    t.className = 'toast plain';
    t.innerHTML = `<div><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
    this._pushToast(t, 3000);
  }
  _pushToast(t, ms) {
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 2) this.el.toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, ms);
  }
  setHint(text) {
    this.el.hint.textContent = text;
    this.el.hint.style.opacity = text ? 1 : 0;
  }

  // ---------- Confettis ----------
  confetti() {
    const cv = this.el.confetti;
    const g = cv.getContext('2d');
    cv.width = innerWidth;
    cv.height = innerHeight;
    const cols = ['#f08a24', '#ffd84a', '#2a9d8f', '#ef8fb1', '#7cc443', '#fff6e3'];
    const parts = Array.from({ length: 160 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height, vy: 2 + Math.random() * 3, vx: -1 + Math.random() * 2, r: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)], s: 6 + Math.random() * 6 }));
    let n = 0;
    const tick = () => {
      if (this.el.done.hidden || n++ > 600) { g.clearRect(0, 0, cv.width, cv.height); return; }
      g.clearRect(0, 0, cv.width, cv.height);
      for (const p of parts) {
        p.y += p.vy; p.x += p.vx + Math.sin(p.y * 0.02); p.r += 0.1;
        if (p.y > cv.height + 20) p.y = -20;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
      }
      requestAnimationFrame(tick);
    };
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) tick();
  }
}
