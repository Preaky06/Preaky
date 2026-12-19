// Les balades de Tibo : point d'entrée, boucle de jeu et enchaînement des écrans.
import * as THREE from 'three';
import { buildWorld, buildSky } from './world.js';
import { groundAt } from './terrain.js';
import { zoneAt, SPAWN, TITLE_SPOT } from './layout.js';
import { Grass } from './grass.js';
import { Player, CamRig } from './player.js';
import { People, Dog, Ducks, Butterflies } from './npcs.js';
import { Treasures, ITEMS, renderThumbnails } from './items.js';
import { Ball } from './ball.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { UI, SECRETS } from './ui.js';
import { MiniMap } from './minimap.js';
import { smoothstep, lerp, damp } from './util.js';

const KEY = 'mirabelle-tibo-v1';
const DEFAULTS = { found: {}, talked: {}, secrets: {}, pos: null, music: true, sfx: true, seenHelp: false };

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}
function normalize(s) {
  return { ...DEFAULTS, ...s, found: { ...(s.found || {}) }, talked: { ...(s.talked || {}) }, secrets: { ...(s.secrets || {}) } };
}

async function start(hotData) {
  const state = normalize(hotData && hotData.found ? hotData : readSaved());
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
  scene.fog = new THREE.Fog(FOG, 70, 330);
  const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 1600);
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
  const people = new People(scene, col, state.talked);
  const dog = new Dog(scene, col, SPAWN.x + 0.8, SPAWN.z - 1.6);
  const ducks = new Ducks(scene);
  const flies = new Butterflies(scene, [[-153, 6], [-9, 58], [9, 58], [-86, 101], [-6.5, -71], [-100, -90], [40, 80], [-50, 40]]);
  const treasures = new Treasures(scene, world.W, state.found);
  const ball = new Ball(scene, col, world.W.stadium);
  const map = new MiniMap(col);
  ui.progress(0.97, 'L\'herbe des prés');
  await new Promise((r) => requestAnimationFrame(r));
  const grass = new Grass(scene, col, isTouch ? { radius: 17, spacing: 0.6 } : { radius: 24, spacing: 0.55 });
  ui.progress(1, 'Les vignettes du sac');
  await new Promise((r) => requestAnimationFrame(r));
  ui.thumbs = renderThumbnails();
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
  let lodTimer = 0;
  let t = 0, last = performance.now();
  let trans = null;
  let zoneId = null, zoneTimer = 0, saveTimer = 0, birdTimer = 3, quackTimer = 4, helpTimer = 0;
  let talking = null, scopeView = null;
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
    ui.hideDialog();
    endTalk();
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
    state.found = {};
    state.talked = {};
    state.secrets = {};
    state.pos = null;
    save();
    treasures.reset();
    people.reset();
    ui.newOnes.clear();
    ui.refreshCounts();
    goTitle();
  }

  // ---------- Interactions ----------
  function currentAction() {
    const n = people.nearest(player.pos);
    if (n) return { label: `Parler à ${n.d.name.split(',')[0]}`, run: () => talkTo(n) };
    for (const it of world.interact) {
      if (Math.hypot(player.pos.x - it.x, player.pos.z - it.z) < it.r) return { label: it.label, run: () => doThing(it) };
    }
    if (dog.pos.distanceTo(player.pos) < 1.8) return { label: 'Caresser Biscotte', run: () => doThing({ kind: 'pet' }) };
    return null;
  }

  function talkTo(n) {
    talking = { n, i: 0 };
    mode = 'dialog';
    player.vel.set(0, player.vel.y, 0);
    player.facing = Math.atan2(n.d.x - player.pos.x, n.d.z - player.pos.z);
    // caméra de trois quarts qui cadre Tibo et la personne
    talking.cam = { yaw: rig.yaw, dist: rig.dist, pitch: rig.pitch };
    rig.yaw = Math.atan2(player.pos.x - n.d.x, player.pos.z - n.d.z) + 1.0;
    rig.dist = 5.2;
    rig.pitch = 0.22;
    rig.focus = new THREE.Vector3((player.pos.x + n.d.x) / 2, Math.max(player.pos.y, n.y) + 1.15, (player.pos.z + n.d.z) / 2);
    ui.prompt(null);
    ui.say(n.d.name, n.d.lines[0]);
    snd.blip(n.d.voice);
  }
  function advanceDialog() {
    if (!talking) return;
    if (ui.finishTyping()) return;
    talking.i++;
    const n = talking.n;
    if (talking.i >= n.d.lines.length) {
      ui.hideDialog();
      if (!state.talked[n.d.id]) {
        state.talked[n.d.id] = Date.now();
        n.mark.visible = false;
        save();
      }
      endTalk();
      return;
    }
    ui.say(n.d.name, n.d.lines[talking.i]);
  }

  function endTalk() {
    if (talking?.cam) {
      rig.dist = talking.cam.dist;
      rig.pitch = talking.cam.pitch;
    }
    rig.focus = null;
    talking = null;
    if (mode === 'dialog') mode = 'play';
  }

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
    }
  }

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
    state.found[def.id] = Date.now();
    ui.newOnes.add(def.id);
    save();
    snd.pickup();
    const n = ui.count();
    ui.toast(def, n);
    ui.refreshCounts();
    if (n === ITEMS.length) {
      setTimeout(() => {
        snd.fanfare();
        document.getElementById('doneSecrets').textContent = `Petits secrets découverts : ${Object.keys(state.secrets).length} sur ${SECRETS.length}.`;
        ui.show('done');
        ui.confetti();
      }, 1600);
    }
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
  on('dBag', () => ui.show('bag'));
  ui.el.dialog.addEventListener('click', advanceDialog);
  ui.onModal = (name) => {
    if (name === 'map') map.drawBig(ui.el.bigmap, player, people.list);
    ui.prompt(null);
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
      const got = treasures.update(t, dt, player);
      if (got) onPick(got);
      ball.update(dt, player, events);
      // zone
      zoneTimer -= dt;
      if (zoneTimer <= 0) {
        zoneTimer = 0.3;
        const z = zoneAt(player.pos.x, player.pos.z);
        if (z.id !== zoneId) {
          zoneId = z.id;
          const left = ITEMS.filter((d) => d.zone === z.name && !state.found[d.id]).length;
          const total = ITEMS.filter((d) => d.zone === z.name).length;
          const sub = total === 0 ? '' : left === 0 ? 'Tous les trésors d\'ici sont dans ton sac' : left === 1 ? 'Il reste 1 trésor caché par ici' : `Il reste ${left} trésors cachés par ici`;
          ui.zone(z.name, sub);
        }
      }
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
    } else if (mode === 'dialog') {
      player.update(dt, t, { move: { x: 0, y: 0 }, run: false, jump: false }, rig.yaw, {});
      rig.update(dt, player, { camDX: input.camDX, camDY: input.camDY, zoom: input.zoom, move: { x: 0, y: 0 }, lastCam: input.lastCam }, now / 1000);
      ui.typing(dt, () => snd.blip(talking?.n.d.voice || 300));
      if (talking) talking.n.c.anim.talk = 0.2;
      if ((input.act || input.jump) && !paused) advanceDialog();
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
    people.update(t, dt, player);
    dog.update(t, dt, player, mode === 'title' ? [TITLE_SPOT.x + 0.2, TITLE_SPOT.z - 1.3] : null);
    grass.update(t, player.pos, mode === 'play' || mode === 'dialog' ? player.pos : null, camera.position);
    ducks.update(t, dt);
    flies.update(t);
    if (mode !== 'play' || paused) treasures.update(t, 0, { pos: { x: 1e9, y: 0, z: 1e9 } });
    skyTick(t, dt, camera.position);
    lodTimer -= dt;
    if (lodTimer <= 0) { lodTimer = 0.25; world.veg.updateLod(camera.position); }
    // le soleil suit Tibo pour garder des ombres nettes
    const sx = Math.round(player.pos.x), sz = Math.round(player.pos.z);
    sun.target.position.set(sx, player.pos.y, sz);
    sun.position.set(sx + sunDir.x * 140, player.pos.y + sunDir.y * 140, sz + sunDir.z * 140);
    if (!ui.el.hud.hidden && (Math.floor(t * 20) % 2 === 0)) map.drawMini(ui.el.minimap, player, people.list);
    renderer.render(scene, camera);
    input.endFrame();
  }
  requestAnimationFrame(frame);

  // pour les tests automatisés
  window.__game = { player, rig, treasures, state, ui, people, dog, ball, world, get mode() { return mode; }, startPlay, goTitle, renderer, scene, camera };
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready((d) => start(d || {}));
else start(hot?.data ?? {});
