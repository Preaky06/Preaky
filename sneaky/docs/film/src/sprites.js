// Images de l'interface du jeu : les modèles du film, rendus un par un sur fond transparent (ombre portée comprise).
// Même méthode que le film : moyenne de N rendus où la lampe, le ciel et l'objectif bougent un peu.
import * as THREE from 'three';
import { makeChip, makeMole, makeOwl, makePawn } from './models.js';
import { STAGE, anchors, stageSprites } from './stage.js';
import { halton, lerp } from './util.js';

// Même ordre que AVATAR_COLORS dans shared/constants.ts.
const PAWNS = ['#ffae2b', '#2fbf8f', '#4c8dff', '#ff5fa8', '#8fcf3c', '#8b63ff', '#33c6de', '#ff7a3d', '#ffd84a', '#efe6d2', '#a9744a', '#f0364f'];

const canvas = document.getElementById('c');
const r = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap;
r.localClippingEnabled = true; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.5, 120);
{ // studio : mêmes boîtes à lumière que le film
  const e = new THREE.Scene(); e.background = new THREE.Color('#05070c');
  const box = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  box(7, 4, 0, 9, 3, '#fff1da', 7); box(2, 9, -9, 3, 3, '#9fc0ff', 3.2); box(2, 9, 9, 4, 1, '#ffb9a0', 2.6); box(10, 1.4, 0, 3.5, 10, '#ffffff', 1.6); box(9, 2.2, -2, 8, 9, '#bcd2ff', 2.4); box(12, 3, 0, 2, -10, '#8aa8ff', 1.4); box(30, 30, 0, -8, 0, '#0b0e16', 1);
  scene.environment = new THREE.PMREMGenerator(r).fromScene(e, 0.02).texture; scene.environmentIntensity = 0.6;
}
const shadowed = (l) => { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0007; l.shadow.normalBias = 0.04; scene.add(l, l.target); return l; };
const key = shadowed(new THREE.SpotLight('#ffe4c2', 3.1, 0, 0.42, 1, 0)); key.shadow.camera.near = 1; key.shadow.camera.far = 50;
const dome = shadowed(new THREE.DirectionalLight('#c3d0ff', 1.5)); { const c = dome.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; c.near = 1; c.far = 50; dome.shadow.normalBias = 0.05; }
const amb = new THREE.AmbientLight('#d5dcff', 0.35), rim = new THREE.DirectionalLight('#9dbbff', 1.7); rim.position.set(5, 6, -9); scene.add(amb, rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#000', opacity: 0.62 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
// Sol invisible qui masque ce qui passe sous la table.
const under = new THREE.Mesh(floor.geometry, new THREE.MeshBasicMaterial({ colorWrite: false })); under.rotation.x = -Math.PI / 2; under.position.y = -0.01; under.renderOrder = -2; floor.renderOrder = -1;
const ground = new THREE.Group(); ground.add(under, floor); scene.add(ground);

const root = new THREE.Group(); scene.add(root);
const eyes = (owl, open) => owl.userData.eyes.forEach((e) => { e.up.rotation.x = lerp(1.32, -0.95, open); e.lo.rotation.x = lerp(Math.PI - 1.3, Math.PI + 0.95, open); e.mat.emissiveIntensity = 0.32 * open; });
const perch = (mole, y = 0.24, spread = 0.62) => { for (const [s, p] of [[-1, mole.userData.pawL], [1, mole.userData.pawR]]) { p.position.set(s * spread, y, 1.12); p.rotation.set(0.55, 0, 0); } mole.userData.glints.forEach((g) => { g.opacity = 0.9; }); };

function chipTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#f4ead2'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#15120e'; x.lineWidth = 12; x.beginPath(); x.arc(256, 256, 196, 0, 7); x.stroke();
  x.strokeStyle = '#d6163a'; x.lineWidth = 62; x.lineCap = 'round'; x.beginPath(); x.moveTo(166, 166); x.lineTo(346, 346); x.moveTo(346, 166); x.lineTo(166, 346); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Hauteur du bord de carte auquel la taupe s'accroche : le corps s'arrête là, les griffes passent devant. */
const EDGE = 0.16;

/** Chaque image : taille, caméra { p, q, fov }, et construction de la scène. */
const SPRITES = {
  mole: { w: 900, h: 780, cam: { p: [0, 1.5, 13], q: [0, 1.19, 0], fov: 12.2 }, floor: false, make(g) { const m = makeMole(); m.userData.head.rotation.set(0.05, -0.16, 0.03); perch(m, 0.2, 0.7);
    const edge = new THREE.Plane(new THREE.Vector3(0, 1, 0), -EDGE); m.userData.head.traverse((o) => { if (o.material) { o.material.clippingPlanes = [edge]; o.castShadow = false; } }); g.add(m); } },
  owl: { w: 720, h: 780, cam: { p: [0, 1.9, 13], q: [0, 1.33, 0], fov: 12.4 }, floor: false, make(g) { const o = makeOwl(); eyes(o, 1); o.rotation.y = -0.2; g.add(o); } },
  chip: { w: 256, h: 220, cam: { p: [0, 4.4, 4.6], q: [0, 0, 0], fov: 11.5 }, make(g) { const c = makeChip(chipTex()); c.position.y = 0.06; c.rotation.y = 0.35; g.add(c); } },
};
PAWNS.forEach((c, i) => { SPRITES[`pawn-${i}`] = { w: 336, h: 432, cam: { p: [0, 3.1, 12], q: [0, 1.0, 0], fov: 11.4 }, make(g) { g.add(makePawn(c)); } }; });

Object.assign(SPRITES, stageSprites(PAWNS, eyes));
function stageCam(aspect) {
  const t = (STAGE.tilt * Math.PI) / 180, q = STAGE.q; cam.fov = STAGE.fov; cam.aspect = aspect; cam.position.set(q[0], q[1] + Math.sin(t) * STAGE.dist, q[2] + Math.cos(t) * STAGE.dist); cam.lookAt(...q); cam.updateProjectionMatrix();
}
window.stageAnchors = () => { stageCam(STAGE.w / STAGE.h); cam.updateMatrixWorld(true); return anchors((v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2, (1 - p.y) / 2]; }); };

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fs = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv;\n' + frag });
const mAcc = fs('uniform sampler2D t; uniform float w; void main(){ vec4 c=texture2D(t,vUv); gl_FragColor=vec4(min(c.rgb,vec3(8.)),c.a)*w; }', { t: { value: null }, w: { value: 1 } });
Object.assign(mAcc, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
const mOut = fs(/* glsl */ `uniform sampler2D t;
  vec3 aces(vec3 x){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
    x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
  void main(){ vec4 c=texture2D(t,vUv); vec3 o=aces(c.rgb/max(c.a,1e-4)*1.6); float l=dot(o,vec3(.2126,.7152,.0722)); o=clamp(mix(vec3(l),o,1.12),0.,1.);
    vec2 e=smoothstep(vec2(0.),vec2(.14),vUv)*smoothstep(vec2(0.),vec2(.14),1.-vUv); c.a=mix(c.a*e.x*e.y,c.a,smoothstep(.62,.72,c.a)); // l'ombre s'éteint avant le bord
    o=mix(o*12.92,1.055*pow(max(o,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,o)); gl_FragColor=vec4(o,c.a); }`, { t: { value: null } });
mOut.blending = THREE.NoBlending;

window.names = Object.keys(SPRITES);
window.renderSprite = async (name, spp = 48, scale = 1) => {
  const s = SPRITES[name], B = s.bleed ?? 1, W = Math.round((s.stage ? STAGE.w * B : s.w) * scale), H = Math.round((s.stage ? STAGE.h : s.h) * scale), half = { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  root.clear(); s.make(root); ground.visible = s.floor !== false;
  const rtS = new THREE.WebGLRenderTarget(W, H, { ...half, type: THREE.HalfFloatType }), rtA = new THREE.WebGLRenderTarget(W, H, { ...half, type: THREE.FloatType, depthBuffer: false });
  r.setSize(W, H, false); if (s.stage) stageCam(W / H); else { cam.aspect = W / H; cam.fov = s.cam.fov; cam.position.set(...s.cam.p); cam.lookAt(...s.cam.q); cam.updateProjectionMatrix(); }
  r.setClearColor(0, 0); r.setRenderTarget(rtA); r.clear();
  for (let i = 0; i < spp; i++) {
    const k = i + 1, a = 2 * Math.PI * halton(k, 13), j = 1.3 * Math.sqrt(halton(k, 11));
    key.position.set(-4 + j * Math.cos(a), 14 + j * Math.sin(a) * 0.4, 8 + j * Math.sin(a)); key.target.position.set(0, 0.8, 0);
    const el = 0.25 + 0.75 * ((i + 0.5) / spp), az = 2 * Math.PI * halton(k, 2), cr = Math.sqrt(1 - el * el); dome.position.set(22 * cr * Math.cos(az), 22 * el, 22 * cr * Math.sin(az)); dome.target.position.set(0, 0.8, 0);
    cam.setViewOffset(W, H, halton(k, 2) - 0.5, halton(k, 3) - 0.5, W, H);
    r.setRenderTarget(rtS); r.setClearColor(0, 0); r.clear(); r.render(scene, cam);
    quad.material = mAcc; mAcc.uniforms.t.value = rtS.texture; mAcc.uniforms.w.value = 1 / spp; r.setRenderTarget(rtA); r.autoClear = false; r.render(qs, qc); r.autoClear = true;
  }
  cam.clearViewOffset(); quad.material = mOut; mOut.uniforms.t.value = rtA.texture; r.setRenderTarget(null); r.clear(); r.render(qs, qc);
  const head = new THREE.Vector3(0, 1.72, 0).project(cam), edge = new THREE.Vector3(0.42, 1.72, 0).project(cam); // repère de la tête du pion, pour y poser l'animal
  rtS.dispose(); rtA.dispose();
  let src = canvas, box = null;
  if (s.stage) { // recadrage au plus juste ; la position est gardée en fraction de la scène
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x2 = c2.getContext('2d', { willReadFrequently: true }); x2.drawImage(canvas, 0, 0); const d = x2.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); const w = Math.min(W, x1 + 2) - x0, h = Math.min(H, y1 + 2) - y0, sw = W / B;
    src = document.createElement('canvas'); src.width = w; src.height = h; src.getContext('2d').drawImage(c2, x0, y0, w, h, 0, 0, w, h);
    box = { x: (x0 - (W - sw) / 2) / sw, y: y0 / H, w: w / sw, h: h / H, pw: w, ph: h };
  }
  const bl = await new Promise((ok) => src.toBlob(ok, 'image/webp', 0.86)), u = new Uint8Array(await bl.arrayBuffer()); let str = ''; for (let i = 0; i < u.length; i += 32768) str += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return { data: btoa(str), box, head: [((head.x + 1) / 2) * 100, ((1 - head.y) / 2) * 100, ((edge.x - head.x) / 2) * 100] };
};
window.__ready = true;
