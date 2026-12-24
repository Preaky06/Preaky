// Motion design CinéMood en 3D, 21 s. Temps en secondes, 120 BPM (un temps = 0,5 s).
import * as M from './moteur.js'; import * as O from './objets.js';
const { THREE, E, an, mix, keys, lerp, clamp, prog, rnd, srnd, wob, std, srgb } = M, { C } = O;
export const DUREE = 21; const D2R = Math.PI / 180;
let A = {}, S = {};
const recul = (w, h, fov) => { const t = Math.tan(fov * D2R / 2); return Math.max(h / (2 * t), w / (2 * t * M.W / M.H)); };

// affiches instanciées (atlas 10 x 9), éclairage simple calculé dans le shader
function mur(n, geo, o = {}) {
  const u = { map: { value: o.map || A.atlas }, uK: { value: o.k ?? 1 }, uFog: { value: srgb(o.fog ?? 0x12040a) }, uD: { value: o.d ?? .06 }, uW: { value: new THREE.Vector2(999, 1) }, uDes: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aOff;varying vec2 vU;varying float vZ,vL,vWz;void main(){vU=uv*vec2(.1,1./9.)+aOff;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vWz=w.z;vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vec4 v=viewMatrix*w;vZ=-v.z;vec3 d=normalize(cameraPosition-w.xyz);vL=.55+.45*abs(dot(n,d))+.35*pow(max(0.,dot(reflect(-d,n),normalize(vec3(.3,.8,.5)))),12.);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform sampler2D map;uniform float uK,uD,uDes;uniform vec3 uFog;uniform vec2 uW;varying vec2 vU;varying float vZ,vL,vWz;void main(){vec3 c=gl_FrontFacing?texture2D(map,vU).rgb:vec3(.30,.01,.035);float l=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(l)*.8,uDes);float w=exp(-pow((vWz-uW.x)*.35,2.))*uW.y;c*=vL*uK*(1.+w);c+=vec3(1.,.1,.2)*w*.06;gl_FragColor=vec4(mix(uFog,c,exp(-vZ*uD)),1.);}' });
  const g = geo.clone(), of = new Float32Array(2 * n); for (let i = 0; i < n; i++) { const k = Math.floor(rnd(i, 9) * 90); of[2 * i] = (k % 10) / 10; of[2 * i + 1] = 1 - (Math.floor(k / 10) + 1) / 9; } g.setAttribute('aOff', new THREE.InstancedBufferAttribute(of, 2));
  const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.userData.u = u; return im;
}
// mur d'affiches incliné qui descend, comme l'accueil du site
function fond(z, k) {
  const im = mur(120, M.card(1.9, 2.85, .1), { k, d: 0, fog: 0, map: A.flou }), d = new THREE.Object3D(); im.position.z = z; im.rotation.z = -.12;
  im.userData.maj = (t) => { for (let i = 0; i < 120; i++) { const cx = i % 12, cy = Math.floor(i / 12); let y = cy * 3.1 - t * (.35 + .12 * (cx % 3)) + (cx % 2) * 1.5; y = ((y % 31) + 31) % 31 - 12; d.position.set((cx - 5.5) * 2.12, y, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } im.instanceMatrix.needsUpdate = true; }; return im;
}
// roue de compteur : chiffres sur un cylindre d'axe horizontal
function roue(size, mat, nb = 10) {
  const g = new THREE.Group(), R0 = size * 1.92, L = [];
  for (let i = 0; i < nb; i++) { const c = M.text3D(String(i), { size, depth: size * .24, mat }), p = new THREE.Group(); c.position.set(0, -size / 2, R0); p.add(c); g.add(p); L.push(p); }
  g.userData.val = (v) => L.forEach((p, i) => { let a = ((i - v) % nb + nb) % nb; if (a > nb / 2) a -= nb; const k = 1 - M.clamp((Math.abs(a) - .32) / .5); p.visible = k > .02; p.rotation.x = a * 36 * D2R; p.scale.set(k, k, 1); }); g.position.z = -R0; const h = new THREE.Group(); h.add(g); h.userData = g.userData; return h;
}
const chute = (L, t, t0, pas, haut = 6) => L.forEach((m, i) => { const u = t - t0 - i * pas; m.visible = u > 0; const k = u <= 0 ? 0 : u < .2 ? (u / .2) ** 2 : 1; const r = u > .2 ? Math.exp(-7 * (u - .2)) * Math.abs(Math.sin((u - .2) * 13)) * .28 : 0; m.position.y = (1 - k) * haut + r; m.rotation.x = (1 - k) * .5; m.rotation.z = (1 - k) * srnd(i, 3) * .7 + r * srnd(i, 4) * .5; });
const surgit = (L, t, t0, pas = .03, f = 1.7) => L.forEach((m, i) => { const u = t - t0 - i * pas, k = E.spring(u, f, 7); m.visible = u > 0; m.scale.setScalar(Math.max(.001, k)); m.rotation.y = (1 - k) * 1.4; });

/* 1 — le tunnel : trop de choix */
function s1() {
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(M.PORT ? 62 : 48, 1, .05, 120), nR = 62, nP = M.PORT ? 9 : 12, R0 = M.PORT ? 3.05 : 4.25, im = mur(nR * nP, M.card(1.62, 2.43, .09), { d: .055 }), d = new THREE.Object3D(); s.add(im); s.environment = A.env; s.background = srgb(0x030102);
  const ax = new THREE.Vector3(), vw = M.PORT ? 2.9 : 4.9;
  const t1 = O.pile(M.PORT ? ['ON', 'REGARDE', 'QUOI ?'] : ['ON REGARDE', 'QUOI ?'], { w: vw, hMax: M.PORT ? 1.25 : 1.15, gap: .18, depth: .4 }); s.add(t1.g);
  const rouge = O.matRouge(.35), crm = O.matCreme(), t2 = O.pile(M.PORT ? ['TU PASSES', '30 MIN', 'À CHERCHER'] : ['TU PASSES 30 MIN', 'À CHERCHER'], { w: vw, hMax: 1.6, gap: .2, depth: .34, mat: crm }); s.add(t2.g);
  const lg = M.PORT ? t2.L[1] : t2.L[0], ch = lg.userData.letters.filter((m) => '30'.includes(m.userData.ch)), sz = lg.userData.size, w10 = roue(sz, rouge), w1 = roue(sz, rouge);
  [w10, w1].forEach((w, i) => { w.position.set(ch[i].userData.x0, sz / 2, 0); lg.add(w); ch[i].visible = false; ch[i].scale.setScalar(0); });
  const L1 = O.spot(0xffffff, 120, [1.5, 3, 0], [0, 0, -6], { angle: .9, ombre: 0 }), L2 = O.spot(0xff2d4f, 34, [-5, -3, -4], [0, 0, -6], { angle: 1, ombre: 0 }); s.add(L1, L1.target, L2, L2.target);
  const zc = (t) => -(keys(t, [[0, 0, E.sine], [1.35, 7.5, E.sine], [1.75, 15, E.sine], [2.9, 27.5, E.out], [3.5, 28.3, E.sine]]));
  return { scene: s, cam, ap: .03, focus: 5.4, N: 10, th: 1.1, update(t) {
    const z = zc(t), u = an(t, 3.02, 3.5, E.in), sec = t > 2.75 ? Math.exp(-(t - 2.75) * 9) : 0; cam.position.set(wob(t * 1.6, 1) * .12 + srnd(Math.floor(t * 60), 2) * .05 * sec, wob(t * 1.4, 2) * .1 + srnd(Math.floor(t * 60), 5) * .05 * sec, z); cam.rotation.set(wob(t, 4) * .02, wob(t, 5) * .025, wob(t * .8, 3) * .07);
    for (let i = 0; i < nR * nP; i++) { const r = Math.floor(i / nP), a = (i % nP) / nP * 6.2832 + r * .19 + t * .16 * (r % 2 ? 1 : -1) + u * (2.4 + r * .04), rr = R0 * (1 + .1 * srnd(i, 1)) * (1 - .985 * u), zz = lerp(3 - r * 1.32, z - 16, u * .9);
      d.position.set(Math.cos(a) * rr, Math.sin(a) * rr, zz); d.up.set(0, 0, 1); ax.set(d.position.x * .25, d.position.y * .25, zz + (M.PORT ? 2.2 : 2.9) + srnd(i, 5) * .5); d.lookAt(ax); d.scale.setScalar(1 - .8 * u); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } im.instanceMatrix.needsUpdate = true;
    const uu = im.userData.u; uu.uW.value.set(z - 2 - ((t * 2) % 1) * 26, 1.5); uu.uK.value = keys(t, [[0, .62], [2.75, .8], [2.9, .4], [3.5, .8]]); uu.uDes.value = an(t, 2.75, 2.95) * .55;
    const p1 = an(t, 1.22, 1.66, E.in); t1.g.visible = t < 1.68; t1.g.position.set(0, 0, z - lerp(6.1, -.6, p1) + t * .35); t1.g.rotation.set(0, wob(t, 8) * .12, 0); t1.L.forEach((l, i) => surgit(l.userData.letters, t, -.18 + i * .22, .02));
    const p2 = an(t, 1.42, 1.95, E.out5), q = an(t, 3.05, 3.48, E.in); t2.g.visible = t > 1.42; t2.g.position.set(0, 0, z - lerp(34, 6.0, p2) - q * 26); t2.g.rotation.set(0, lerp(-.5, -.05, p2) + (t - 2) * .06, q * 3); t2.g.scale.setScalar(1 - .75 * q);
    const v = 30 * E.io(prog(t, 1.62, 2.75)); w1.userData.val(v % 10); w10.userData.val(Math.floor(v / 10) + clamp((v % 10) - 9)); rouge.emissiveIntensity = .35 + 2.2 * (t > 2.75 ? Math.exp(-(t - 2.75) * 5) : 0) + (t > 2.75 ? .5 : 0);
    for (const L of [L1, L2]) { L.position.z = z + 1; L.target.position.set(0, 0, z - 6); }
  }, fx: (t) => ({ expo: 1.15, bloom: .08, vig: .75, ca: .012 + .03 * (t > 1.3 && t < 1.75 ? 1 : 0), fade: an(t, 3.42, 3.5), flash: t > 2.74 ? .18 * Math.exp(-(t - 2.74) * 14) : 0, fcol: [1, .3, .4] }) };
}

/* 2 — la promesse : le titre du site, sur scène */
function s2() {
  const s = new THREE.Scene(), fov = M.PORT ? 40 : 30, cam = new THREE.PerspectiveCamera(fov, 1, .1, 80); s.background = srgb(0x040203); s.environment = A.env; s.environmentIntensity = .55;
  const w = M.PORT ? 3.1 : 5.4, neon = std({ color: 0xff2d4f, emissive: 0xff2d4f, emissiveIntensity: 0, roughness: .35 }), tube = std({ color: 0x2a0c13, roughness: .4 });
  const p = O.pile(M.PORT ? ['TON HUMEUR', 'CHOISIT TON', { t: 'CINÉMA', mat: neon }] : ['TON HUMEUR CHOISIT TON', { t: 'CINÉMA', mat: neon }], { w, gap: .17, depth: .3 }); p.g.position.y = p.h / 2 - .155; s.add(p.g);
  const fl = new M.Floor({ strength: .75, rough: .012 }); s.add(fl.mesh); const f = fond(-7, .11); f.position.y = 2; s.add(f);
  const k = O.spot(0xfff0ea, 210, [1.6, 7, 6], [0, 1, 0], { angle: .5 }), r = O.spot(0xff2d4f, 260, [-5, 3, -3], [0, 1, 0], { angle: .7, ombre: 0 }), n = new THREE.PointLight(0xff2d4f, 0, 0, 2); n.position.set(0, .8, 1.6); s.add(k, k.target, r, r.target, n);
  const b = O.faisceau(9, .1, 2.6, 0xffe4e0, .1); b.position.set(.6, 4.5, -1); b.rotation.z = -.12; s.add(b); const po = O.poussiere(90, [7, 5, 6], .03, 0xffd0d0, .8); s.add(po);
  const d0 = recul(w * 1.2, p.h * 1.5, fov), cl = p.L[p.L.length - 1].userData, M_ = cl.letters[4];
  const allume = (t) => { const u = t - 4.62; if (u < 0) return 0; if (u < .06) return .8; if (u < .14) return .05; if (u < .2) return .9; if (u < .3) return .12; return 1 + .6 * Math.exp(-(u - .3) * 6); };
  return { scene: s, cam, floor: fl, ap: .05, focus: d0, N: 12, th: .9, lights: [{ l: k, r: .5 }], update(t) {
    f.userData.maj(t); const e = an(t, 3.5, 5.55, E.sine), z = an(t, 5.45, 6, E.in), ang = lerp(-.42, .1, e), dd = lerp(d0 * 1.12, d0 * .96, e), P0 = new THREE.Vector3(Math.sin(ang) * dd, lerp(.45, .85, e) * p.h * .5, Math.cos(ang) * dd), cy = p.L[p.L.length - 1].position.y + p.g.position.y + cl.size * .45, cx = M_.userData.x0 + (M.PORT ? .12 : .2);
    cam.position.lerpVectors(P0, new THREE.Vector3(cx, cy, .35), z); cam.up.set(0, 1, 0); cam.lookAt(lerp(0, cx, z), lerp(p.h * .47, cy, z), 0); this.focus = lerp(dd, .5, z); this.ap = .05 * (1 - z);
    p.L.forEach((l, i) => { if (i < p.L.length - 1) chute(l.userData.letters, t, M.PORT ? 3.56 + i * .34 : 3.56, M.PORT ? .032 : .03); else chute(l.userData.letters, t, 4.2, .04); });
    const a = allume(t); neon.emissiveIntensity = a * 1.7; neon.color.setHex(0xff2d4f).multiplyScalar(.25 + .75 * Math.min(1, a)); n.intensity = a * 4; k.intensity = 210 * an(t, 3.52, 3.62, E.out); b.visible = t > 3.54; po.userData.maj(t, cam);
  }, fx: (t) => ({ expo: 1.1, bloom: .06 + .1 * an(t, 4.6, 4.9), vig: .7, flash: an(t, 5.86, 6, E.in) * .85, fcol: [1, .22, .34] }) };
}

/* 3 et 4 — la roue des humeurs, puis le téléphone */
const HUM = [['HEUREUX', 'la journée a été bonne'], ['AMOUREUX', 'le cœur qui bat'], ['TRISTE', 'un coup de mou'], ['FATIGUÉ', 'je veux juste me poser'], ['ÉNERVÉ', 'il faut que ça sorte'], ['TÉMÉRAIRE', 'prêt à frissonner'], ['BLASÉ', 'rien ne m’étonne'], ['CURIEUX', 'envie d’apprendre'], ['RÊVEUR', 'la tête ailleurs']];
const REP = [['02', 'DANS L’ESPACE', 'un autre monde'], ['02', 'UN PEU', 'de la tension, sans excès'], ['02', 'À DEUX', 'même écran, même envie'], ['03', 'TOUTE LA SOIRÉE', '2h et plus, ça me va'], ['01', 'RÉCENT', '2010 et après'], ['01', 'UN FILM CONNU', 'peu de risque']];
function s3() {
  const s = new THREE.Scene(), fov = M.PORT ? 38 : 30, cam = new THREE.PerspectiveCamera(fov, 1, .1, 80); s.background = srgb(0x070305); s.environment = A.env; s.environmentIntensity = .9;
  const f = fond(-9, .1); f.position.y = -3; s.add(f);
  const w = 2.75, Rr = 1.98, g = new THREE.Group(), tk = HUM.map(([a, b], i) => { const t = O.ticket({ n: '0' + (i + 1), titre: a, sous: b }, w); g.add(t); return t; }); s.add(g); const wx = M.PORT ? 0 : 1.75;
  const q = O.pile(M.PORT ? ['COMMENT TU TE', 'SENS CE SOIR ?'] : ['COMMENT', 'TU TE SENS', 'CE SOIR ?'], { w: M.PORT ? 2.9 : 2.5, gap: .13, depth: .16 }); q.g.position.set(M.PORT ? 0 : -1.75, M.PORT ? 1.95 : 0, .3); s.add(q.g);
  const k = O.spot(0xffffff, 170, [2.5, 6, 7], [wx, 0, 0], { angle: .5 }), r = O.spot(0xff2d4f, 420, [-6, -1, -1], [wx, 0, -.5], { angle: .8, ombre: 0 }), r2 = O.spot(0xff5d78, 260, [6, 3, -2.5], [wx, 0, 0], { angle: .8, ombre: 0 }); s.add(k, k.target, r, r.target, r2, r2.target);
  const D = recul(M.PORT ? 3.75 : 6.8, M.PORT ? 6.7 : 4.2, fov), po = O.poussiere(80, [8, 8, 6], .035, 0xffb0bd, .7); po.position.y = -4; s.add(po);
  // téléphone et réponses qui en sortent
  const tel = O.telephone(A.ec), ts = M.PORT ? 1.8 : 1.66, G = new THREE.Group(); tel.scale.setScalar(ts); G.add(tel); s.add(G); const rp = REP.map(([n, a, b]) => { const t = O.ticket({ n, titre: a, sous: b }, w); t.userData.chauffe(1); t.visible = false; s.add(t); return t; });
  const px = 0, py = M.PORT ? -.5 : 0; // place du téléphone
  const q7 = O.pile([{ t: '7 QUESTIONS.' }], { w: M.PORT ? 3.05 : 2.45, depth: .2 }), l7 = q7.L[0].userData, c7 = l7.letters[0], rg = O.matRouge(.7), w7 = roue(l7.size, rg); w7.position.set(c7.userData.x0, l7.size / 2, 0); q7.L[0].add(w7); c7.scale.setScalar(0); q7.g.position.set(M.PORT ? 0 : -2.2, M.PORT ? 2.42 : .1, 0); s.add(q7.g);
  const qm = O.pile([{ t: 'UNE MINUTE.', mat: O.matRouge(.7) }], { w: M.PORT ? 3.05 : 2.45, depth: .2 }); qm.g.position.set(M.PORT ? 0 : 2.2, M.PORT ? 1.72 : .1, M.PORT ? .1 : .1); s.add(qm.g);
  const idx = (t) => { const v = keys(t, [[5.9, -22, null], [8.02, 8, (x) => 1 - Math.pow(1 - x, 2.7)]]), n = Math.floor(v), fr = v - n; return n + lerp(fr, E.io5(fr), clamp((t - 6.7) / .6)); };
  const tq = [9.5, 10, 10.5, 11, 11.5, 12, 12.5];
  return { scene: s, cam, ap: .045, focus: D, N: 12, th: 1, lights: [{ l: k, r: .6 }], update(t) {
    f.userData.maj(t); po.userData.maj(t, cam); const z0 = an(t, 5.95, 6.55, E.out5), dz = lerp(D * .42, D, z0) - an(t, 6.6, 8.1, E.sine) * .35 + an(t, 8.25, 8.5, E.out) * .3; cam.position.set(M.PORT ? 0 : lerp(wx, 0, z0), 0, dz); cam.position.x += wob(t * .9, 2) * .1; cam.position.y += wob(t * .8, 6) * .08; cam.lookAt(M.PORT ? 0 : lerp(wx, 0, z0), 0, 0); cam.rotateZ(lerp(.28, 0, z0));
    this.focus = dz;
    // roue
    const id = idx(t), ch = an(t, 8.02, 8.16, E.out), part = an(t, 8.62, 9.1, E.in), bump = t > 8.02 ? Math.sin((t - 8.02) * 30) * Math.exp(-(t - 8.02) * 9) * .03 : 0; g.visible = t < 9.62; g.position.set(wx, M.PORT ? -.75 : 0, -Rr);
    tk.forEach((m, i) => { const a = (i - id + bump) * 40 * D2R; if (i < 8 || t < 8.02) { m.position.set(0, -Math.sin(a) * (Rr + part * 5), Math.cos(a) * (Rr - part * 3)); m.rotation.set(a, 0, 0); m.scale.setScalar(1); m.userData.chauffe(0); m.visible = part < 1; } });
    if (t >= 8.02) { const m = tk[8], p = an(t, 8.02, 8.5, (x) => E.spring(x * .9, 1.6, 5)), v = an(t, 8.72, 9.3, E.io), d = an(t, 9.3, 9.52, E.in); m.userData.chauffe(1); m.scale.setScalar(lerp(1 + .05 * p, .56, v)); const h1 = py + ts * 1.05 + 1.35; m.position.set(lerp(0, px - wx, v), lerp(0, h1 + (M.PORT ? .75 : 0), v) - d * 2.4 + Math.sin(v * Math.PI) * .5, Rr + p * .75 * (1 - v)); m.rotation.set(0, v * Math.PI * 2, v * Math.PI / 2 + p * .02 * Math.sin(t * 9)); m.visible = t < 9.53; }
    surgit(q.L.flatMap((l) => l.userData.letters), t, 6.35, .016); const qo = an(t, 8.62, 9, E.in); q.g.visible = t < 9; q.g.position.y = (M.PORT ? 1.95 : 0) + qo * 4; q.g.rotation.x = -qo;
    // téléphone
    const m = an(t, 8.85, 9.42, E.out5), gulp = t > 9.5 ? Math.exp(-(t - 9.5) * 9) * Math.sin((t - 9.5) * 26) : 0, sort = an(t, 13.2, 13.5, E.in); G.visible = t > 8.85; let ry = lerp(-Math.PI * 2, 0, m), nb = tq.filter((x) => t >= x).length, last = tq[nb - 1] ?? 0, kick = 0;
    if (nb && nb < 7) { const u = t - last; kick = (nb % 2 ? 1 : -1) * .5 * Math.exp(-u * 5.5) * Math.cos(u * 8); ry += (nb % 2 ? 1 : -1) * .13 + kick * .75; } if (t >= 12.5) ry = .13 * 1 + an(t, 12.5, 13.12, E.io) * (Math.PI * 2 - .13);
    G.position.set(px, lerp(py - 6, py, m) + gulp * .12 - (M.PORT ? .42 * an(t, 12.38, 12.62, E.out) * (1 - sort) : 0), sort * 4.4); G.rotation.set(.05 * wob(t, 3) - gulp * .1, ry, kick * -.12); tel.scale.set(ts * (1 + gulp * .05), ts * (1 - gulp * .05), ts);
    const sc = t < 9.5 ? 0 : Math.min(nb, 6), fl = nb && nb < 7 ? Math.exp(-(t - last) * 16) : 0; tel.userData.montre(t > 12.78 ? A.ec[7] : A.ec[sc], 1.25 + fl * 1.4 + sort * 9);
    rp.forEach((r, i) => { const u = t - tq[i] - .13; r.visible = u > 0 && u < .92; if (!r.visible) return; const e = E.out(clamp(u / .3)), v = E.in2(clamp((u - .1) / .8)), sg = i % 2 ? 1 : -1; r.position.set(px + sg * (e * .32 + v * 3.1), py + .25 - (i % 3) * .28 + e * .1 + v * (1.4 - (i % 3)), .35 + e * .8 + v * 3.9); r.rotation.set(v * -.7, sg * (-.15 - v * 1.5), sg * (.04 + v * .8)); r.scale.setScalar(lerp(.52, .74, e)); });
    q7.g.visible = t > 9.3 && t < 13.5; surgit(l7.letters.slice(1), t, 9.35, .018); w7.scale.setScalar(Math.max(.001, E.spring(t - 9.35, 1.7, 7))); let v7 = 0; tq.slice(0, 7).forEach((x, i) => { v7 = i === 0 ? 2 * an(t, x - .05, x + .14, E.out) : Math.min(7, v7 + (i < 6 ? an(t, x - .02, x + .16, E.out) : 0)); }); w7.userData.val(v7); q7.g.position.z = sort * 5; 
    surgit(qm.L[0].userData.letters, t, 12.42, .022, 1.9); qm.g.visible = t > 12.42; qm.g.position.z = .1 + sort * 5;
  }, fx: (t) => ({ expo: 1.08, bloom: .09, vig: .65, flash: .85 * (1 - an(t, 6, 6.22, E.out)) + (t > 9.5 && t < 10 ? .22 * Math.exp(-(t - 9.5) * 14) : 0) + an(t, 13.36, 13.5, E.in), fcol: t < 7 ? [1, .22, .34] : [1, .55, .62] }) };
}

/* 5 — le résultat réel du parcours : Dune, 97 % */
function s5() {
  const s = new THREE.Scene(), fov = M.PORT ? 38 : 28, cam = new THREE.PerspectiveCamera(fov, 1, .1, 80); s.background = srgb(0x050203); s.environment = A.env; s.environmentIntensity = .7;
  const fl = new M.Floor({ strength: .8, rough: .01 }); s.add(fl.mesh); const f = fond(-10, .07); f.position.y = 1; s.add(f);
  const a = A.p.map((t, i) => { const m = O.affiche(t, i ? 2.5 : 3.1); s.add(m); return m; }), fin = M.PORT ? [[0, 0, 0], [-1.42, -1.2, .2], [1.42, -1.2, -.2], [-.98, -2.5, .1, 2.35], [.98, -2.5, -.1, 2.35]] : [[-.0, 0, 0], [-2.35, -1.0, .32], [2.35, -1.0, -.32], [-4.15, -2.0, .5], [4.15, -2.0, -.5]];
  const k = O.spot(0xfff4ee, 240, [1.2, 8, 6], [0, 1.4, 0], { angle: .42 }), r = O.spot(0xff2d4f, 520, [-5, 4, -5], [0, 1.4, -.5], { angle: .7, ombre: 0 }), r2 = O.spot(0xff2d4f, 300, [5, 3, -4], [0, 1.4, 0], { angle: .7, ombre: 0 }), kb = O.spot(0xffe6e0, 0, [0, 8, 4], [0, 1, -2], { angle: .8, ombre: 0 }); s.add(k, k.target, r, r.target, r2, r2.target, kb, kb.target);
  const b = O.faisceau(9, .12, 2.1, 0xfff0ec, .13); b.position.set(.3, 4.5, -.6); s.add(b); const po = O.poussiere(110, [8, 6, 7], .035, 0xffd6d6, .9); s.add(po);
  // 97 % en chiffres pleins
  const rg = O.matRouge(.75), sz = M.PORT ? .86 : .95, pc = M.text3D('97%', { size: sz, depth: .24, mat: rg, track: .02 }), L = pc.userData.letters, w9 = roue(sz, rg), w7 = roue(sz, rg), PC = new THREE.Group(); [w9, w7].forEach((w, i) => { w.position.set(L[i].userData.x0, sz / 2, 0); pc.add(w); L[i].scale.setScalar(0); }); const mt = M.text3D('MATCH', { size: .21, depth: .07, mat: O.matCreme(), track: .22 }); pc.position.y = .3; mt.position.set(.02, .02, .22); PC.add(pc, mt); PC.position.set(M.PORT ? .42 : 1.7, .02, M.PORT ? 1.0 : 1.1); PC.rotation.y = -.22; s.add(PC);
  const t1 = O.pile(M.PORT ? ['TON MEILLEUR', 'CHOIX.'] : ['TON MEILLEUR CHOIX.'], { w: M.PORT ? 2.9 : 4.6, hMax: M.PORT ? 1 : .7, gap: .14, depth: .18, justify: true }), t2 = O.pile(['+ 4 AUTRES.'], { w: M.PORT ? 3.9 : 3.4, depth: .18 }); const ty = M.PORT ? 4.28 : 3.72; t1.g.position.set(0, ty, .1); t2.g.position.set(0, M.PORT ? 5.55 : 3.85, M.PORT ? -.8 : .1); s.add(t1.g, t2.g);
  const D1 = recul(M.PORT ? 3.35 : 6.6, M.PORT ? 6.0 : 4.6, fov), D2 = recul(M.PORT ? 4.9 : 9.4, M.PORT ? 8.4 : 5.3, fov);
  return { scene: s, cam, floor: fl, ap: .06, focus: D1, N: 12, th: 1, lights: [{ l: k, r: .7 }], update(t) {
    f.userData.maj(t); po.userData.maj(t, cam); const e = an(t, 13.5, 14.4, E.out5), e2 = an(t, 15.15, 15.8, E.io), an0 = lerp(.5, -.12, an(t, 13.5, 15.4, E.out)) + e2 * .16 + (t - 15) * .03, dd = lerp(D1 * .55, D1, e) * lerp(1, D2 / D1, e2), cy = M.PORT ? 2.35 : 2.0; cam.position.set(Math.sin(an0) * dd, lerp(1.2, cy - .4, e) + e2 * .5, Math.cos(an0) * dd); cam.lookAt(0, lerp(1.5, cy, e) + e2 * (M.PORT ? .75 : .15), 0); this.focus = dd;
    const plong = an(t, 16.62, 17, E.in);
    a.forEach((m, i) => { const p = fin[i], t0 = i ? 13.62 + i * .07 : 13.5, u = E.out5(prog(t, t0, t0 + .75)), hh = m.userData.h; m.visible = t > t0; const au = Math.sin(u * Math.PI) * .9; m.position.set(lerp(0, p[0], u), lerp(1.6, hh / 2 + .02 + (p[3] || 0) * an(t, 15.1, 15.7, E.out5), u) + au, lerp(1.5, p[1], u) + (i ? 0 : 0)); m.rotation.set(0, p[2] + (1 - u) * (i % 2 ? 5 : -5) + (i ? 0 : wob(t, 1) * .04), (1 - u) * srnd(i, 2)); m.scale.setScalar(lerp(.12, 1, u));
      const lum = i ? lerp(.07, .5, an(t, 15.2 + i * .1, 15.4 + i * .1, E.out)) + (t > 15.2 + i * .1 ? .8 * Math.exp(-(t - 15.2 - i * .1) * 7) : 0) : .42; m.userData.f.material.emissiveIntensity = lum; m.userData.f.material.color.setScalar(i ? lerp(.25, 1, an(t, 15.2 + i * .1, 15.5 + i * .1)) : 1); });
    const m = a[0]; m.rotation.y += plong * Math.PI; if (plong > 0) { const c = cam.position.clone().multiplyScalar(1), dir = new THREE.Vector3(0, cy + (M.PORT ? .75 : .15), 0).sub(c).normalize(), but = c.addScaledVector(dir, .9); m.position.lerp(but, plong); m.rotation.y += an0 * plong; }
    PC.visible = t > 14; const v = 97 * E.out(prog(t, 14.05, 15)); w7.userData.val(v % 10); w9.userData.val(Math.floor(v / 10) + clamp((v % 10) - 9)); PC.scale.setScalar(Math.max(.001, E.spring(t - 14, 1.6, 6)) * (1 - plong)); rg.emissiveIntensity = .75 + (t > 15 ? 1.6 * Math.exp(-(t - 15) * 6) : 0);
    t1.g.visible = t > 14.2 && t < 15.5; t1.L.forEach((l, i) => surgit(l.userData.letters, t, 14.22 + i * .14, .018)); const o1 = an(t, 15.12, 15.45, E.in); t1.g.position.y = ty + o1 * 3; t1.g.rotation.x = -o1 * 1.2; t2.g.visible = t > 15.35; surgit(t2.L[0].userData.letters, t, 15.38, .025); t2.g.position.z = (M.PORT ? -.8 : .1) - plong * 3; kb.intensity = 260 * an(t, 15.2, 15.7);
  }, fx: (t) => ({ expo: 1.08, bloom: .09, vig: .65, flash: 1 - an(t, 13.5, 13.78, E.out) + an(t, 16.9, 17, E.in) * .0, fcol: [1, .55, .62] }) };
}

/* 6 — signature */
export { A, s6 };
function s6() {
  const s = new THREE.Scene(), fov = M.PORT ? 38 : 28, cam = new THREE.PerspectiveCamera(fov, 1, .02, 80); s.background = srgb(0x050203); s.environment = A.env; s.environmentIntensity = .75; const fl = new M.Floor({ strength: .8, rough: .01 }); s.add(fl.mesh); const f = fond(-7, .1); f.position.y = 2; s.add(f);
  const neon = std({ color: C.rouge, emissive: C.rouge, emissiveIntensity: 1.5, roughness: .35 }), crm = O.matCreme(), w = M.PORT ? 3.0 : 5.2; let logo, lM;
  if (M.PORT) { logo = O.pile([{ t: 'CINÉ', mat: crm }, { t: 'MOOD', mat: neon }], { w, gap: .16, depth: .3 }); lM = logo.L[1].userData.letters; } else { logo = O.pile([{ t: 'CINÉMOOD', mat: crm }], { w, depth: .32 }); lM = logo.L[0].userData.letters.slice(4); lM.forEach((m) => (m.material = neon)); }
  const base = M.PORT ? 1.22 : 1.12; logo.g.position.y = base + logo.h / 2 - .16; s.add(logo.g); const lC = logo.L[0].userData.letters.slice(0, 4);
  const vif = std({ color: 0xffffff, roughness: .5, emissive: 0xffffff, emissiveIntensity: .62 });
  const pw = M.PORT ? 2.9 : 3.3, ph = pw * .2, pil = new THREE.Group(), corps = new THREE.Mesh(M.slab(pw, ph, .2, ph / 2, .03, 4), O.matRouge(.45)); corps.castShadow = true; const url = M.text3D('cinem00d.com', { font: 'archivo', size: ph * .4, depth: .05, bevel: .012, mat: vif }); url.position.set(0, -ph * .19, .125); pil.add(corps, url); pil.position.set(0, .06 + ph / 2 + (M.PORT ? .42 : .36), .25); s.add(pil);
  const gr = M.text3D('GRATUIT · SANS INSCRIPTION', { size: M.PORT ? .135 : .13, depth: .035, bevel: .008, mat: vif, track: .13 }); gr.position.set(0, .13, .35); s.add(gr);
  const k = O.spot(0xfff2ec, 210, [1.8, 8, 7], [0, 1.6, 0], { angle: .45 }), r = O.spot(0xff2d4f, 240, [-5, 4, -4], [0, 1.8, 0], { angle: .6, ombre: 0 }), n = new THREE.PointLight(0xff2d4f, 5, 0, 2); n.position.set(M.PORT ? 0 : 1.3, base + .5, 1.5); s.add(k, k.target, r, r.target, n); const po = O.poussiere(110, [8, 6, 7], .035, 0xffd6d6, .9); s.add(po);
  const tot = base + logo.h, D = recul(w * 1.17, tot * 1.42, fov), o = lM[M.PORT ? 1 : 1], ox = o.userData.x0, oy = logo.g.position.y + (M.PORT ? logo.L[1] : logo.L[0]).position.y + (M.PORT ? logo.L[1] : logo.L[0]).userData.size * .5, epais = (M.PORT ? .31 : .155) * (M.PORT ? logo.L[1].userData.size / 1.45 : logo.L[0].userData.size / 1.3);
  const o2 = o.geometry.boundingBox, bord = o2.max.x * .72;
  return { url, pil, scene: s, cam, floor: fl, ap: .05, focus: D, N: 12, th: .95, lights: [{ l: k, r: .7 }], update(t) {
    f.userData.maj(t); const e = an(t, 17, 17.95, E.out5), e1 = an(t, 17.6, 21, E.sine), ang = lerp(.32, -.05, e) + .07 * e1, dd = lerp(.42, D, e) * (1 - .045 * e1), T = new THREE.Vector3(lerp(ox + bord, 0, e), lerp(oy, tot * .49, e), 0); cam.position.set(T.x + Math.sin(ang) * dd, lerp(oy, tot * .42, e), Math.cos(ang) * dd + .15); cam.lookAt(T); cam.rotateZ((1 - e) * .5); this.focus = dd; this.ap = .05 * e;
    lC.forEach((m, i) => { const u = E.spring(t - 17.42 - i * .05, 1.6, 6); m.scale.setScalar(Math.max(.001, u)); m.rotation.y = (1 - u) * -1.5; }); lM.forEach((m, i) => { m.position.y = 0; const h = t - 17.95 - i * .06; m.rotation.x = h > 0 ? Math.sin(h * 12) * Math.exp(-h * 6) * .22 : 0; });
    const p = E.spring(t - 18.2, 1.6, 6); pil.visible = t > 18.2; pil.scale.setScalar(Math.max(.001, p)); pil.rotation.x = (1 - p) * -1.6; const c = t - 19.5; const ap = c > 0 && c < .5 ? Math.sin(c / .5 * Math.PI) : 0; pil.position.z = .25 - ap * .1; corps.material.emissiveIntensity = .45 + ap * .9; surgit(gr.userData.letters, t, 18.6, .014); po.userData.maj(t, cam);
    neon.emissiveIntensity = 1.35 + .12 * wob(t * 6, 2) + (t > 17.95 ? .9 * Math.exp(-(t - 17.95) * 5) : 0);
  }, fx: (t) => ({ expo: 1.1, bloom: .1, vig: .65, fade: an(t, 20.75, 21, E.sine) }) };
}

const COUPES = [[3.5, 's1'], [6, 's2'], [13.5, 's3'], [17, 's5'], [99, 's6']], FAB = { s1, s2, s3, s5, s6 };
const film = { at(t) { const n = COUPES.find((c) => t < c[0])[1]; if (!S[n]) S[n] = FAB[n](); return S[n]; } };
window.pret = async (w, h) => { await M.init(w, h); await O.polices(); A.atlas = await M.tex('tex/atlas.jpg'); A.flou = await M.tex('tex/atlas_flou.jpg'); A.ec = await Promise.all(['q1', 'q2s', 'q3s', 'q4s', 'q5s', 'q6s', 'q7s', 'res0', 'res1'].map((n) => M.tex(`tex/${n}.jpg`))); A.p = await Promise.all([1, 2, 3, 4, 5].map((i) => M.tex(`tex/p${i}.jpg`)));
  A.env = M.studio([[0, 7, 3, 9, 3, 0xffffff, 3.2], [-8, 1, 3, 2.5, 7, 0xff2d4f, 1.6], [8, 2, 2, 2, 7, 0xfff0f2, 2.2], [0, 1, 9, 5, 1.2, 0xffffff, 1.2], [0, -6, 0, 10, 10, 0x180408, 1]]); };
window.image = async (f, N) => { const t = f / M.FPS, s = film.at(t); s.cam.layers.enable(1); M.renderFrame(film, f, N || s.N); const c = document.querySelector('canvas'), b = await new Promise((k) => c.toBlob(k, 'image/jpeg', .97)), u = new Uint8Array(await b.arrayBuffer()); let r = ''; for (let i = 0; i < u.length; i += 32768) r += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(r); };
