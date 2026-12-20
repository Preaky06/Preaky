// Les balades de Tibo : point d'entrée, boucle de jeu et enchaînement des écrans.
import * as THREE from 'three';
import { buildWorld, buildSky } from './world.js';
import { groundAt } from './terrain.js';
import { zoneAt, SPAWN, TITLE_SPOT, BUS_STOPS } from './layout.js';
import { Grass } from './grass.js';
import { Player, CamRig } from './player.js';
import { People, Dog, Ducks, Butterflies } from './npcs.js';
import { Pieces, Treasure, PIECES, DIG, drawing } from './pieces.js';
import { Ball } from './ball.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { UI, SECRETS, plural } from './ui.js';
import { MiniMap } from './minimap.js';
import { smoothstep, lerp, damp } from './util.js';

const KEY = 'mirabelle-tibo-v2';
const DEFAULTS = { pieces: {}, secrets: {}, visited: {}, dug: false, pos: null, music: true, sfx: true };

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}
function normalize(s) {
  return { ...DEFAULTS, ...s, pieces: { ...(s.pieces || {}) }, secrets: { ...(s.secrets || {}) }, visited: { ...(s.visited || {}) } };
}

async function start(hotData) {
  const state = normalize(hotData && hotData.pieces ? hotData : readSaved());
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* stockage indisponible */ }
  };
  window.claude?.hot?.snapshot?.(() => state);

  const ui = new UI(state);
  ui.refreshCounts();
  ui.setSoundIcons();

  // ---------- Rendu ----------
  const canvas = document.getElementById('c');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    ui.el.loadText.textContent = "Ton navigateur n'arrive pas à afficher la 3D (WebGL). Essaie avec Chrome, Firefox, Safari ou Edge à jour.";
    return;
  }
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  let pr = Math.min(devicePixelRatio || 1, isTouch ? 1.5 : 1.75);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // brume claire et bleutée : les lointains se fondent dans le ciel
  const FOG = new THREE.Color('#bfe6f2');
  scene.background = FOG;
  scene.fog = new THREE.Fog(FOG, 70, 380);
  const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 480);
  const sunDir = new THREE.Vector3(0.5, 0.72, 0.42).normalize();
  scene.add(new THREE.HemisphereLight('#cdeeff', '#86a84e', 1.5));
  const sun = new THREE.DirectionalLight('#fff2d8', 2.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  const sc = sun.shadow.camera;
  sc.left = -44; sc.right = 44; sc.top = 44; sc.bottom = -44; sc.near = 5; sc.far = 320;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  try { await Promise.race([document.fonts.load('40px "Lilita One"'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* police de secours */ }

  // ---------- Monde ----------
  const world = await buildWorld(scene, (f, t) => ui.progress(f, t));
  const skyTick = buildSky(scene, sunDir);
  const col = world.col;
  const player = new Player(scene, col);
  const rig = new CamRig(camera, col);
  const people = new People(scene, col);
  const dog = new Dog(scene, col, SPAWN.x + 0.8, SPAWN.z - 1.6);
  const ducks = new Ducks(scene);
  const flies = new Butterflies(scene, [[-153, 6], [-9, 58], [9, 58], [-86, 101], [-6.5, -71], [-100, -90], [40, 80], [-50, 40]]);
  const pieces = new Pieces(scene, world.W, world.spots, state.pieces);
  const chest = new Treasure(scene);
  if (state.dug) chest.showOpen();
  else if (PIECES.every((d) => state.pieces[d.id])) chest.reveal();
  const ball = new Ball(scene, col, world.W.stadium);
  const inter = world.inter;
  const map = new MiniMap(col, inter.footprints());
  map.treasure = PIECES.every((d) => state.pieces[d.id]);
  ui.progress(0.97, 'L\'herbe des prés');
  await new Promise((r) => requestAnimationFrame(r));
  const grass = new Grass(scene, col, isTouch ? { radius: 17, spacing: 0.6 } : { radius: 24, spacing: 0.55 });
  ui.progress(1, 'Le vieux dessin');
  await new Promise((r) => requestAnimationFrame(r));
  drawing();
  const snd = new Sound();
  snd.musicOn = state.music;
  snd.sfxOn = state.sfx;
  const input = new Input(canvas, ui.el);

  // ---------- Écran titre ----------
  const titleCam = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  // Tibo de trois quarts dos sur la colline, la ville en contrebas.
  const titlePose = (t) => {
    const p = player.pos;
    const portrait = camera.aspect < 0.8;
    const sway = Math.sin(t * 0.22) * 0.25;
    if (portrait) {
      titleCam.pos.set(p.x + 6.2 + sway * 0.5, p.y + 2.6, p.z - 0.3);
      titleCam.look.set(p.x - 20, p.y - 9.9, p.z - 1.4);
    } else {
      titleCam.pos.set(p.x + 4.2 + sway, p.y + 2.0 + Math.sin(t * 0.31) * 0.06, p.z - 0.8);
      titleCam.look.set(p.x - 25, p.y - 4.4, p.z - 4.2);
    }
    // jamais sous le sol de la colline
    const gy = groundAt(titleCam.pos.x, titleCam.pos.z) + 1.4;
    if (titleCam.pos.y < gy) titleCam.pos.y = gy;
  };
  const toTitleSpot = () => {
    player.place(TITLE_SPOT.x, TITLE_SPOT.z, TITLE_SPOT.facing);
    dog.pos.set(TITLE_SPOT.x + 0.2, player.pos.y, TITLE_SPOT.z - 1.3);
  };
  toTitleSpot();
  let mode = 'title';
  let lodTimer = 0, digT = 0;
  let t = 0, last = performance.now();
  let trans = null;
  let zoneId = null, zoneTimer = 0, saveTimer = 0, birdTimer = 3, quackTimer = 4, helpTimer = 0;
  let scopeView = null, inside = null, busTo = null, washT = 0;
  let fpsAcc = 0, fpsN = 0, tuned = false;

  const events = {
    jump: () => snd.jump(),
    land: () => snd.land(),
    step: (k, a) => { snd.stepSound(k, a); if (k === 'water' && Math.random() < 0.3) snd.splash(); },
    kick: () => { if (performance.now() - (events._k || 0) > 200) { snd.kick(); events._k = performance.now(); } },
    goal: () => {
      snd.cheer();
      ui.note('But !', 'Le public imaginaire est en délire.');
      secret('goal');
    },
  };

  function secret(id) {
    if (state.secrets[id]) return;
    state.secrets[id] = Date.now();
    save();
    const s = SECRETS.find((x) => x.id === id);
    setTimeout(() => { snd.sparkle(); ui.note('Petit secret découvert !', `${s.name} (${Object.keys(state.secrets).length}/${SECRETS.length})`); }, 1400);
  }

  function showPlayUI(on) {
    ui.el.hud.hidden = !on;
    ui.el.touch.hidden = !(on && isTouch);
    ui.el.title.hidden = on;
    input.enabled = on;
  }

  function startPlay() {
    if (mode !== 'title') return;
    snd.init();
    snd.click();
    ui.close();
    const at = state.pos || [SPAWN.x, SPAWN.z, SPAWN.facing];
    showPlayUI(true);
    ui.el.fade.classList.add('on');
    mode = 'trans';
    setTimeout(() => {
      player.place(at[0], at[1], at[2] ?? SPAWN.facing);
      dog.pos.set(player.pos.x - 1, player.pos.y, player.pos.z - 1);
      rig.snap(player);
      camera.position.copy(rig.desired(player));
      camera.lookAt(rig.target);
      ui.el.fade.classList.remove('on');
      mode = 'play';
      zoneId = null;
    }, 480);
    helpTimer = 9;
    ui.setHint(isTouch ? 'Joystick pour marcher, glisse l\'écran pour regarder autour.' : 'ZQSD ou flèches pour marcher, Maj pour courir, Espace pour sauter. Glisse la souris pour tourner la caméra.');
  }

  function goTitle() {
    ui.close();
    exitScope();
    state.pos = [player.pos.x, player.pos.z, player.facing];
    save();
    toTitleSpot();
    showPlayUI(false);
    ui.prompt(null);
    ui.refreshCounts();
    mode = 'title';
  }

  function resetGame() {
    state.pieces = {};
    state.secrets = {};
    state.visited = {};
    state.dug = false;
    state.pos = null;
    save();
    pieces.reset();
    chest.reset();
    map.treasure = false;
    ui.newOnes.clear();
    ui.refreshCounts();
    goTitle();
  }

  // ---------- Interactions ----------
  function currentAction() {
    if (chest.near(player.pos)) return { label: 'Creuser', run: () => doThing({ kind: 'dig' }) };
    for (const it of world.interact) {
      if (Math.abs(player.pos.y - (it.y ?? player.pos.y)) > 2.5) continue;
      if (Math.hypot(player.pos.x - it.x, player.pos.z - it.z) < it.r) return { label: it.label, run: () => doThing(it) };
    }
    if (dog.pos.distanceTo(player.pos) < 1.8) return { label: 'Caresser Biscotte', run: () => doThing({ kind: 'pet' }) };
    return null;
  }

  let tvOn = false;
  function doThing(it) {
    switch (it.kind) {
      case 'bell':
        snd.bell();
        rig.shake = 0.5;
        ui.note('Ding… dong !', 'La cloche résonne dans tout le bois.');
        secret('bell');
        break;
      case 'wish':
        snd.sparkle();
        ui.note('Un vœu', 'Tu lances un caillou dans l\'eau et tu fais un vœu. Chut, c\'est secret !');
        secret('wish');
        break;
      case 'telescope':
        enterScope(it);
        secret('scope');
        break;
      case 'pet':
        snd.bark();
        dog.bark = 0.6;
        ui.note('Biscotte', 'Elle te lèche la main. Ouaf !');
        secret('pet');
        break;
      case 'tv': {
        tvOn = !tvOn;
        const m = world.W.tvScreen?.material;
        if (m) { m.emissive.set(tvOn ? '#7fd0ff' : '#000000'); m.emissiveIntensity = tvOn ? 0.9 : 0; m.color.set(tvOn ? '#9adfff' : '#15171a'); }
        snd.click();
        if (tvOn) { ui.note('La télé', 'C\'est l\'heure du dessin animé du goûter !'); secret('tv'); }
        break;
      }
      case 'horn':
        snd.horn();
        rig.shake = 0.25;
        ui.note('Tchou-tchou !', 'La locomotive te répond d\'un grand coup de klaxon.');
        secret('horn');
        break;
      case 'crepe':
        snd.pickup();
        ui.note('Crêpe au sucre', 'Encore chaude, avec plein de sucre. Miam !');
        secret('crepe');
        break;
      case 'bus':
        ui.renderBus(it.stop);
        ui.show('bus');
        break;
      case 'dig':
        if (chest.dig()) {
          snd.dig();
          rig.focus = new THREE.Vector3(DIG.x, chest.y + 0.8, DIG.z);
          player.facing = Math.atan2(DIG.x - player.pos.x, DIG.z - player.pos.z);
          ui.prompt(null);
          mode = 'dig';
        }
        break;
    }
  }

  // Le bus : fondu au noir, Tibo descend à l'arrêt choisi.
  function takeBus(id) {
    const s = BUS_STOPS.find((x) => x.id === id);
    if (!s) return;
    ui.close();
    snd.bus();
    ui.el.fade.classList.add('on');
    mode = 'trans';
    busTo = s;
    setTimeout(() => {
      player.place(s.out[0], s.out[1], s.ry + Math.PI);
      dog.pos.set(player.pos.x - 1, player.pos.y, player.pos.z - 1);
      rig.snap(player);
      camera.position.copy(rig.desired(player));
      camera.lookAt(rig.target);
      ui.el.fade.classList.remove('on');
      mode = 'play';
      zoneId = null;
      busTo = null;
    }, 900);
  }
  ui.onBus = takeBus;

  function enterScope(it) {
    mode = 'scope';
    scopeView = { yaw: Math.atan2(0 - it.x, 0 - it.z), pitch: -0.03, x: it.x, z: it.z, y: world.W.belvedere.y + 1.55 };
    ui.el.scope.hidden = false;
    ui.prompt(null);
    camera.fov = 16;
    camera.updateProjectionMatrix();
  }
  function exitScope() {
    if (!scopeView) return;
    scopeView = null;
    ui.el.scope.hidden = true;
    camera.fov = 52;
    camera.updateProjectionMatrix();
    if (mode === 'scope') mode = 'play';
  }

  function onPick(def) {
    state.pieces[def.id] = Date.now();
    ui.newOnes.add(def.id);
    ui.sel = def.id;
    save();
    snd.pickup();
    const n = ui.count();
    ui.toast(def, n);
    ui.refreshCounts();
    if (n === PIECES.length) {
      map.treasure = true;
      chest.reveal();
      setTimeout(() => {
        snd.fanfare();
        ui.sel = '_all';
        ui.note('Le dessin est complet !', 'Une croix rouge au pied du Vieux Chêne, dans la Grande Forêt… C\'est là qu\'il faut creuser !');
      }, 1500);
    }
  }

  function onTreasure() {
    state.dug = true;
    save();
    snd.fanfare();
    setTimeout(() => {
      document.getElementById('doneSecrets').textContent = `Petits secrets découverts : ${Object.keys(state.secrets).length} sur ${SECRETS.length}.`;
      ui.show('done');
      ui.confetti();
    }, 900);
  }

  // ---------- Boutons et touches ----------
  const on = (id, f) => document.getElementById(id).addEventListener('click', (e) => { snd.click(); f(e); });
  on('play', startPlay);
  on('titleBag', () => { snd.init(); ui.show('bag'); });
  on('titleHelp', () => ui.show('help'));
  on('titleSound', () => { snd.init(); state.music = !state.music; snd.setMusic(state.music); ui.setSoundIcons(); save(); });
  on('hMap', () => ui.show('map'));
  on('hBag', () => ui.show('bag'));
  on('hPause', () => ui.show('pause'));
  on('pResume', () => ui.close());
  on('pBag', () => ui.show('bag'));
  on('pMap', () => ui.show('map'));
  on('pHelp', () => ui.show('help'));
  on('pMusic', () => { state.music = !state.music; snd.setMusic(state.music); ui.setSoundIcons(); save(); });
  on('pSfx', () => { state.sfx = !state.sfx; snd.setSfx(state.sfx); ui.setSoundIcons(); save(); });
  on('pHome', goTitle);
  on('pReset', () => { ui.el.pConfirm.hidden = false; document.getElementById('pNo').focus(); });
  on('pNo', () => { ui.el.pConfirm.hidden = true; });
  on('pYes', resetGame);
  on('dKeep', () => ui.close());
  on('dBag', () => { ui.sel = '_all'; ui.show('bag'); });
  ui.onModal = (name) => {
    if (name === 'map') map.drawBig(ui.el.bigmap, player, state.visited);
    ui.prompt(null);
  };
  inter.onDoor = (b, open) => {
    if (mode === 'play' && Math.hypot(player.pos.x - b.doorPos[0], player.pos.z - b.doorPos[1]) < 6) snd.door(open);
  };
  input.onKey = (code) => {
    if (code === 'Escape' || code === 'KeyP') {
      if (scopeView) return exitScope();
      if (ui.openModal) return ui.close();
      if (mode === 'play') return ui.show('pause');
    }
    if (code === 'KeyB' || code === 'KeyI') {
      if (ui.openModal === 'bag') return ui.close();
      if (mode === 'play' || mode === 'title') return ui.show('bag');
    }
    if (code === 'KeyM' && mode === 'play') {
      if (ui.openModal === 'map') return ui.close();
      return ui.show('map');
    }
  };

  // ---------- Boucle ----------
  titlePose(0);
  camera.position.copy(titleCam.pos);
  camera.lookAt(titleCam.look);
  ui.hideLoading();
  ui.el.title.hidden = false;

  const tmpLook = new THREE.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    input.poll();
    const paused = !!ui.openModal;

    if (mode === 'title') {
      titlePose(t);
      camera.position.lerp(titleCam.pos, 1 - Math.exp(-3 * dt));
      camera.lookAt(titleCam.look);
      player.c.anim.look = Math.sin(t * 0.45) * 0.6;
      player.c.update(dt, 0, false, t);
      if (input.act && !paused) startPlay();
    } else if (mode === 'trans' && trans) {
      trans.t += dt / 1.2;
      const k = smoothstep(0, 1, trans.t);
      const to = rig.desired(player);
      camera.position.lerpVectors(trans.from, to, k);
      tmpLook.lerpVectors(trans.look, rig.target, k);
      camera.lookAt(tmpLook);
      player.c.anim.look = damp(player.c.anim.look, 0, 4, dt);
      player.c.update(dt, 0, false, t);
      if (trans.t >= 1) { trans = null; mode = 'play'; }
    } else if (mode === 'play' && !paused) {
      player.update(dt, t, input, rig.yaw, events);
      rig.update(dt, player, input, now / 1000);
      const got = pieces.update(t, dt, player);
      if (got) onPick(got);
      ball.update(dt, player, events);
      // dans un bâtiment : le toit s'efface, la caméra passe au-dessus des murs
      const io = inter.update(dt, player);
      if (io.entered) {
        inside = io.entered;
        rig.ignore = inside.id;
        rig.indoorWant = 1;
        ui.zone(inside.name, '');
        zoneId = 'in:' + inside.id;
      } else if (io.left && !io.current) {
        inside = null;
        rig.ignore = null;
        rig.indoorWant = 0;
        zoneId = null;
        zoneTimer = 0;
      }
      // zone
      zoneTimer -= dt;
      if (zoneTimer <= 0 && !inside) {
        zoneTimer = 0.3;
        const z = zoneAt(player.pos.x, player.pos.z);
        if (z.id !== zoneId) {
          zoneId = z.id;
          let sub = '';
          if (z.id !== 'pres' && !state.visited[z.id]) {
            state.visited[z.id] = Date.now();
            save();
            if (BUS_STOPS.some((b) => b.zone === z.id)) sub = 'Nouvel arrêt de bus débloqué';
          }
          const here = PIECES.filter((d) => d.zone === z.name);
          const left = here.filter((d) => !state.pieces[d.id]).length;
          if (!sub && here.length) sub = left === 0 ? 'Le morceau de dessin d\'ici est dans ton sac' : `${left} ${plural(left, 'morceau', 'morceaux')} de dessin ${plural(left, 'caché', 'cachés')} par ici`;
          ui.zone(z.name, sub);
        }
      }
      // station de lavage : les rouleaux tournent quand Tibo passe dessous
      const cw = world.W.carWash;
      if (cw) {
        const under = Math.abs(player.pos.x - cw.x) < 4 && Math.abs(player.pos.z - cw.z) < 2.4;
        washT = under ? washT + dt : 0;
        cw.spin = under ? 6 : 0.4;
        if (washT > 1.2) { washT = -1e9; if (!state.secrets.wash) { snd.splash(); ui.note('Tout propre !', 'Les rouleaux t\'ont brossé de la tête aux pieds.'); secret('wash'); } }
      }
      if (player.inLake && !state.secrets.swim) { snd.splash(); ui.note('Plouf !', 'L\'eau du lac est fraîche. Brrr !'); secret('swim'); }
      // action possible
      const act = currentAction();
      ui.prompt(act ? act.label : null, isTouch);
      if (input.act && act) act.run();
      // canards au bout du ponton
      if (Math.abs(player.pos.x - 12) < 1.5 && player.pos.z > 70 && player.pos.z < 73.5 && player.pos.y > -0.2) {
        if (!state.secrets.duck) { snd.quack(); secret('duck'); ui.note('Coin-coin !', 'Les canards viennent te dire bonjour.'); }
      }
      quackTimer -= dt;
      if (quackTimer <= 0) {
        quackTimer = 3 + Math.random() * 5;
        if (ducks.nearest(player.pos) < 14) snd.quack();
      }
      birdTimer -= dt;
      if (birdTimer <= 0) { birdTimer = 2.5 + Math.random() * 6; snd.chirp(); }
      if (helpTimer > 0) { helpTimer -= dt; if (helpTimer <= 0) ui.setHint(''); }
      saveTimer -= dt;
      if (saveTimer <= 0) {
        saveTimer = 4;
        state.pos = [+player.pos.x.toFixed(2), +player.pos.z.toFixed(2), +player.facing.toFixed(2)];
        save();
      }
      // réglage auto de la qualité
      if (!tuned) {
        fpsAcc += dt; fpsN++;
        if (fpsAcc > 4) {
          tuned = true;
          if (fpsAcc / fpsN > 0.034 && pr > 1) {
            pr = 1;
            renderer.setPixelRatio(pr);
            renderer.setSize(innerWidth, innerHeight);
          }
        }
      }
    } else if (mode === 'dig') {
      player.update(dt, t, { move: { x: 0, y: 0 }, run: false, jump: false }, rig.yaw, {});
      rig.update(dt, player, { camDX: input.camDX, camDY: input.camDY, zoom: 0, move: { x: 0, y: 0 }, lastCam: input.lastCam }, now / 1000);
      player.c.anim.look = Math.sin(t * 14) * 0.15;
      digT = (digT || 0) + dt;
      if (digT > 0.45) { digT = 0; if (!chest.opened) snd.dig(); }
      if (chest.opened) { mode = 'play'; rig.focus = null; }
    } else if (mode === 'scope') {
      scopeView.yaw -= input.move.x * dt * 0.5 - input.camDX * 0.3;
      scopeView.pitch = Math.max(-0.3, Math.min(0.3, scopeView.pitch + input.move.y * dt * 0.3 - input.camDY * 0.3));
      camera.position.set(scopeView.x, scopeView.y, scopeView.z);
      tmpLook.set(scopeView.x + Math.sin(scopeView.yaw) * 10, scopeView.y + Math.sin(scopeView.pitch) * 10, scopeView.z + Math.cos(scopeView.yaw) * 10);
      camera.lookAt(tmpLook);
      if (input.act) exitScope();
      player.c.update(dt, 0, false, t);
    }

    // le reste du monde vit en permanence
    for (const a of world.anims) a(t, dt);
    people.update(t, dt, camera.position);
    if (chest.update(t, dt) === 'open') onTreasure();
    dog.update(t, dt, player, mode === 'title' ? [TITLE_SPOT.x + 0.2, TITLE_SPOT.z - 1.3] : null);
    grass.update(t, player.pos, mode === 'play' || mode === 'dig' ? player.pos : null, camera.position);
    ducks.update(t, dt);
    flies.update(t);
    if (mode !== 'play' || paused) {
      pieces.update(t, 0, null);
      if (mode !== 'title') inter.update(0.016, player);
    }
    skyTick(t, dt, camera.position);
    lodTimer -= dt;
    if (lodTimer <= 0) { lodTimer = 0.25; world.veg.updateLod(camera.position); pieces.cull(camera.position); }
    // le soleil suit Tibo pour garder des ombres nettes
    const sx = Math.round(player.pos.x), sz = Math.round(player.pos.z);
    sun.target.position.set(sx, player.pos.y, sz);
    sun.position.set(sx + sunDir.x * 140, player.pos.y + sunDir.y * 140, sz + sunDir.z * 140);
    if (!ui.el.hud.hidden && (Math.floor(t * 20) % 2 === 0)) map.drawMini(ui.el.minimap, player);
    renderer.render(scene, camera);
    input.endFrame();
  }
  requestAnimationFrame(frame);

  // pour les tests automatisés
  window.__game = { player, rig, pieces, chest, state, ui, people, dog, ball, world, inter, map, get mode() { return mode; }, startPlay, goTitle, takeBus, doThing, renderer, scene, camera };
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready((d) => start(d || {}));
else start(hot?.data ?? {});
