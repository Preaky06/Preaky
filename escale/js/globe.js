/* Escale — globe à points sur canvas : terres en points, trajet en arc de grand cercle, avion animé.
   Projection orthographique écrite à la main ; les points viennent de world-atlas (Natural Earth, domaine public). */

function makeGlobe(cv, opt) {
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rad = Math.PI / 180;
  const G = { dots: null, lon: -10, lat: 25, tLon: null, tLat: null, a: null, b: null, prog: 1, t0: 0, plane: 0, drag: null, vx: 0, on: true, pins: [], hover: null };
  const vec = (lat, lon) => [Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lon * rad)];
  function rot(v) {
    const a = -G.lon * rad, b = G.lat * rad;
    const x = v[0] * Math.cos(a) + v[2] * Math.sin(a), z0 = -v[0] * Math.sin(a) + v[2] * Math.cos(a);
    const y = v[1] * Math.cos(b) - z0 * Math.sin(b), z = v[1] * Math.sin(b) + z0 * Math.cos(b);
    return [x, y, z];
  }
  function slerp(p, q, t) {
    const d = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
    if (d < 1e-6) return p.slice();
    const s = Math.sin(d), A = Math.sin((1 - t) * d) / s, B = Math.sin(t * d) / s;
    return [p[0] * A + q[0] * B, p[1] * A + q[1] * B, p[2] * A + q[2] * B];
  }
  fetch('data/land-dots.json').then(r => r.json()).then(a => {
    const n = a.length / 2, d = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = vec(a[i * 2] / 10, a[i * 2 + 1] / 10); d[i * 3] = v[0]; d[i * 3 + 1] = v[1]; d[i * 3 + 2] = v[2]; }
    G.dots = d; draw();
  }).catch(() => { G.dots = new Float32Array(0); draw(); });

  let W = 0, H = 0, Rr = 0, cx = 0, cy = 0, dpr = 1;
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    Rr = Math.min(W, H) * 0.42; cx = W / 2; cy = H / 2;
    draw();
  }
  const ro = new ResizeObserver(size); ro.observe(cv);

  function proj(v) { const p = rot(v); return [cx + Rr * p[0], cy - Rr * p[1], p[2]]; }

  function draw() {
    if (!W) return;
    const st = getComputedStyle(cv);
    const ink = st.getPropertyValue('--g-dot').trim() || '#fff', acc = st.getPropertyValue('--g-acc').trim() || '#ff5a36', sea = st.getPropertyValue('--g-sea').trim() || 'rgba(255,255,255,.06)';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createRadialGradient(cx - Rr * 0.3, cy - Rr * 0.35, Rr * 0.1, cx, cy, Rr * 1.25);
    g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.8, 'rgba(255,255,255,.03)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, Rr * 1.25, 0, 7); ctx.fill();
    ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(cx, cy, Rr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.stroke();
    // Points des terres, regroupés par opacité.
    const d = G.dots;
    if (d) {
      const a = -G.lon * rad, b = G.lat * rad, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const buckets = [[], [], [], [], []];
      for (let i = 0; i < d.length; i += 3) {
        const x = d[i] * ca + d[i + 2] * sa, z0 = -d[i] * sa + d[i + 2] * ca, y = d[i + 1] * cb - z0 * sb, z = d[i + 1] * sb + z0 * cb;
        if (z <= 0.02) continue;
        buckets[Math.min(4, Math.floor(z * 5))].push(cx + Rr * x, cy - Rr * y);
      }
      ctx.fillStyle = ink;
      const sz = Math.max(1.2, Rr / 190);
      buckets.forEach((bk, k) => { ctx.globalAlpha = 0.18 + k * 0.19; const s = sz * (0.75 + k * 0.12); for (let j = 0; j < bk.length; j += 2) ctx.fillRect(bk[j] - s / 2, bk[j + 1] - s / 2, s, s); });
      ctx.globalAlpha = 1;
    }
    // Destinations du catalogue.
    for (const p of G.pins) {
      const q = proj(vec(p.lat, p.lon)); p.sx = q[0]; p.sy = q[1]; p.vis = q[2] > 0.05;
      if (!p.vis) continue;
      ctx.fillStyle = G.hover === p ? acc : 'rgba(255,255,255,.95)';
      ctx.beginPath(); ctx.arc(q[0], q[1], G.hover === p ? 4.5 : 2.6, 0, 7); ctx.fill();
    }
    if (G.hover && G.hover.vis) label(G.hover.sx, G.hover.sy, G.hover.name, 'rgba(255,255,255,.95)', '#10163a', -1);
    // Trajet.
    if (G.a && G.b) {
      const A = vec(G.a.lat, G.a.lon), B = vec(G.b.lat, G.b.lon);
      const ang = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
      const lift = 0.06 + ang * 0.16, N = 90, pts = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, v = slerp(A, B, t), h = 1 + lift * Math.sin(Math.PI * t);
        const p = rot([v[0] * h, v[1] * h, v[2] * h]);
        const vis = p[2] > 0 || p[0] * p[0] + p[1] * p[1] > 1;
        pts.push([cx + Rr * p[0], cy - Rr * p[1], vis]);
      }
      const upto = Math.floor(G.prog * N);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 6;
      stroke(pts, upto);
      ctx.strokeStyle = acc; ctx.lineWidth = 2.6;
      stroke(pts, upto);
      if (G.prog >= 1 && !reduce) {
        const k = Math.floor(G.plane * N), p = pts[k], q = pts[Math.min(N, k + 1)];
        if (p && p[2]) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill(); ctx.restore(); }
      }
      for (const [P, c, name, side] of [[G.a, '#fff', G.a.name, -1], [G.b, acc, G.b.name, 1]]) {
        const q = proj(vec(P.lat, P.lon)); if (q[2] <= 0) continue;
        const pulse = reduce ? 0 : (performance.now() / 1400) % 1;
        ctx.strokeStyle = c; ctx.globalAlpha = 1 - pulse; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], 5 + pulse * 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(q[0], q[1], 5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#10163a'; ctx.lineWidth = 2; ctx.stroke();
        label(q[0], q[1], name, c === '#fff' ? '#fff' : acc, c === '#fff' ? '#10163a' : '#fff', side);
      }
    }
  }
  function stroke(pts, upto) { ctx.beginPath(); let pen = false; for (let i = 0; i <= upto; i++) { const p = pts[i]; if (!p[2]) { pen = false; continue; } if (!pen) { ctx.moveTo(p[0], p[1]); pen = true; } else ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
  function label(x, y, t, bg, fg, side) {
    ctx.font = '600 13px Archivo, system-ui, sans-serif';
    const w = ctx.measureText(t).width + 16, h = 24, lx = Math.max(4, Math.min(W - w - 4, x - w / 2)), ly = side < 0 ? y - h - 12 : y + 12;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx, ly, w, h, 12) : ctx.rect(lx, ly, w, h); ctx.fill();
    ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.fillText(t, lx + 8, ly + h / 2 + 1);
  }

  // Animation : rotation vers la cible, tracé de l'arc, avion.
  let raf = 0, last = 0;
  function tick(now) {
    raf = 0;
    if (!G.on) return;
    const dt = Math.min(50, now - (last || now)); last = now;
    if (G.drag) { /* la souris pilote */ }
    else if (G.tLon != null) {
      let dl = ((G.tLon - G.lon + 540) % 360) - 180;
      G.lon += dl * 0.06; G.lat += (G.tLat - G.lat) * 0.06;
      if (Math.abs(dl) < 0.05 && Math.abs(G.tLat - G.lat) < 0.05) { G.tLon = null; }
    } else if (Math.abs(G.vx) > 0.01) { G.lon -= G.vx; G.vx *= 0.94; }
    else if (!G.a) G.lon += dt * 0.006;
    if (G.prog < 1) G.prog = Math.min(1, (now - G.t0) / 1500);
    G.plane = (G.plane + dt / 4200) % 1;
    draw();
    raf = requestAnimationFrame(tick);
  }
  function go() { if (!raf && !reduce) raf = requestAnimationFrame(tick); else if (reduce) draw(); }
  const io = new IntersectionObserver(es => { G.on = es[0].isIntersecting; if (G.on) go(); }); io.observe(cv);
  document.addEventListener('visibilitychange', () => { G.on = !document.hidden; if (G.on) go(); });

  // Glisser pour tourner, cliquer une destination pour la choisir.
  cv.addEventListener('pointerdown', e => { G.drag = { x: e.clientX, y: e.clientY, lon: G.lon, lat: G.lat, moved: 0, t: performance.now() }; G.tLon = null; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (G.drag) {
      const dx = e.clientX - G.drag.x, dy = e.clientY - G.drag.y; G.drag.moved = Math.max(G.drag.moved, Math.abs(dx) + Math.abs(dy));
      const k = 90 / Rr; G.vx = -(e.movementX || 0) * k * 0.5;
      G.lon = G.drag.lon - dx * k; G.lat = Math.max(-60, Math.min(70, G.drag.lat + dy * k));
      if (reduce) draw();
      return;
    }
    let best = null, bd = 16;
    for (const p of G.pins) if (p.vis) { const dd = Math.hypot(p.sx - mx, p.sy - my); if (dd < bd) { bd = dd; best = p; } }
    if (best !== G.hover) { G.hover = best; cv.style.cursor = best ? 'pointer' : 'grab'; if (reduce) draw(); }
  });
  cv.addEventListener('pointerup', e => {
    const wasClick = G.drag && G.drag.moved < 5; G.drag = null;
    if (wasClick && G.hover && opt.onPick) opt.onPick(G.hover.id);
  });
  cv.addEventListener('pointerleave', () => { G.hover = null; });

  go();
  return {
    route(a, b, animate = true) {
      G.a = a; G.b = b;
      if (a && b) {
        const A = vec(a.lat, a.lon), B = vec(b.lat, b.lon), m = slerp(A, B, 0.5);
        G.tLon = Math.atan2(m[0], m[2]) / rad; G.tLat = Math.max(-50, Math.min(55, Math.asin(m[1]) / rad * 0.9));
        if (animate && !reduce) { G.prog = 0; G.t0 = performance.now(); } else G.prog = 1;
        if (reduce) { G.lon = G.tLon; G.lat = G.tLat; G.tLon = null; }
      }
      go(); draw();
    },
    pins(list) { G.pins = list.map(p => ({ ...p })); draw(); },
    redraw: draw
  };
}
