// Objets communs aux deux films : tickets, téléphone, affiches, textes empilés, poussière, faisceaux.
import * as M from './moteur.js';
const { THREE, std, phys, srgb } = M;
export const C = { rouge: 0xff2d4f, creme: 0xf6eef0, noir: 0x0b0608, rose: 0xff7d95 };

export async function polices() {
  for (const [n, u, w] of [['Anton', 'anton.woff2', 400], ['Archivo', 'archivo-500.woff2', 500], ['Archivo', 'archivo-600.woff2', 600], ['Archivo', 'archivo-700.woff2', 700], ['Archivo', 'archivo-800.woff2', 800]]) { const f = new FontFace(n, `url(tex/${u})`, { weight: String(w) }); await f.load(); document.fonts.add(f); }
  await M.font('anton', 'anton.ttf'); await M.font('archivo', 'archivo-700.ttf');
}
export const matCreme = () => phys({ color: 0xfffbfa, roughness: .36, clearcoat: .35, clearcoatRoughness: .25, envMapIntensity: .75, emissive: 0xfff1f1, emissiveIntensity: .1 });
export const matRouge = (e = .25) => phys({ color: C.rouge, roughness: .3, clearcoat: .6, clearcoatRoughness: .15, emissive: C.rouge, emissiveIntensity: e, envMapIntensity: .8 });

// lignes de texte empilées, chacune ajustée à une largeur ; renvoie {g, lignes}
export function pile(lignes, { w, hMax = 9, gap = .16, depth = .22, mat, justify = true } = {}) {
  const g = new THREE.Group(), L = []; let y = 0;
  for (const l0 of lignes) {
    const l = typeof l0 === 'string' ? { t: l0 } : l0, probe = M.text3D(l.t, { size: 1, depth: .01, bevel: 0, mat: null, track: l.track || 0, font: l.font });
    const s = l.size || Math.min(justify ? w / probe.userData.w : 9, hMax);
    const tx = M.text3D(l.t, { size: s, depth: l.depth ?? depth * Math.min(1.2, s), mat: l.mat || mat || matCreme(), track: l.track || 0, font: l.font });
    y -= s; tx.position.y = y; tx.userData.y0 = y; y -= (l.gap ?? gap); g.add(tx); L.push(tx);
  }
  const h = -y; L.forEach((t) => { t.position.y += h / 2; t.userData.y0 = t.position.y; }); g.userData = { h, L }; return { g, L, h };
}

// --- ticket du site ---
export function dessineTicket(c, w, h, { n, titre, sous, chaud = false }) {
  const k = w / 376; c.save(); c.scale(k, k); const W = 376, Hh = 172;
  c.fillStyle = '#0d0709'; c.fillRect(0, 0, W, Hh); let gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, chaud ? '#5a1021' : '#231a1d'); gr.addColorStop(1, chaud ? '#2a0810' : '#0e080a'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh);
  c.strokeStyle = chaud ? '#ff2d4f' : 'rgba(255,255,255,.16)'; c.lineWidth = chaud ? 3 : 2; c.beginPath(); c.roundRect(1, 1, W - 2, Hh - 2, 9); c.stroke();
  c.fillStyle = chaud ? 'rgba(255,90,115,.28)' : 'rgba(255,255,255,.07)'; c.font = '400 62px Anton'; c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText(n, W - 17, 4);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#ff2d4f'; c.font = '700 12px Archivo'; c.letterSpacing = '3px'; c.fillText('TICKET N° ' + n, 21, 30); const lt = c.measureText('TICKET N° ' + n).width; c.letterSpacing = '0px'; c.beginPath(); c.arc(21 + lt + 7, 26, 3, 0, 7); c.fill();
  let fs = 27; c.font = `400 ${fs}px Anton`; while (c.measureText(titre).width > 262) c.font = `400 ${--fs}px Anton`; c.fillStyle = '#fff6f7'; c.fillText(titre, 21, 72);
  c.setLineDash([4, 4]); c.strokeStyle = chaud ? 'rgba(255,120,140,.6)' : 'rgba(255,255,255,.22)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(12, 100); c.lineTo(W - 12, 100); c.stroke(); c.setLineDash([]);
  c.font = '500 14.5px Archivo'; c.fillStyle = 'rgba(255,240,243,.78)'; c.fillText(sous, 21, 142); c.fillStyle = '#ff2d4f'; c.beginPath(); c.arc(W - 37, 137, 16, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(W - 43, 137); c.lineTo(W - 31, 137); c.moveTo(W - 35.5, 132.5); c.lineTo(W - 31, 137); c.lineTo(W - 35.5, 141.5); c.stroke(); c.restore();
}
export function formeTicket(w, h, r, y0 = -.081, e = .034) { // encoches sur la perforation
  const s = new THREE.Shape(), x = w / 2, y = h / 2, ny = -y0 * 0 + h * (.5 - 100 / 172), er = w * e;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, ny - er); s.absarc(x, ny, er, -Math.PI / 2, Math.PI / 2, true); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, ny + er); s.absarc(-x, ny, er, Math.PI / 2, -Math.PI / 2, true); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s;
}
let gT;
export function ticket(o, w = 2.6) {
  const h = w * 172 / 376, d = .045; if (!gT || gT.w !== w) { const s = formeTicket(w, h, w * .025); gT = { w, f: M.planarUV(new THREE.ShapeGeometry(s, 12), w, h), b: new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -d - .002) }; }
  const mk = (chaud) => M.canvasTex(1128, 516, (c, a, b) => dessineTicket(c, a, b, { ...o, chaud }));
  const froid = mk(false), chaud = mk(true), g = new THREE.Group();
  const face = new THREE.Mesh(gT.f, std({ map: froid, roughness: .45, emissive: 0xffffff, emissiveMap: froid, emissiveIntensity: .55, envMapIntensity: .3 }));
  const corps = new THREE.Mesh(gT.b, std({ color: 0x3a0a16, roughness: .5, emissive: C.rouge, emissiveIntensity: .12 })); face.castShadow = corps.castShadow = true;
  g.add(face, corps); g.userData = { face, corps, h, w, chauffe(k) { const t = k > .5 ? chaud : froid; if (face.material.map !== t) { face.material.map = t; face.material.emissiveMap = t; } face.material.emissiveIntensity = .55 + k * .55; corps.material.emissiveIntensity = .12 + k * 1.6; } }; return g;
}

// --- téléphone : largeur 1 ; écran 412 x 880 ---
export function telephone(ecrans) {
  const g = new THREE.Group(), w = 1, sw = .93, sh = sw * 880 / 412, h = sh + .07, d = .085;
  const corps = new THREE.Mesh(M.slab(w, h, d, .135, .018, 4), phys({ color: 0x1a1216, metalness: .85, roughness: .28, clearcoat: .4, envMapIntensity: 1.4 }));
  const cadre = new THREE.Mesh(M.card(w - .022, h - .022, .125), std({ color: 0x020102, roughness: .12, envMapIntensity: .9 })); cadre.position.z = d / 2 + .0008;
  const mEc = new THREE.MeshBasicMaterial({ map: ecrans[0], toneMapped: false }); mEc.color.setScalar(1.25);
  const ec = new THREE.Mesh(M.card(sw, sh, .1), mEc); ec.position.z = d / 2 + .0016;
  const ile = new THREE.Mesh(M.slab(.075 * 3.2, .062, .001, .031, .0002, 1), new THREE.MeshBasicMaterial({ color: 0 })); ile.position.set(0, sh / 2 - .055, d / 2 + .0024);
  // reflet de vitre
  const vitre = new THREE.Mesh(M.card(sw, sh, .1), phys({ color: 0, roughness: .06, transparent: true, opacity: 0.0, envMapIntensity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); vitre.position.z = d / 2 + .0032;
  const dos = new THREE.Mesh(M.card(w - .03, h - .03, .12), phys({ color: 0x3b0713, roughness: .35, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.2 })); dos.rotation.y = Math.PI; dos.position.z = -d / 2 - .001;
  const bloc = new THREE.Mesh(M.slab(.4, .4, .05, .1, .012, 3), phys({ color: 0x2a050d, roughness: .3, clearcoat: 1 })); bloc.position.set(.24, h / 2 - .27, -d / 2 - .02);
  const lens = [[-.09, .09], [.09, .09], [-.09, -.09]].map(([x, y]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.068, .068, .03, 28), phys({ color: 0x050305, roughness: .05, clearcoat: 1 })); m.rotation.x = Math.PI / 2; m.position.set(.24 + x, h / 2 - .27 + y, -d / 2 - .05); return m; });
  const logo = M.text3D('CINÉMOOD', { size: .085, depth: .004, bevel: 0, mat: std({ color: C.rouge, emissive: C.rouge, emissiveIntensity: .5 }) }); logo.rotation.y = Math.PI; logo.position.set(0, -.04, -d / 2 - .004);
  const bt = [[.32, .16], [.08, .2]].map(([y, l]) => { const m = new THREE.Mesh(M.slab(.02, l, .03, .01, .003, 2), corps.material); m.position.set(w / 2 + .002, y + .1, 0); return m; });
  g.add(corps, cadre, ec, ile, dos, bloc, ...lens, logo, ...bt); g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  g.userData = { w, h, sw, sh, d, ec, mEc, montre(t, k = 1.25) { mEc.map = t; mEc.color.setScalar(k); } }; return g;
}

// --- affiche en volume : face image, dos rouge ---
export function affiche(tex, h = 3, o = {}) {
  const w = h * 2 / 3, d = o.d ?? .07, g = new THREE.Group();
  const corps = new THREE.Mesh(M.slab(w, h, d, .06, .012, 3), std({ color: 0x140a0d, roughness: .4 }));
  const f = new THREE.Mesh(M.card(w - .012, h - .012, .055), std({ map: tex, roughness: .35, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: o.e ?? .42, envMapIntensity: .55 })); f.position.z = d / 2 + .001;
  const b = new THREE.Mesh(M.card(w - .012, h - .012, .055), std({ color: C.rouge, roughness: .4, emissive: C.rouge, emissiveIntensity: .55 })); b.rotation.y = Math.PI; b.position.z = -d / 2 - .001;
  g.add(corps, f, b); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); g.userData = { w, h, f, b }; return g;
}
// poussière lumineuse
export function poussiere(n, box, taille = .018, col = 0xffc9d2, k = 1) {
  const g = new THREE.PlaneGeometry(1, 1), t = M.canvasTex(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.4, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: t, color: srgb(col).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n), d = new THREE.Object3D(); m.frustumCulled = false; m.layers.set(1);
  m.userData.maj = (T, cam) => { for (let i = 0; i < n; i++) { const p = [M.rnd(i, 1), M.rnd(i, 2), M.rnd(i, 3)]; d.position.set((p[0] - .5) * box[0] + M.wob(T * .4, i) * .2, ((p[1] + T * .02 * (1 + p[0])) % 1) * box[1], (p[2] - .5) * box[2]); d.quaternion.copy(cam.quaternion); d.scale.setScalar(taille * (.4 + 1.3 * M.rnd(i, 4))); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; }; return m;
}
// faisceau de projecteur (cône additif)
export function faisceau(h, r0, r1, col = 0xffd9df, k = .12) {
  const g = new THREE.CylinderGeometry(r0, r1, h, 40, 1, true); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: srgb(col).multiplyScalar(k) } }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform vec3 c;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(c*e*pow(u.y,1.4),1.);}' });
  return new THREE.Mesh(g, m);
}
export function spot(col, i, pos, cible, { angle = .5, pen = .6, ombre = 1024, dist = 0 } = {}) {
  const l = new THREE.SpotLight(col, i, dist, angle, pen, 2); l.position.set(...pos); l.target.position.set(...cible); if (ombre) { l.castShadow = true; l.shadow.mapSize.set(ombre, ombre); l.shadow.bias = -.0004; l.shadow.normalBias = .01; l.shadow.camera.near = .5; l.shadow.camera.far = 30; } return l;
}
