// Moteur : chaque image finale est la moyenne de N rendus où le temps, l'objectif, la lampe et le ciel bougent un peu.
// → flou de mouvement, profondeur de champ, ombres douces, occlusion ambiante et anticrénelage dans la même passe.
import * as THREE from 'three';
import { DUR, FPS, halton } from './util.js';
import { Story } from './story.js';

const OW = 1080, OH = 1920;
const params = new URLSearchParams(location.search);
const scale = +(params.get('scale') || 1), iscale = +(params.get('iscale') || 1);
const W = Math.round(OW * scale), H = Math.round(OH * scale), IW = Math.round(W * iscale), IH = Math.round(H * iscale);

const fs = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv;\n' + frag });

async function boot() {
  for (const [name, file, w] of [['Bebas', 'bebas-neue-latin-400-normal', 400], ['Space', 'space-grotesk-latin-700-normal', 700], ['Mono', 'jetbrains-mono-latin-700-normal', 700], ['Mono', 'jetbrains-mono-latin-500-normal', 500]]) {
    const f = new FontFace(name, `url(/fonts/${file}.woff2)`, { weight: String(w) }); await f.load(); document.fonts.add(f);
  }
  const canvas = document.getElementById('c');
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.autoClear = true;
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
  const story = new Story(r, { aspect: OW / OH, shadow: +(params.get('shadow') || 1024) });

  const half = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rtS = new THREE.WebGLRenderTarget(IW, IH, { ...half, depthBuffer: true });
  const rtA = new THREE.WebGLRenderTarget(W, H, { ...half, type: THREE.FloatType, depthBuffer: false });
  const bw = Math.round(W / 4), bh = Math.round(H / 4), b = [0, 1, 2, 3, 4, 5].map((i) => new THREE.WebGLRenderTarget(bw >> (i >> 1), bh >> (i >> 1), { ...half, depthBuffer: false }));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (mat, rt, clear = true) => { quad.material = mat; r.setRenderTarget(rt); r.autoClear = clear; r.render(qs, qc); r.autoClear = true; };

  const mAcc = fs('uniform sampler2D t; uniform vec2 o; uniform float w; void main(){ gl_FragColor=vec4(min(texture2D(t,vUv+o).rgb,vec3(24.))*w,1.); }', { t: { value: rtS.texture }, o: { value: new THREE.Vector2() }, w: { value: 1 } });
  mAcc.blending = THREE.CustomBlending; mAcc.blendSrc = THREE.OneFactor; mAcc.blendDst = THREE.OneFactor; mAcc.blendEquation = THREE.AddEquation; mAcc.transparent = true;
  const mBright = fs('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) for(int j=0;j<4;j++) c+=min(texture2D(t,vUv+(vec2(i,j)-1.5)*px).rgb,vec3(8.)); c/=16.; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.,3.2,l),1.); }', { t: { value: rtA.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) } });
  const mBlur = fs('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-8;i<=8;i++){ float w=exp(-float(i*i)/26.); c+=texture2D(t,vUv+d*float(i)).rgb*w; s+=w; } gl_FragColor=vec4(c/s,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
  const mPost = fs(/* glsl */ `
    uniform sampler2D t,b0,b1,b2; uniform float exposure,seed,vig,bloom,flash; uniform vec2 res; uniform vec3 flashC;
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+seed*.0137); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 aces(vec3 x){ // ACES filmique (approximation de Stephen Hill)
      mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
    void main(){ vec2 c=vUv-.5; float r2=dot(c*vec2(.8,1.),c*vec2(.8,1.)); vec2 ca=c*r2*.006;
      vec3 x=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b);
      vec2 p=1./res; vec3 n=texture2D(t,vUv+vec2(p.x,0.)).rgb+texture2D(t,vUv-vec2(p.x,0.)).rgb+texture2D(t,vUv+vec2(0.,p.y)).rgb+texture2D(t,vUv-vec2(0.,p.y)).rgb; x=max(x+(x-n*.25)*.35,0.);
      x+=(texture2D(b0,vUv).rgb*.5+texture2D(b1,vUv).rgb*.35+texture2D(b2,vUv).rgb*.3)*bloom;
      x*=exposure*(1.-vig*smoothstep(.06,.5,r2)); x=mix(x,flashC*3.,flash);
      vec3 o=aces(x*1.55); float l=dot(o,vec3(.2126,.7152,.0722)); o=mix(vec3(l),o,1.02);
      o=mix(o*12.92,1.055*pow(max(o,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,o));
      vec2 g=floor(vUv*res/max(1.,res.x/1080.)); float gr=(h(g)+h(g+91.7)-1.); o+=gr*(.028+.022*(1.-l));
      gl_FragColor=vec4(o,1.); }`, { t: { value: rtA.texture }, b0: { value: b[0].texture }, b1: { value: b[2].texture }, b2: { value: b[4].texture }, exposure: { value: 1 }, seed: { value: 0 }, vig: { value: 0.8 }, bloom: { value: 1 }, flash: { value: 0 }, flashC: { value: new THREE.Color('#fff') }, res: { value: new THREE.Vector2(W, H) } });

  window.renderFrame = (t, spp = 16) => {
    r.setRenderTarget(rtA); r.setClearColor(0, 0); r.clear(); r.setClearColor(0, 1);
    const n = Math.max(1, Math.round(spp * (spp > 2 ? story.sppFactor(t) : 1))), shutter = 0.55 / FPS;
    for (let i = 0; i < n; i++) {
      const k = i + 1, ts = t + ((i + 0.5) / n - 0.5) * shutter;
      const jx = halton(k, 2) - 0.5, jy = halton(k, 3) - 0.5;
      const lr = Math.sqrt(halton(k, 5)), la = 2 * Math.PI * halton(k, 7);
      story.update(Math.max(0, ts), {
        px: [jx / IW, jy / IH], lens: [lr * Math.cos(la), lr * Math.sin(la)],
        lamp: [halton(k, 11), halton(k, 13)], dome: [(i + 0.5) / n, halton(k, 2)],
      });
      story.heights.render(r); r.setRenderTarget(rtS); r.render(story.scene, story.camera);
      mAcc.uniforms.w.value = 1 / n; mAcc.uniforms.o.value.set(jx / IW, jy / IH).multiplyScalar(1); pass(mAcc, rtA, false);
    }
    const look = story.look(t);
    pass(mBright, b[0]);
    for (let l = 0; l < 3; l++) { const a = b[l * 2], c = b[l * 2 + 1], src = l ? b[l * 2 - 2] : a, s = 1.35;
      mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(s / a.width, 0); pass(mBlur, c);
      mBlur.uniforms.t.value = c.texture; mBlur.uniforms.d.value.set(0, s / a.height); pass(mBlur, a); }
    const p = mPost.uniforms; p.exposure.value = look.exposure; p.seed.value = Math.round(t * FPS) % 997; p.vig.value = look.vig; p.bloom.value = look.bloom; p.flash.value = look.flash; p.flashC.value.set(look.flashC || '#ffffff');
    pass(mPost, null);
    return n;
  };
  window.DUR = DUR; window.FPS = FPS; window.story = story; window.THREE_ = THREE; window.__ready = true;
  window.grab = async (type = 'image/jpeg', q = 0.96) => { const bl = await new Promise((res) => canvas.toBlob(res, type, q)); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
}
boot().catch((e) => { window.__error = String(e.stack || e); console.error(e); });
