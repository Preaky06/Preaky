// Moteur 3D : chaque image finale est la moyenne de N rendus. Entre deux rendus on décale l'heure (flou de
// mouvement), l'optique (profondeur de champ, anticrénelage) et les lumières (ombres douces de lumières étendues).
import * as THREE from 'three';
import opentype from 'opentype.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { THREE };

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const E = {
  io: (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  io5: (x) => (x < .5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  out5: (x) => 1 - Math.pow(1 - x, 5),
  expo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  in: (x) => x * x * x,
  in2: (x) => x * x,
  sine: (x) => .5 - .5 * Math.cos(Math.PI * x),
  back: (x, s = 1.6) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
  // ressort amorti : d'autant plus vif que f est grand
  spring: (x, f = 2.4, d = 5.5) => (x <= 0 ? 0 : 1 - Math.exp(-d * x) * Math.cos(2 * Math.PI * f * x * .5)),
};
export const an = (t, a, b, e = E.io) => e(prog(t, a, b));
export const mix = (t, a, b, v0, v1, e = E.io) => lerp(v0, v1, an(t, a, b, e));
export const rnd = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + 74.7) * 43758.5453123; return s - Math.floor(s); };
export const srnd = (i, j = 0) => rnd(i, j) * 2 - 1;
// bruit lisse 1D
export const wob = (t, k) => Math.sin(t * 1.31 + k * 7.3) * .5 + Math.sin(t * 2.17 + k * 3.1) * .3 + Math.sin(t * .71 + k * 11.9) * .2;
// valeur interpolée entre clés [[t, v, ease], ...] ; v nombre ou tableau
export function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) {
    const u = (ks[i][2] || E.io)((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])), a = ks[i - 1][1], b = ks[i][1];
    return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], u)) : lerp(a, b, u);
  }
  return ks[ks.length - 1][1];
}
export const srgb = (h) => new THREE.Color(h);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export let W, H, PORT, FPS = 30, R;
let fonts = {}, texs = {};

export async function init(w, h) {
  W = w; H = h; PORT = h > w;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.style.cssText = `width:${w}px;height:${h}px;display:block`;
  document.body.append(cv);
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.setSize(w, h, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.autoClear = true;
  const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  RT.scene = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true });
  RT.acc = new THREE.WebGLRenderTarget(w, h, { ...o });
  let bw = w, bh = h; RT.down = []; RT.up = [];
  for (let i = 0; i < 6; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); RT.down.push(new THREE.WebGLRenderTarget(bw, bh, o)); RT.up.push(new THREE.WebGLRenderTarget(bw, bh, o)); }
  makePost();
}
export async function font(name, url) { const b = await (await fetch(url)).arrayBuffer(); fonts[name] = opentype.parse(b); }
export async function tex(url, { srgb: s = true, aniso = 8, mip = true } = {}) {
  if (texs[url]) return texs[url];
  const bm = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY' });
  const t = new THREE.Texture(bm); t.flipY = false; t.colorSpace = s ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true;
  t.userData = { w: bm.width, h: bm.height };
  return (texs[url] = t);
}
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { g, w, h, draw }; return t;
}

// --- géométries -----------------------------------------------------------------------------------------------
export function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s;
}
export function planarUV(g, w, h) { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / w + .5; uv[2 * i + 1] = p.getY(i) / h + .5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
export function slab(w, h, d, r, bevel = .01, seg = 3) {
  const g = new THREE.ExtrudeGeometry(roundRect(w - 2 * bevel, h - 2 * bevel, r - bevel), { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 14 });
  g.translate(0, 0, -d / 2 + bevel); return g;
}
export function card(w, h, r) { return planarUV(new THREE.ShapeGeometry(roundRect(w, h, r), 14), w, h); }
export const std = (o) => new THREE.MeshStandardMaterial(o);
export const phys = (o) => new THREE.MeshPhysicalMaterial(o);

// texte extrudé : renvoie un groupe, une maille par lettre (userData.w = largeur totale) ; size = hauteur des capitales
export function text3D(str, { font: f = 'anton', size = 1, depth = .2, bevel = .018, mat, side, track = 0, align = 'center', seg = 8 } = {}) {
  const F = fonts[f], cap = F.charToGlyph('H').getBoundingBox().y2, k = size / cap, grp = new THREE.Group(); let x = 0; const L = [];
  const gl = F.stringToGlyphs(str);
  gl.forEach((g, i) => {
    const adv = g.advanceWidth * k + track * size;
    if (g.path.commands.length) {
      const sp = new THREE.ShapePath();
      for (const c of g.getPath(0, 0, F.unitsPerEm).commands) {
        if (c.type === 'M') sp.moveTo(c.x * k, -c.y * k); else if (c.type === 'L') sp.lineTo(c.x * k, -c.y * k);
        else if (c.type === 'Q') sp.quadraticCurveTo(c.x1 * k, -c.y1 * k, c.x * k, -c.y * k); else if (c.type === 'C') sp.bezierCurveTo(c.x1 * k, -c.y1 * k, c.x2 * k, -c.y2 * k, c.x * k, -c.y * k);
        else if (c.type === 'Z' && sp.currentPath) sp.currentPath.closePath();
      }
      const area = sp.subPaths.map((p) => THREE.ShapeUtils.area(p.getPoints(seg))), big = area.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
      const shapes = [], holes = [];
      sp.subPaths.forEach((p, j) => { const pts = p.getPoints(seg); if (Math.sign(area[j]) === Math.sign(big)) shapes.push(new THREE.Shape(pts)); else holes.push(new THREE.Path(pts)); });
      holes.forEach((h) => { const q = h.getPoints()[0]; const s = shapes.find((s) => inside(q, s.getPoints())) || shapes[0]; s.holes.push(h); });
      let geo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel * size, bevelSize: bevel * size, bevelOffset: -bevel * size * .6, bevelSegments: 3, curveSegments: seg }); geo = toCreasedNormals(geo, .7);
      geo.computeBoundingBox(); const cx = (geo.boundingBox.min.x + geo.boundingBox.max.x) / 2; geo.translate(-cx, 0, -depth / 2);
      const m = new THREE.Mesh(geo, side ? [mat, side] : mat); m.castShadow = m.receiveShadow = true; m.position.x = x + cx; m.userData = { i, ch: str[i], x0: x + cx, cx }; grp.add(m); L.push(m);
    }
    const nx = gl[i + 1]; x += adv + (nx ? F.getKerningValue(g, nx) * k : 0);
  });
  x -= track * size; const off = align === 'center' ? -x / 2 : align === 'right' ? -x : 0;
  L.forEach((m) => { m.position.x += off; m.userData.x0 += off; });
  grp.userData = { w: x, letters: L, size }; return grp;
}
function inside(p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > p.y) !== (poly[j].y > p.y) && p.x < ((poly[j].x - poly[i].x) * (p.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) c = !c; return c; }

// --- éclairage d'ambiance (panneaux de studio) -----------------------------------------------------------------
export function studio(panels, base = 0x050305) {
  const s = new THREE.Scene(); s.background = srgb(base);
  for (const [x, y, z, w, h, col, k] of panels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: srgb(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const pm = new THREE.PMREMGenerator(R), t = pm.fromScene(s, .02).texture; return t;
}

// --- sol réfléchissant -----------------------------------------------------------------------------------------
export class Floor {
  constructor({ size = 60, color = 0x0a0507, rough = .008, strength = .55, y = 0, tint = 0xffffff, mat = {} } = {}) {
    this.y = y; this.rough = rough; this.rt = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false;
    const m = std({ color, roughness: .6, metalness: 0, envMapIntensity: .3, ...mat }), self = this; this.u = { tRef: { value: this.rt.texture }, uK: { value: strength }, uTint: { value: srgb(tint) }, uM: { value: new THREE.Matrix4() }, uJ: { value: new THREE.Vector2() } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, self.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec4 vRP;uniform mat4 uM;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vRP=uM*vec4(vWP,1.);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec4 vRP;uniform sampler2D tRef;uniform float uK;uniform vec2 uJ;uniform vec3 uTint;')
        .replace('#include <opaque_fragment>', 'vec3 rv=normalize(cameraPosition-vWP);float fr=.3+.7*pow(1.-clamp(rv.y,0.,1.),2.5);vec3 rf=texture2D(tRef,vRP.xy/vRP.w*.5+.5+uJ).rgb;outgoingLight+=rf*uK*fr*uTint;\n#include <opaque_fragment>');
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.y = y; this.mesh.receiveShadow = true;
  }
  render(scene, cam, j) {
    const c = this.cam, y = this.y, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld);
    const f = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot);
    p.y = 2 * y - p.y; f.y = -f.y; up.y = -up.y;
    c.position.copy(p); c.up.copy(up); c.lookAt(p.clone().add(f)); c.updateMatrix(); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[8] *= -1; c.near = cam.near; c.far = cam.far;
    this.u.uM.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse); const a = j[1] * 6.283, r = Math.sqrt(j[0]) * this.rough; this.u.uJ.value.set(Math.cos(a) * r * H / W, Math.sin(a) * r * 1.6);
    // plan proche oblique : coupe tout ce qui passe sous le sol
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, y - .003, 0)).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements, q = new THREE.Vector4();
    q.x = (Math.sign(cp.x) + e[8]) / e[0]; q.y = (Math.sign(cp.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.mesh.visible = false; R.setRenderTarget(this.rt); R.render(scene, c); this.mesh.visible = true; R.shadowMap.needsUpdate = false;
  }
}

// --- rendu -----------------------------------------------------------------------------------------------------
const RT = {}; let post = {};
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), quadScene = new THREE.Scene(); quad.frustumCulled = false; quadScene.add(quad);
const sm = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
function pass(m, rt) { quad.material = m; R.setRenderTarget(rt); R.render(quadScene, quadCam); }
function makePost() {
  post.add = sm('uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,vUv).rgb,vec3(24.))*k,1.);}', { t: { value: null }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
  post.down = sm(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(t,vUv).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(t,vUv+o*px).rgb*.1875;}
    if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.8,l);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
  post.up = sm(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){float s=i<2?-1.:1.;vec2 o=(i==0||i==2)?vec2(s,0.):vec2(0.,s);c+=texture2D(t,vUv+o*px).rgb*2.;}for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(t,vUv+o*px).rgb;}
    gl_FragColor=vec4(c/16.*k+texture2D(b,vUv).rgb,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .85 } });
  post.final = sm(`uniform sampler2D t,b;uniform float expo,bloom,vig,grain,seed,ca,fade,flash,sat;uniform vec3 fcol,lift,gain;uniform vec2 res;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    float h(vec2 p){p=fract(p*vec2(443.897,441.423)+seed);p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
    void main(){vec2 d=vUv-.5;vec2 o=d*dot(d,d)*ca;vec3 c=vec3(texture2D(t,vUv+o).r,texture2D(t,vUv).g,texture2D(t,vUv-o).b);
    c+=texture2D(b,vUv).rgb*bloom;c*=expo;float a=res.x/res.y;vec2 q=d*vec2(min(a,1.),min(1./a,1.))*1.6;c*=mix(1.,smoothstep(1.25,.25,length(q)),vig);
    c=c*gain+lift;float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,sat),0.);float mx=max(max(c.r,c.g),max(c.b,1e-4));vec3 hp=c/mx*aces(vec3(mx)).r;float bl=smoothstep(2.,14.,mx);hp=mix(hp,vec3(aces(vec3(mx)).r),bl*.55);c=mix(hp,aces(c),.3);c=pow(c,vec3(1./2.2));c=mix(c,fcol,flash);c*=1.-fade;
    c+=(h(vUv*res*.5)-.5)*grain;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, b: { value: null }, expo: { value: 1 }, bloom: { value: .1 }, vig: { value: .6 }, grain: { value: .03 }, seed: { value: 0 }, ca: { value: .02 }, fade: { value: 0 }, flash: { value: 0 }, sat: { value: 1 }, fcol: { value: new THREE.Color(1, 1, 1) }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, res: { value: new THREE.Vector2(W, H) } });
}

/* scène : { scene, cam, update(t), lights:[{l, r}] (r = rayon de la source), floor, fx(t) → réglages d'image, focus, ap } */
export function renderFrame(film, f, N = 12, shutter = .5) {
  const t0 = f / FPS, S = film.at(t0 + shutter / FPS * .5);
  R.setRenderTarget(RT.acc); R.setClearColor(0, 1); R.clear();
  for (let k = 0; k < N; k++) {
    const jt = (k + rnd(k, 5) * .8 + .1) / N, t = t0 + jt * shutter / FPS;
    S.update(t); const cam = S.cam; cam.aspect = W / H;
    const j = [halton(k + 1, 2), halton(k + 1, 3)], j2 = [halton(k + 1, 5), halton(k + 1, 7)], j3 = [halton(k + 7, 2), halton(k + 11, 3)];
    // objectif : disque d'ouverture, plan net conservé
    const ap = S.ap || 0, foc = S.focus || 10, r = Math.sqrt(j2[0]) * ap, a = j2[1] * Math.PI * 2, lx = Math.cos(a) * r, ly = Math.sin(a) * r;
    cam.updateMatrixWorld(); const base = cam.matrixWorld.clone();
    const top = Math.tan(cam.fov * Math.PI / 360) * cam.near, right = top * cam.aspect, sx = lx * cam.near / foc, sy = ly * cam.near / foc, px = (j[0] - .5) * 2 * right / W, py = (j[1] - .5) * 2 * top / H;
    cam.matrixWorld.multiply(new THREE.Matrix4().makeTranslation(lx, ly, 0)); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    cam.projectionMatrix.makePerspective(-right - sx + px, right - sx + px, top - sy + py, -top - sy + py, cam.near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
    const undo = [];
    for (const L of S.lights || []) { const l = L.l, rr = Math.sqrt(j3[0]) * L.r, aa = j3[1] * 6.283; undo.push([l, l.position.clone()]); const dir = l.position.clone().sub(l.target ? l.target.position : new THREE.Vector3()).normalize(), u = new THREE.Vector3(0, 1, .01).cross(dir).normalize(), v = dir.clone().cross(u); l.position.addScaledVector(u, Math.cos(aa) * rr).addScaledVector(v, Math.sin(aa) * rr); }
    R.shadowMap.needsUpdate = true;
    if (S.floor && S.floor.mesh.parent && S.floor.mesh.visible) S.floor.render(S.scene, cam, [halton(k + 3, 3), halton(k + 3, 5)]);
    R.setRenderTarget(RT.scene); R.render(S.scene, cam);
    for (const [l, p] of undo) l.position.copy(p);
    cam.matrixAutoUpdate = true; cam.matrixWorldAutoUpdate = true; cam.matrixWorld.copy(base);
    post.add.uniforms.t.value = RT.scene.texture; post.add.uniforms.k.value = 1 / N; const ac = R.autoClear; R.autoClear = false; pass(post.add, RT.acc); R.autoClear = ac;
  }
  let src = RT.acc; RT.down.forEach((d, i) => { const u = post.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.th.value = i ? 0 : (S.th || 1); pass(post.down, d); src = d; });
  for (let i = RT.down.length - 2; i >= 0; i--) { const u = post.up.uniforms; const s = i === RT.down.length - 2 ? RT.down[i + 1] : RT.up[i + 1]; u.t.value = s.texture; u.b.value = RT.down[i].texture; u.px.value.set(1 / s.width, 1 / s.height); pass(post.up, RT.up[i]); }
  const u = post.final.uniforms, fx = { expo: 1, bloom: .12, vig: .55, grain: .035, ca: .008, fade: 0, flash: 0, sat: 1.05, ...(S.fx ? S.fx(t0) : {}) };
  for (const k in fx) if (k !== 'fcol') u[k].value = fx[k]; if (fx.fcol) u.fcol.value.setRGB(...fx.fcol);
  u.t.value = RT.acc.texture; u.b.value = RT.up[0].texture; u.seed.value = rnd(f, 3); u.res.value.set(W, H); pass(post.final, null);
}
