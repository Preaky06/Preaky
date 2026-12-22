// La nappe : un champ de hauteur calculé dans une texture, partagé par la nappe et tout ce qui est imprimé dessus.
import * as THREE from 'three';
import { rng } from './util.js';

export const REGION = 26; // côté (unités) de la zone déformable
export const NB = 12; // bosse + traîne

const NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;

export const U = {
  uHT: { value: null },
  uRegion: { value: REGION },
  uWeave: { value: null },
  uC0: { value: new THREE.Color() }, // teinte avant l'onde
  uC1: { value: new THREE.Color() }, // teinte après l'onde
  uWC: { value: new THREE.Vector4(0, 0, 0, 0) }, // centre x,z, rayon, éclat du front
  uPing: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, // x,z,rayon,intensité
  uPingC: { value: new THREE.Color('#3DFFA8') },
  uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
  uFuzz: { value: 0.5 },
};

// ---------- texture de hauteur ----------
export class HeightField {
  constructor(size = 512) {
    this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    U.uHT.value = this.rt.texture;
    this.u = {
      uB: { value: Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 0, 1)) },
      uDir: { value: new THREE.Vector2(0, 1) },
      uWv: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uLip: { value: new THREE.Vector4(0, 0, 1, 0) },
      uRegion: { value: REGION },
      uWrinkle: { value: 0.3 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform vec4 uB[${NB}]; uniform vec2 uDir; uniform vec4 uWv[3]; uniform vec4 uLip; uniform float uRegion, uWrinkle;
        ${NOISE}
        float H(vec2 p){
          float h = .05*(vn(p*.55+3.)-.5) + .035*(vn(vec2(p.x*.35+p.y*.9, p.y*.3-p.x*.12)*1.3)-.5);
          vec2 d=p-uB[0].xy; float al=dot(d,uDir), ac=dot(d,vec2(-uDir.y,uDir.x));
          float r=uB[0].w; float q=(al*al*.72+ac*ac)/(r*r);
          float f=1./(1.+pow(q,1.8)); float s=pow(uB[0].z*f,4.);
          float ld=length(d)+1e-4; vec2 dn=d/ld;
          float fold=(vn(dn*3.1+7.3)-.5)+.6*(vn(dn*6.7+1.7)-.5);
          float ring=4.*f*(1.-f)*exp(-ld*.22);
          for(int i=1;i<${NB};i++){ vec2 e=p-uB[i].xy; float g=dot(e,e)/(uB[i].w*uB[i].w); float a=uB[i].z/(1.+g*g); a*=a; s+=a*a; }
          h+=pow(s,.25)+uB[0].z*uWrinkle*fold*ring;
          for(int i=0;i<3;i++){ float dd=(distance(p,uWv[i].xy)-uWv[i].z); h+=uWv[i].w*(exp(-dd*dd*3.2)-.45*exp(-(dd+1.1)*(dd+1.1)*2.6)); }
          float dl=distance(p,uLip.xy)-uLip.z; h+=uLip.w*exp(-dl*dl*9.);
          return h;
        }
        void main(){ vec2 p=(vUv-.5)*uRegion; float e=uRegion/float(${size})*1.2; float h=H(p);
          float dx=(H(p+vec2(e,0))-h)/e, dz=(H(p+vec2(0,e))-h)/e;
          vec2 b=smoothstep(.5,.44,abs(vUv-.5)); float k=b.x*b.y;
          gl_FragColor=vec4(h*k,dx*k,dz*k,1.); }`,
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(r) { r.setRenderTarget(this.rt); r.render(this.scene, this.cam); }
  /** Hauteur et pente approchées côté JS (bosse + traîne + ondes) pour poser les objets sur la nappe. */
  sample(x, z) {
    const H = (px, pz) => {
      const B = this.u.uB.value; let s = 0;
      for (let i = 0; i < NB; i++) {
        const b = B[i], dx = px - b.x, dz = pz - b.y, g = (dx * dx + dz * dz) / (b.w * b.w);
        s += (b.z / (1 + (i ? g * g : g ** 1.8))) ** 4;
      }
      let h = s ** 0.25;
      for (const w of this.u.uWv.value) { const d = Math.hypot(px - w.x, pz - w.y) - w.z; h += w.w * Math.exp(-d * d * 3.2); }
      return h;
    };
    const h = H(x, z), e = 0.15;
    return { h, dx: (H(x + e, z) - H(x - e, z)) / (2 * e), dz: (H(x, z + e) - H(x, z - e)) / (2 * e) };
  }
}

// ---------- grain textile (carte de normales répétable) ----------
export function makeWeave(n = 512, threads = 44) {
  const R = rng(7), h = new Float32Array(n * n);
  const jx = Array.from({ length: threads }, () => R() * 0.5 + 0.75), jy = Array.from({ length: threads }, () => R() * 0.5 + 0.75);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n) * threads, v = (y / n) * threads, iu = Math.floor(u), iv = Math.floor(v);
    const a = Math.sin(Math.PI * (u - iu)), b = Math.sin(Math.PI * (v - iv));
    const over = (iu + iv) % 2 === 0;
    h[y * n + x] = (over ? a * jx[iu] * (0.55 + 0.45 * b) : b * jy[iv] * (0.55 + 0.45 * a)) + (R() - 0.5) * 0.25;
  }
  const d = new Uint8Array(n * n * 4);
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    d[i] = 128 + (at(x + 1, y) - at(x - 1, y)) * 60; d[i + 1] = 128 + (at(x, y + 1) - at(x, y - 1)) * 60; d[i + 2] = at(x, y) * 200; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  U.uWeave.value = t;
  return t;
}

const VERT_COMMON = /* glsl */ `
uniform sampler2D uHT; uniform float uRegion; varying vec2 vP;
`;
const FRAG_COMMON = /* glsl */ `
uniform sampler2D uHT, uWeave; uniform float uRegion, uFuzz; varying vec2 vP;
uniform vec3 uC0, uC1, uPingC; uniform vec4 uWC, uPing[3], uHole;
${NOISE}
float waveK(vec2 p, vec4 w){ float d=distance(p,w.xy)+(vn(p*1.7)-.5)*.5; return d-w.z; }
`;

/** Branche un MeshStandardMaterial sur le champ de hauteur. kind : 'cloth' | 'print' */
export function patchCloth(mat, kind, extra = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_COMMON}${kind === 'print' ? 'uniform vec4 uPlace; uniform vec2 uSize; varying vec2 vQ;' : ''}`)
      .replace('#include <begin_vertex>', kind === 'print' ? /* glsl */ `
        vec2 q0=position.xz*uSize; float cr=cos(uPlace.z), sr=sin(uPlace.z);
        vP=uPlace.xy+vec2(cr*q0.x+sr*q0.y,-sr*q0.x+cr*q0.y)*uPlace.w; vQ=vec2(position.x+.5,.5-position.z);
        vec4 T=texture2D(uHT,vP/uRegion+.5); vec3 transformed=vec3(vP.x,T.x+.012,vP.y);` : /* glsl */ `
        vP=position.xz; vec4 T=texture2D(uHT,clamp(vP/uRegion+.5,0.,1.)); vec3 transformed=vec3(vP.x,T.x,vP.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_COMMON}${kind === 'print' ? /* glsl */ `
        uniform sampler2D uTex, uTexB; uniform vec3 uInk, uInkB; uniform vec4 uIn, uOut; uniform vec3 uWipe; uniform float uAlpha, uGlow; varying vec2 vQ;` : ''}`)
      .replace('#include <normal_fragment_begin>', /* glsl */ `
        vec4 HT=texture2D(uHT,clamp(vP/uRegion+.5,0.,1.)); vec3 wv=texture2D(uWeave,vP*.62).xyz-vec3(.5,.5,0.);
        vec3 wn=normalize(vec3(-HT.y-wv.x*.9,1.,-HT.z-wv.y*.9)); float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(wn,0.)).xyz); vec3 nonPerturbedNormal=normal;`)
      .replace('#include <color_fragment>', kind === 'print' ? /* glsl */ `
        float a=texture2D(uTex,vQ).a; vec3 ink=uInk;
        if(uWipe.z>.5){ float w=smoothstep(-.22,.22,(uWipe.x-vP.x)+(vn(vP*3.)-.5)*.5); float b=texture2D(uTexB,vQ).a; ink=mix(uInk,uInkB,w); a=mix(a,b,w); }
        a*=smoothstep(.1,-.1,waveK(vP,uIn))*smoothstep(-.1,.1,waveK(vP,uOut))*uAlpha;
        float wv0=texture2D(uWeave,vP*.62).z; a*=.95+.05*smoothstep(.1,.6,wv0);
        if(a<.004) discard; diffuseColor=vec4(ink*(.8+.3*wv0),a);` : /* glsl */ `
        float dh=distance(vP,uHole.xy); vec2 hn=(vP-uHole.xy)/(dh+1e-4); if(dh<uHole.z*(1.+.16*(vn(hn*4.+3.)-.5))) discard;
        float wk=waveK(vP,uWC); vec3 cc=mix(uC1,uC0,smoothstep(-.12,.12,wk));
        float wz=texture2D(uWeave,vP*.62).z; diffuseColor.rgb=cc*(.74+.42*wz)*(.93+.14*vn(vP*2.3));`)
      .replace('#include <emissivemap_fragment>', kind === 'print' ? 'totalEmissiveRadiance+=ink*uGlow;' : /* glsl */ `
        totalEmissiveRadiance+=uC1*uWC.w*(exp(-wk*wk*9.)*1.6+exp(-max(wk,0.)*1.1)*step(0.,wk)*.35);
        for(int i=0;i<3;i++){ float pd=distance(vP,uPing[i].xy)-uPing[i].z; totalEmissiveRadiance+=uPingC*uPing[i].w*(exp(-pd*pd*420.)+.22*exp(-pd*pd*9.)*step(pd,0.)+.06*exp(-pd*pd*3.)); }
        { float ndv=clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.rgb*=1.+uFuzz*pow(1.-ndv,2.5); }`);
  };
  mat.customProgramCacheKey = () => 'cloth-' + kind;
  return mat;
}

export function makeCloth() {
  const n = 260, geo = new THREE.PlaneGeometry(2, 2, n, n);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, half = REGION / 2;
  const warp = (u) => { const a = Math.abs(u); return Math.sign(u) * (a < 0.86 ? (a / 0.86) * half * 0.8 : half * 0.8 + ((a - 0.86) / 0.14) ** 2 * 60); };
  for (let i = 0; i < p.count; i++) p.setXYZ(i, warp(p.getX(i)), 0, warp(p.getZ(i)));
  const mat = patchCloth(new THREE.MeshLambertMaterial({}), 'cloth');
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.receiveShadow = true; m.castShadow = true;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_COMMON}`)
      .replace('#include <begin_vertex>', 'vP=position.xz; vec3 transformed=vec3(vP.x,texture2D(uHT,clamp(vP/uRegion+.5,0.,1.)).x,vP.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform vec4 uHole;')
      .replace('#include <map_fragment>', 'if(distance(vP,uHole.xy)<uHole.z) discard;');
  };
  m.customDepthMaterial = depth;
  return m;
}

/** Impression sur la nappe. L'encre suit les plis. Texture : canal alpha d'un canvas. */
export class Print {
  constructor(scene, tex, { x = 0, z = 0, rot = 0, w = 4, ink = '#ECF1F8', texB = null, inkB = '#FF3B5C', glow = 0 } = {}) {
    const asp = tex.image.width / tex.image.height;
    this.u = {
      uTex: { value: tex }, uTexB: { value: texB || tex }, uInk: { value: new THREE.Color(ink) }, uInkB: { value: new THREE.Color(inkB) },
      uPlace: { value: new THREE.Vector4(x, z, rot, 1) }, uSize: { value: new THREE.Vector2(w, w / asp) },
      uIn: { value: new THREE.Vector4(0, 0, 99, 0) }, uOut: { value: new THREE.Vector4(0, 0, -99, 0) },
      uWipe: { value: new THREE.Vector3(0, 0, texB ? 1 : 0) }, uAlpha: { value: 1 }, uGlow: { value: glow },
    };
    const geo = new THREE.PlaneGeometry(1, 1, 90, 40); geo.rotateX(-Math.PI / 2);
    const mat = patchCloth(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'print', this.u);
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  show(on) { this.mesh.visible = on; return on; }
}

/** Faisceau volumétrique additif (cône le long de -Y, sommet à l'origine, longueur 1, rayon 1 à la base). */
export function makeBeam(color) {
  const geo = new THREE.CylinderGeometry(0.03, 1, 1, 48, 1, true); geo.translate(0, -0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uI: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vY; varying vec3 vN,vV; void main(){ vY=-position.y; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying float vY; varying vec3 vN,vV; uniform vec3 uC; uniform float uI; void main(){ float e=pow(abs(dot(normalize(vN),normalize(vV))),2.2); gl_FragColor=vec4(uC*uI*e*pow(1.-vY,1.3),1.); }',
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; m.frustumCulled = false;
  return m;
}
