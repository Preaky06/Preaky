// Sons et musique synthétisés en direct (aucun fichier audio).
// La mélodie est une composition originale, jouée par un petit "kalimba".
export class Sound {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.nextNote = 0;
    this.step = 0;
    this.timer = null;
  }
  init() {
    if (this.ctx) {
      this.ctx.resume?.();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    this.master.connect(comp).connect(c.destination);
    this.music = c.createGain();
    this.music.gain.value = this.musicOn ? 0.22 : 0;
    this.music.connect(this.master);
    this.sfx = c.createGain();
    this.sfx.gain.value = this.sfxOn ? 0.7 : 0;
    this.sfx.connect(this.master);
    // bruit blanc partagé
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // vent léger
    const w = c.createBufferSource();
    w.buffer = this.noise;
    w.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 420;
    const wg = c.createGain();
    wg.gain.value = 0.025;
    w.connect(wf).connect(wg).connect(this.sfx);
    w.start();
    this.startMusic();
  }
  setMusic(on) {
    this.musicOn = on;
    if (this.music) this.music.gain.setTargetAtTime(on ? 0.22 : 0, this.ctx.currentTime, 0.2);
  }
  setSfx(on) {
    this.sfxOn = on;
    if (this.sfx) this.sfx.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.05);
  }
  get t() {
    return this.ctx ? this.ctx.currentTime : 0;
  }
  midi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
  }
  // note de kalimba
  pluck(freq, when, vol = 0.3, dur = 0.9, out = this.music, type = 'triangle') {
    const c = this.ctx;
    const o = c.createOscillator(), o2 = c.createOscillator();
    const g = c.createGain(), g2 = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    o2.type = 'sine';
    o2.frequency.value = freq * 4.02;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    g2.gain.setValueAtTime(vol * 0.25, when);
    g2.gain.exponentialRampToValueAtTime(0.0005, when + 0.12);
    o.connect(g).connect(out);
    o2.connect(g2).connect(out);
    o.start(when);
    o2.start(when);
    o.stop(when + dur + 0.05);
    o2.stop(when + 0.2);
  }
  tone(freq, when, dur, vol, type = 'sine', out = this.sfx, slideTo = null) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, when + dur);
    o.connect(g).connect(out);
    o.start(when);
    o.stop(when + dur + 0.05);
  }
  hiss(when, dur, vol, f = 2000, type = 'bandpass', q = 1, out = this.sfx, pan = 0) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0005, when + dur);
    let node = s.connect(fl).connect(g);
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(out);
    s.start(when, Math.random() * 0.5);
    s.stop(when + dur + 0.05);
  }

  // ---------- Musique ----------
  startMusic() {
    if (this.timer) return;
    this.nextNote = this.ctx.currentTime + 0.3;
    this.timer = setInterval(() => this.schedule(), 40);
  }
  schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const spb = 60 / 98 / 2; // croches à 98 bpm
    // 16 mesures de 8 croches. null = silence.
    const A = [
      [64, 67, 69, 67, 64, null, 62, 60], [62, null, 64, 67, 69, null, 67, null],
      [65, 64, 65, 69, 67, null, 64, 62], [62, null, 59, 62, 67, null, null, null],
      [72, null, 69, 67, 64, 67, 69, null], [69, 67, 64, null, 60, 62, 64, null],
      [65, null, 69, 72, 71, null, 67, 65], [64, 62, 60, null, 60, null, null, null],
    ];
    const B = [
      [null, 67, null, 72, null, 67, null, 64], [null, 64, null, 69, null, 64, null, 60],
      [null, 65, null, 69, null, 72, null, 69], [null, 67, null, 71, null, 74, null, 71],
      [null, 67, null, 72, null, 76, null, 72], [null, 64, null, 69, null, 72, null, 76],
      [74, null, 72, null, 69, null, 71, null], [72, null, null, null, 67, null, null, null],
    ];
    const chords = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]];
    while (this.nextNote < c.currentTime + 0.25) {
      const s = this.step % 128;
      const bar = Math.floor(s / 8), beat = s % 8;
      const sec = bar < 8 ? A : B;
      const n = sec[bar % 8][beat];
      const t = this.nextNote;
      if (n != null) this.pluck(this.midi(n), t, 0.24, 0.8);
      const ch = chords[bar % 4];
      if (beat === 0 || beat === 4) this.pluck(this.midi(ch[0] - 12 * (beat === 4 ? 0 : 0)), t, 0.32, 1.1, this.music, 'sine');
      if (beat === 2 || beat === 6) {
        this.pluck(this.midi(ch[1]), t, 0.08, 0.6);
        this.pluck(this.midi(ch[2]), t + 0.01, 0.08, 0.6);
      }
      if (beat % 2 === 1) this.hiss(t, 0.05, 0.04, 7000, 'highpass', 0.7, this.music);
      if (beat === 0 && bar % 2 === 0) this.tone(70, t, 0.18, 0.18, 'sine', this.music, 40);
      this.nextNote += spb;
      this.step++;
    }
  }

  // ---------- Effets ----------
  pickup() {
    if (!this.ctx) return;
    const t = this.t;
    [72, 76, 79, 84, 88].forEach((n, i) => this.pluck(this.midi(n), t + i * 0.07, 0.3, 0.7, this.sfx));
    this.tone(this.midi(96), t + 0.35, 0.6, 0.05, 'sine');
  }
  fanfare() {
    if (!this.ctx) return;
    const t = this.t;
    [[60, 0], [64, 0.12], [67, 0.24], [72, 0.36], [67, 0.6], [72, 0.72], [76, 0.84], [79, 1.1], [84, 1.4]].forEach(([n, d]) => {
      this.pluck(this.midi(n), t + d, 0.32, 1.2, this.sfx);
      this.pluck(this.midi(n - 12), t + d, 0.12, 1.0, this.sfx, 'sine');
    });
  }
  jump() {
    if (!this.ctx) return;
    this.tone(260, this.t, 0.16, 0.12, 'triangle', this.sfx, 520);
  }
  land() {
    if (!this.ctx) return;
    this.hiss(this.t, 0.1, 0.2, 380, 'lowpass', 0.8);
  }
  stepSound(kind, alt) {
    if (!this.ctx) return;
    const f = { grass: 1500, road: 3200, wood: 900, water: 1100, stone: 2600 }[kind] || 1500;
    const v = kind === 'water' ? 0.16 : kind === 'grass' ? 0.07 : 0.09;
    this.hiss(this.t, kind === 'water' ? 0.14 : 0.05, v, f * (alt ? 1.15 : 0.9), 'bandpass', kind === 'wood' ? 4 : 1.2);
  }
  blip(base) {
    if (!this.ctx) return;
    this.tone(base * (0.9 + Math.random() * 0.35), this.t, 0.06, 0.05, 'square');
  }
  click() {
    if (!this.ctx) return;
    this.tone(900, this.t, 0.05, 0.06, 'sine', this.sfx, 1300);
  }
  bell() {
    if (!this.ctx) return;
    const t = this.t;
    for (const [m, v] of [[1, 0.3], [2.0, 0.16], [2.42, 0.12], [3.0, 0.08], [4.16, 0.06]]) this.tone(196 * m, t, 4.5, v, 'sine');
    for (const [m, v] of [[1, 0.2], [2.0, 0.1], [2.42, 0.08]]) this.tone(147 * m, t + 1.2, 4, v, 'sine');
  }
  quack() {
    if (!this.ctx) return;
    const t = this.t;
    for (let i = 0; i < 2; i++) {
      const c = this.ctx;
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(420, t + i * 0.2);
      o.frequency.exponentialRampToValueAtTime(300, t + i * 0.2 + 0.14);
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1300, t + i * 0.2);
      f.frequency.exponentialRampToValueAtTime(700, t + i * 0.2 + 0.14);
      f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t + i * 0.2);
      g.gain.linearRampToValueAtTime(0.25, t + i * 0.2 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, t + i * 0.2 + 0.16);
      o.connect(f).connect(g).connect(this.sfx);
      o.start(t + i * 0.2);
      o.stop(t + i * 0.2 + 0.2);
    }
  }
  bark() {
    if (!this.ctx) return;
    const t = this.t;
    for (let i = 0; i < 2; i++) {
      this.tone(520, t + i * 0.18, 0.09, 0.14, 'square', this.sfx, 300);
      this.hiss(t + i * 0.18, 0.08, 0.12, 900, 'bandpass', 2);
    }
  }
  kick() {
    if (!this.ctx) return;
    this.tone(160, this.t, 0.12, 0.3, 'sine', this.sfx, 60);
    this.hiss(this.t, 0.06, 0.15, 1800, 'bandpass', 1);
  }
  cheer() {
    if (!this.ctx) return;
    const t = this.t;
    this.hiss(t, 2.2, 0.3, 1100, 'bandpass', 0.5);
    for (let i = 0; i < 6; i++) this.tone(2800, t + i * 0.09, 0.08, 0.08, 'sine', this.sfx, 2500);
  }
  sparkle() {
    if (!this.ctx) return;
    const t = this.t;
    for (let i = 0; i < 8; i++) this.tone(this.midi(84 + ((i * 5) % 12)), t + i * 0.06, 0.3, 0.06, 'sine');
  }
  door(open) {
    if (!this.ctx) return;
    this.hiss(this.t, 0.28, 0.06, open ? 700 : 500, 'bandpass', 1.4);
    this.tone(open ? 170 : 140, this.t, 0.14, 0.04, 'triangle', this.sfx, open ? 210 : 110);
  }
  horn() {
    if (!this.ctx) return;
    const t = this.t;
    for (const [d, len] of [[0, 0.45], [0.55, 1.1]])
      for (const f of [311, 392, 466]) this.tone(f, t + d, len, 0.05, 'sawtooth', this.sfx);
  }
  dig() {
    if (!this.ctx) return;
    this.hiss(this.t, 0.22, 0.22, 420, 'lowpass', 0.7);
    this.tone(95, this.t, 0.12, 0.12, 'sine', this.sfx, 60);
  }
  bus() {
    if (!this.ctx) return;
    const t = this.t;
    this.tone(62, t, 1.3, 0.14, 'sawtooth', this.sfx, 120);
    this.hiss(t, 1.2, 0.06, 300, 'lowpass', 0.6);
    this.tone(880, t + 0.05, 0.12, 0.05, 'sine');
    this.tone(660, t + 0.2, 0.16, 0.05, 'sine');
  }
  splash() {
    if (!this.ctx) return;
    this.hiss(this.t, 0.35, 0.25, 900, 'lowpass', 0.6);
  }
  chirp() {
    if (!this.ctx || !this.sfxOn) return;
    const t = this.t, n = 2 + Math.floor(Math.random() * 3);
    const base = 2400 + Math.random() * 1600;
    const pan = Math.random() * 1.6 - 0.8;
    const c = this.ctx;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(base, t + i * 0.13);
      o.frequency.exponentialRampToValueAtTime(base * 1.4, t + i * 0.13 + 0.07);
      g.gain.setValueAtTime(0.0001, t + i * 0.13);
      g.gain.linearRampToValueAtTime(0.03, t + i * 0.13 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0003, t + i * 0.13 + 0.09);
      let node = o.connect(g);
      if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
      node.connect(this.sfx);
      o.start(t + i * 0.13);
      o.stop(t + i * 0.13 + 0.12);
    }
  }
}
