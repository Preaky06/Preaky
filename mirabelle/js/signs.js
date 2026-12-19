// Panneaux et enseignes peints sur canvas (police du jeu).
import * as THREE from 'three';

export const FONT = '"Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif';

export function textTexture(lines, o = {}) {
  const w = o.w || 512, h = o.h || 128;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  if (o.bg) {
    g.fillStyle = o.bg;
    g.fillRect(0, 0, w, h);
  }
  if (o.border) {
    g.strokeStyle = o.border;
    g.lineWidth = o.borderW || 10;
    g.strokeRect(g.lineWidth / 2 + 4, g.lineWidth / 2 + 4, w - g.lineWidth - 8, h - g.lineWidth - 8);
  }
  if (o.stripes) {
    for (let x = 0; x < w; x += 18) {
      g.fillStyle = 'rgba(0,0,0,0.06)';
      g.fillRect(x, 0, 2, h);
    }
  }
  const arr = Array.isArray(lines) ? lines : [lines];
  const size = o.size || h * 0.56 / arr.length;
  g.font = `${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  arr.forEach((t, i) => {
    const y = h / 2 + (i - (arr.length - 1) / 2) * size * 1.12;
    let s = size;
    while (g.measureText(t).width > w * 0.9 && s > 10) {
      s -= 2;
      g.font = `${s}px ${FONT}`;
    }
    if (o.outline) {
      g.lineWidth = s * 0.16;
      g.strokeStyle = o.outline;
      g.lineJoin = 'round';
      g.strokeText(t, w / 2, y);
    }
    g.fillStyle = o.fg || '#fff';
    g.fillText(t, w / 2, y);
    g.font = `${size}px ${FONT}`;
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Plaque rectangulaire, posée en monde (x,y,z = centre), tournée de ry.
export function signMesh(lines, width, height, o = {}) {
  const ratio = width / height;
  const th = o.texH || 128;
  const tex = textTexture(lines, { ...o, w: Math.round(th * ratio), h: th });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, transparent: !o.bg, alphaTest: o.bg ? 0 : 0.05 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  if (o.double) {
    const back = mesh.clone();
    back.rotation.y = Math.PI;
    back.position.z = -(o.thick || 0.004);
    mesh.add(back);
  }
  return mesh;
}

export function placeSign(scene, lines, x, y, z, ry, width, height, o = {}) {
  const m = signMesh(lines, width, height, o);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  scene.add(m);
  return m;
}
