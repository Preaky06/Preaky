// Clavier (ZQSD / WASD / flèches), souris, écran tactile et manette.
export class Input {
  constructor(canvas, ui) {
    this.keys = new Set();
    this.move = { x: 0, y: 0 };
    this.run = false;
    this.jump = false;
    this.act = false;
    this.camDX = 0;
    this.camDY = 0;
    this.zoom = 0;
    this.lastCam = -10;
    this.enabled = false;
    this.touch = { id: null, x: 0, y: 0 };
    this.camPtr = new Map();
    this.onKey = null;
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (!e.repeat) {
        if (e.code === 'Space') this.jump = true;
        if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'NumpadEnter') this.act = true;
        this.onKey?.(e.code, e);
      }
      this.keys.add(e.code);
      if (this.enabled && /Arrow|Space/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // caméra à la souris / au doigt (glisser sur la scène)
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      this.camPtr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = this.camPtr.get(e.pointerId);
      if (!p) return;
      const k = e.pointerType === 'touch' ? 0.0075 : 0.0055;
      this.camDX -= (e.clientX - p.x) * k;
      this.camDY += (e.clientY - p.y) * k * 0.8;
      p.x = e.clientX;
      p.y = e.clientY;
      this.lastCam = performance.now() / 1000;
    });
    const up = (e) => this.camPtr.delete(e.pointerId);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      this.zoom += Math.sign(e.deltaY) * 0.12;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // joystick tactile
    const joy = ui.joy, knob = ui.knob;
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
    joy.addEventListener('pointerdown', (e) => {
      this.touch.id = e.pointerId;
      joy.setPointerCapture?.(e.pointerId);
      const r = joy.getBoundingClientRect();
      this.touch.x = r.left + r.width / 2;
      this.touch.y = r.top + r.height / 2;
      this._joyMove(e, setKnob, r.width / 2 - 14);
    });
    joy.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.touch.id) return;
      const r = joy.getBoundingClientRect();
      this._joyMove(e, setKnob, r.width / 2 - 14);
    });
    const end = (e) => {
      if (e.pointerId !== this.touch.id) return;
      this.touch.id = null;
      this.joy = null;
      setKnob(0, 0);
    };
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);
    ui.tJump.addEventListener('pointerdown', (e) => { e.preventDefault(); this.jump = true; });
    ui.tAct.addEventListener('pointerdown', (e) => { e.preventDefault(); this.act = true; });
  }
  _joyMove(e, setKnob, R) {
    let dx = e.clientX - this.touch.x, dy = e.clientY - this.touch.y;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    setKnob(dx, dy);
    this.joy = { x: dx / R, y: -dy / R };
  }
  // Lecture à chaque image.
  poll() {
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    let run = k.has('ShiftLeft') || k.has('ShiftRight');
    if (this.joy) {
      x = this.joy.x;
      y = this.joy.y;
      run = Math.hypot(x, y) > 0.9;
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
      const lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0);
      if (lx || ly) { x = lx; y = -ly; run = Math.hypot(lx, ly) > 0.92 || !!gp.buttons[10]?.pressed; }
      const rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
      if (rx || ry) { this.camDX -= rx * 0.05; this.camDY += ry * 0.035; this.lastCam = performance.now() / 1000; }
      const b = (i) => !!gp.buttons[i]?.pressed;
      if (b(0) && !this._gpA) this.jump = true;
      if ((b(2) || b(1)) && !this._gpX) this.act = true;
      if (b(9) && !this._gpS) this.onKey?.('Escape');
      if (b(7) || b(5)) run = true;
      this._gpA = b(0); this._gpX = b(2) || b(1); this._gpS = b(9);
    }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    this.move.x = x;
    this.move.y = y;
    this.run = run;
    return this;
  }
  endFrame() {
    this.jump = false;
    this.act = false;
    this.camDX = 0;
    this.camDY = 0;
    this.zoom = 0;
  }
}
