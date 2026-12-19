// Interface : accueil, HUD, sac à dos, dialogues, carte, menus.
import { ITEMS } from './items.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SECRETS = [
  { id: 'bell', name: 'La cloche du bois', hint: 'Sonne la cloche à la porte de la chapelle.' },
  { id: 'wish', name: 'Un vœu', hint: 'Fais un vœu à la fontaine de la place.' },
  { id: 'scope', name: "Vue d'en haut", hint: 'Regarde dans la longue-vue du belvédère.' },
  { id: 'goal', name: 'But !', hint: 'Marque un but au stade.' },
  { id: 'pet', name: 'Bonne chienne', hint: 'Caresse Biscotte.' },
  { id: 'duck', name: 'Coin-coin', hint: 'Va saluer les canards au bout du ponton.' },
];

export class UI {
  constructor(state) {
    this.state = state;
    this.thumbs = {};
    this.el = {
      loading: $('loading'), loadBar: $('loadBar'), loadText: $('loadText'),
      title: $('title'), play: $('play'), titleBag: $('titleBag'), titleHelp: $('titleHelp'), titleCount: $('titleCount'), titleSound: $('titleSound'),
      hud: $('hud'), zone: $('zoneName'), minimap: $('minimap'), hMap: $('hMap'), hBag: $('hBag'), hPause: $('hPause'), hudCount: $('hudCount'),
      banner: $('banner'), prompt: $('prompt'), promptText: $('promptText'), toasts: $('toasts'), hint: $('hint'),
      touch: $('touch'), joy: $('joy'), knob: $('knob'), tJump: $('tJump'), tAct: $('tAct'),
      dialog: $('dialog'), dlgWho: $('dlgWho'), dlgText: $('dlgText'),
      scope: $('scope'), fade: $('fade'),
      bag: $('bag'), bagGrid: $('bagGrid'), bagDetail: $('bagDetail'), bagCount: $('bagCount'), bagBar: $('bagBar'), secCount: $('secCount'), secChips: $('secChips'), secHint: $('secHint'),
      map: $('map'), bigmap: $('bigmap'), help: $('help'), pause: $('pause'), done: $('done'), confetti: $('confetti'),
      pMusic: $('pMusic'), pSfx: $('pSfx'), pConfirm: $('pConfirm'),
    };
    this.openModal = null;
    this.sel = null;
    this.newOnes = new Set();
    this.bannerTimer = 0;
    for (const m of [this.el.bag, this.el.map, this.el.help, this.el.pause, this.el.done]) {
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
    return ITEMS.filter((d) => this.state.found[d.id]).length;
  }
  refreshCounts() {
    const n = this.count();
    this.el.titleCount.textContent = `${n}/16`;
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

  // ---------- Sac à dos ----------
  renderBag() {
    const n = this.count();
    this.el.bagCount.textContent = String(n);
    document.getElementById('bagWord').textContent = n > 1 ? 'trésors' : 'trésor';
    this.el.bagBar.style.width = (n / 16) * 100 + '%';
    this.el.bagGrid.innerHTML = ITEMS.map((d, i) => {
      const got = this.state.found[d.id];
      const cls = ['slot', got ? 'got' : '', this.sel === d.id ? 'sel' : '', got && this.newOnes.has(d.id) ? 'new' : ''].join(' ');
      const label = got ? esc(d.name) : `Trésor ${i + 1}, pas encore trouvé`;
      return `<button type="button" class="${cls}" data-id="${d.id}" aria-label="${label}">${got && this.thumbs[d.id] ? `<img src="${this.thumbs[d.id]}" alt="">` : got ? `<span class="q">★</span>` : '<span class="q">?</span>'}</button>`;
    }).join('');
    const d = ITEMS.find((x) => x.id === this.sel) || ITEMS.find((x) => this.state.found[x.id]) || ITEMS[0];
    const got = this.state.found[d.id];
    const idx = ITEMS.indexOf(d) + 1;
    this.el.bagDetail.innerHTML = got
      ? `<div class="pic">${this.thumbs[d.id] ? `<img src="${this.thumbs[d.id]}" alt="">` : ''}</div><h3>${esc(d.name)}</h3><p>${esc(d.desc)}</p><p class="where">Trouvé : ${esc(d.zone)}</p>`
      : `<div class="pic locked">?</div><h3>Trésor ${idx}</h3><p>Pas encore trouvé.</p><p class="where">Indice : ${esc(d.hint)}</p>`;
    const sc = SECRETS.filter((s) => this.state.secrets[s.id]).length;
    this.el.secCount.textContent = `${sc}/${SECRETS.length}`;
    this.el.secChips.innerHTML = SECRETS.map((s) => `<span class="chip ${this.state.secrets[s.id] ? 'got' : ''}">${this.state.secrets[s.id] ? esc(s.name) : '?'}</span>`).join('');
    const next = SECRETS.find((s) => !this.state.secrets[s.id]);
    this.el.secHint.textContent = next ? `Indice : ${next.hint}` : 'Tous les petits secrets sont découverts !';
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
      this.el.tAct.textContent = text;
      this.el.prompt.hidden = true;
    } else {
      this.el.promptText.textContent = text;
      this.el.prompt.hidden = false;
    }
  }
  toast(def, n) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `${this.thumbs[def.id] ? `<img src="${this.thumbs[def.id]}" alt="">` : '<span></span>'}<div><b>Trésor trouvé !</b><span>${esc(def.name)}</span><br><small>${n} sur 16 dans ton sac</small></div>`;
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

  // ---------- Dialogue ----------
  say(who, text) {
    this.el.dialog.hidden = false;
    this.el.dlgWho.textContent = who;
    this.el.dlgText.textContent = '';
    this._full = text;
    this._shown = 0;
  }
  typing(dt, blip) {
    if (this.el.dialog.hidden || this._shown >= this._full.length) return false;
    const before = Math.floor(this._shown);
    this._shown = Math.min(this._full.length, this._shown + dt * 55);
    const now = Math.floor(this._shown);
    if (now !== before) {
      this.el.dlgText.textContent = this._full.slice(0, now);
      if (now % 3 === 0 && /\S/.test(this._full[now - 1])) blip?.();
    }
    return true;
  }
  finishTyping() {
    if (this._shown < this._full.length) {
      this._shown = this._full.length;
      this.el.dlgText.textContent = this._full;
      return true;
    }
    return false;
  }
  hideDialog() {
    this.el.dialog.hidden = true;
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
