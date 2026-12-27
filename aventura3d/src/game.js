// Une todo lo que se ve y se oye con la partida ("session"), que es quien manda:
//   LocalSession (solo en este navegador) o NetSession (en línea). Las dos tienen la misma forma,
//   así que aquí casi nunca hace falta saber cuál es.
//
// Estados (cada uno enseña su pantalla, ver ui.js):
//   title, online, lobby   menús de antes de jugar
//   intro                  apertura de una partida nueva (ver intro.js)
//   play                   jugando
//   dialog                 hablando con alguien
//   pause, options, map    menús durante la partida (desde el mapa se viaja a las hogueras)
//   rest                   descansando junto a una hoguera
//   dying -> gameover      derrota en solitario (en línea el servidor os levanta)
//   ending                 el faro se enciende
//
// En solitario, el mundo se para en todo lo que no sea "play". En línea nunca se para.

import * as THREE from 'three';
import { WORLD } from './sim/world-data.js';
import { NPCS } from './sim/npcs-data.js';
import { GOODS } from './sim/shop-data.js';
import { findNote } from './sim/notes-data.js';
import { Hints } from './hints.js';
import { ELITES, BOSSES, isBoss, sizeOf } from './sim/elites-data.js';
import { PLACES, place } from './sim/places-data.js';
import { campfire, CAMPFIRES, REST_TIMES, isLit, firesLit, travelBlock } from './sim/campfires.js';
import { placesFound } from './sim/places.js';
import { PLAYER as P, ARROW } from './sim/config.js';
import { terrainHeight } from './sim/terrain.js';
import { DUNGEON as D, inDungeon, cryptAt } from './sim/dungeon-data.js';
import { BTN, ITEMS, NO_CMD, shortestAngle } from './sim/player.js';
import { interactionFor } from './sim/interactions.js';
import { challenge } from './sim/challenges-data.js';
import { challengeStatus } from './sim/challenges.js';
import { mainStep } from './sim/quests-data.js';
import { LocalSession } from './local-session.js';
import { SessionView } from './views/session-view.js';
import { Effects } from './effects.js';
import { CameraRig } from './camera.js';
import { Dialogue } from './dialogue.js';
import { loadSave, writeSave, takeSolo, ownsSolo } from './save.js';
import { settings } from './settings.js';
import { Intro } from './intro.js';
import { TalkCamera } from './talk-camera.js';
import * as ui from './ui.js';

const AUTOSAVE_EVERY = 20;  // segundos
const LOCK_RANGE = 20;      // distancia para fijar un objetivo
const SLOW = 0.3;           // tras una esquiva perfecta, los enemigos van a esta velocidad...
const SLOW_SECONDS = 0.9;   // ...durante este rato (solo en solitario)
const FOE_BAR = 3.5;        // segundos que se ve la vida de un enemigo golpeado
const HEAR = 14;            // a esta distancia los sonidos bajan a la mitad
const MENUS = new Set(['title', 'online', 'lobby', 'pause', 'options', 'map', 'shop', 'rest', 'gameover', 'ending']);
const BEFORE_PLAYING = new Set(['title', 'online', 'lobby']);
const OTHER_TAB = 'Has abierto esta partida en otra pestaña: sigue jugando allí.';
const CANT_SAVE = 'No se puede guardar: el navegador no lo permite o no le queda sitio.';
const SILENT_MUSIC = { setMood() {} };

const awayFrom = (from, to) => (from ? Math.atan2(to.x - from.x, to.z - from.z) : null);

const INDOOR_FOV = 15; // grados que se abre la cámara dentro de una casa

export class Game {
  constructor({ scene, camera, world, input, sfx, music = SILENT_MUSIC }) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.input = input;
    this.sfx = sfx;
    this.music = music;
    this.effects = new Effects(scene);
    this.cameraRig = new CameraRig(camera, world.phys);
    this.view = new SessionView(scene, NPCS, (o) => world.atmosphere?.patchScene(o));
    this.dialogue = new Dialogue(sfx);
    this.lockMark = this.createLockMark();
    this.time = 0;
    this.stateT = 0;
    this.saveTimer = AUTOSAVE_EVERY;
    this.saveWanted = false;
    this.slowT = 0;         // segundos que quedan de enemigos lentos
    this.foe = { id: null, t: 0 }; // último enemigo golpeado: se enseña su vida
    this.taughtDodge = false;
    this.skipIntro = false; // lo ponen las pruebas (main.js)
    this.intro = new Intro();
    this.talkCamera = new TalkCamera(world.phys);
    this.fov = camera.fov;
    this.hitStop = 0;       // pausa brevísima al acertar un golpe: se nota el impacto
    this.inside = null;     // ¿estamos en la cripta?
    this.lockId = null;     // enemigo fijado
    this.lowT = 0;
    this.stepDistance = 0;
    this.fightT = 0;        // segundos que quedan de música de combate
    this.onLeave = () => {}; // lo usa la partida en línea para despedirse
    this.cancelOnline = () => {}; // lo usa la partida en línea: olvida la entrada que esté en curso
    this.onShop = () => {};  // lo usan los menús: enseña lo que vende Bram
    this.onPad = () => {};   // lo usan los menús para moverse con el mando
    this.setSession(new LocalSession(world.phys));
    this.toTitle();
  }

  // ---------------- Atajos a la partida ----------------
  get player() { return this.session.me; }
  get enemies() { return this.session.enemies; }
  get npcs() { return this.session.npcs; }
  get coins() { return this.session.coins; }
  get collected() { return this.session.collected; }
  get talked() { return this.session.talked; }

  createLockMark() {
    const m = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.3, 4).rotateX(Math.PI),
      new THREE.MeshBasicMaterial({ color: '#ffcd75', depthTest: false, transparent: true, opacity: 0.95, toneMapped: false }),
    );
    m.renderOrder = 10;
    m.visible = false;
    m.userData.noAO = true;
    this.scene.add(m);
    return m;
  }

  setState(state) {
    const before = this.state;
    this.state = state;
    this.stateT = 0;
    if (MENUS.has(state)) this.input.free?.();
    else if (MENUS.has(before) && !this.input.usingPad) this.input.capture?.();
    ui.showScreen(state, this);
  }

  setSession(session) {
    this.session = session;
    this.soloStarted = false; // lo pone a true startSolo()
    this.view.reset();
    this.effects.clear();
    this.cameraRig.phys = session.phys;
    this.cameraRig.smooth = null;
    this.lockId = null;
    this.slowT = 0;
    this.foe.id = null;
    this.inside = null;
    this.hints = new Hints();
    this.world.fires?.reset();
    this.saveWanted = false;
    this.saveTimer = AUTOSAVE_EVERY;
    this.lastProgress = session.progress;
    this.deadT = 0;
    ui.resetHud();
  }

  // ---------------- Empezar y terminar ----------------

  toTitle(message = '') {
    if (this.state && !BEFORE_PLAYING.has(this.state)) this.setSession(new LocalSession(this.world.phys));
    this.readSave();
    this.setState('title');
    if (message) ui.toast(message, 6000);
  }

  readSave() {
    this.savedSave = loadSave();
    ui.setTitleSave(this.savedSave);
  }

  // Otra pestaña ha guardado algo
  storageChanged() {
    if (this.state === 'title') this.readSave();
    else if (this.soloStarted && !ownsSolo()) this.toTitle(OTHER_TAB);
  }

  startSolo(save) {
    this.cancelOnline();
    takeSolo();
    this.saveFailed = false;
    this.setSession(new LocalSession(this.world.phys, save));
    this.soloStarted = true;
    this.input.yaw = this.player.facing;
    this.sfx.start();
    if (save || this.skipIntro) this.setState('play');
    else { this.intro.restart(); this.setState('intro'); ui.showIntroText(this.intro.current.text); }
    if (!save) this.saveWanted = true;
  }
  newGame() { this.startSolo(null); }
  continueGame() { this.startSolo(loadSave()); } // se lee ahora: otra pestaña puede haberla cambiado

  // La partida en línea ya ha empezado y tenemos la primera foto
  enterOnline(session) {
    this.setSession(session);
    this.input.yaw = session.me.facing;
    this.sfx.start();
    this.setState('play');
  }

  // "Salir al título" del menú de pausa
  leave() {
    if (this.session.online) this.onLeave();
    else {
      if (!this.player.dead) this.trySave(true);
      if (this.state !== 'title') this.toTitle(this.saveFailed ? CANT_SAVE : '');
    }
  }

  // ---------------- Guardado (en solitario; en línea guarda el servidor) ----------------

  // Pide guardar en cuanto sea seguro (en tierra firme, sin nadar ni caer)
  requestSave() { this.saveWanted = true; }

  trySave(force = false) {
    const p = this.player;
    if (!force && (!p.body.onGround || p.swimming || p.dead)) return;
    if (!ownsSolo()) { this.toTitle(OTHER_TAB); return; }
    const ok = writeSave(this.session.toSave());
    this.saveWanted = false;
    this.saveTimer = AUTOSAVE_EVERY;
    if (ok) ui.showSaved();
    else if (!this.saveFailed) ui.toast(CANT_SAVE, 8000);
    this.saveFailed = !ok;
  }

  // Al cerrar o recargar la página: último intento, aunque esté saltando o nadando
  saveBeforeClosing() {
    // sin «soloStarted» se guardaría la isla vacía que se ve detrás del título, borrando la partida
    if (!this.soloStarted || this.player.dead || !ownsSolo()) return;
    this.trySave(true);
  }

  updateSave(dt) {
    if (this.session.online) return;
    if (this.session.progress !== this.lastProgress) {
      this.lastProgress = this.session.progress;
      this.saveWanted = true;
    }
    this.saveTimer -= dt;
    if (this.saveTimer <= 0) this.saveWanted = true;
    if (this.saveWanted) this.trySave();
  }

  // ---------------- Un paso de 1/60 s ----------------

  update(dt) {
    const { input, session } = this;
    input.pollPad?.(dt);
    if (MENUS.has(this.state)) this.onPad();

    // el golpe se "clava" un instante (solo en solitario: en línea el tiempo es de todos)
    if (this.hitStop > 0 && !session.online && this.state === 'play') {
      this.hitStop -= dt;
      this.view.remember(session); // quieto de verdad: sin esto temblaría entre los dos últimos pasos
      return;
    }
    this.time += dt;
    this.stateT += dt;
    this.view.remember(session);

    const playing = this.state === 'play';
    this.updateState(dt);
    if (this.session !== session) { input.endStep(); return; } // acaba de empezar otra partida

    if (session.online || playing) session.update(this.slowed(dt), playing ? this.command(dt) : this.idleCommand());
    else session.idle(dt);
    for (const e of session.takeEvents()) this.onEvent(e);

    // La partida cree que estamos hablando, pero aquí no hay diálogo (se ha recargado la página a
    // media charla, por ejemplo): se da por cancelada para no quedarnos clavados
    this.ghostTalk = this.state === 'play' && this.player.talkingTo ? (this.ghostTalk ?? 0) + dt : 0;
    if (this.ghostTalk > 1) { session.endTalk(true); this.ghostTalk = 0; }

    if (playing) this.afterStep(dt);
    input.endStep();
  }

  // Tras una esquiva perfecta los enemigos van despacio y tú no. En línea el tiempo es de todos
  slowed(dt) {
    if (this.slowT <= 0 || this.session.online) return dt;
    this.slowT -= dt;
    return dt * SLOW;
  }

  updateIntro(dt) {
    const skip = this.stateT > 0.4 && ['start', 'interact', 'attack', 'jump', 'menu'].some((a) => this.input.wasPressed(a));
    const change = skip ? 'end' : this.intro.update(dt);
    if (change === 'end') this.endIntro();
    else if (change) { ui.fade(); ui.showIntroText(this.intro.current.text); }
  }

  endIntro() {
    if (this.state !== 'intro') return;
    if (this.intro.shot < 2) ui.fade(); // la han saltado: el corte no se ve
    this.cameraRig.smooth = null;
    this.setState('play');
  }

  updateState(dt) {
    const { input } = this;
    const accept = input.wasPressed('start');
    switch (this.state) {
      case 'title':
        input.yaw += dt * 0.15; // la cámara da vueltas alrededor de Maren
        if (accept) this.continueGame();
        break;
      case 'online':
      case 'lobby':
        input.yaw += dt * 0.15;
        if (input.wasPressed('menu') && this.state === 'online') { this.cancelOnline(); this.setState('title'); }
        break;
      case 'intro':
        this.updateIntro(dt);
        break;
      case 'play':
        if (input.wasPressed('menu')) this.setState('pause');
        else if (input.wasPressed('map')) this.setState('map');
        break;
      case 'pause':
        if (input.wasPressed('menu') || accept) this.setState('play');
        break;
      case 'map':
        if (input.wasPressed('menu') || input.wasPressed('map') || accept) this.setState('play');
        break;
      case 'shop':
        if (input.wasPressed('menu') || input.wasPressed('interact')) this.setState('play');
        else this.onShop();
        break;
      case 'rest':
        if (input.wasPressed('menu') || input.wasPressed('interact')) this.setState('play');
        break;
      case 'options':
        if (input.wasPressed('menu')) this.closeOptions();
        break;
      case 'dialog':
        this.updateDialog(dt);
        break;
      case 'dying':
        if (this.stateT > 1.8) {
          ui.setGameOverCoins(this.coins);
          this.setState('gameover');
        }
        break;
      case 'gameover':
        if (accept) this.retry();
        break;
      case 'ending':
        if (this.stateT > 4 && (accept || input.wasPressed('menu'))) this.setState('play');
        break;
    }
  }

  retry() {
    this.session.respawn();
    this.effects.clear();
    this.lockId = null;
    this.inside = null;
    this.sfx.start();
    this.setState('play');
    this.requestSave();
  }

  // ---------------- Hogueras ----------------

  // Viajar a una hoguera encendida, desde el mapa
  journey(id) {
    const block = travelBlock(this.player, this.session);
    if (block) { this.sfx.locked(); ui.toast(block); return; }
    this.setState('play');
    this.session.journey(id);
  }

  // to: hasta cuándo (REST_TIMES), o null para curarse sin que pase el tiempo
  rest(to) {
    this.setState('play');
    this.session.rest(to);
  }

  openOptions() {
    this.optionsFrom = this.state;
    this.setState('options');
  }
  closeOptions() { this.setState(this.optionsFrom ?? 'title'); }

  // ---------------- Órdenes para la partida ----------------

  // De las teclas a una orden: hacia dónde andar (en el mundo), hacia dónde apuntar y botones
  command(dt) {
    const { input, player: p, session } = this;
    const mv = input.move();
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    let b = 0;
    if (input.isDown('sprint')) b |= BTN.sprint;
    if (input.wasPressed('jump')) b |= BTN.jump;
    if (input.wasPressed('attack')) b |= BTN.attack;
    if (input.wasPressed('roll')) b |= BTN.roll;
    if (input.wasPressed('interact')) b |= BTN.interact;
    if (input.isDown('interact')) b |= BTN.hold;

    if (input.wasPressed('item')) this.nextItem();
    const bow = ITEMS[p.item] === 'arco' && session.flags.has('arco');
    p.aiming = bow && input.isDown('use') && p.active && !p.swimming && !p.rolling;
    if (bow ? input.wasReleased('use') : input.wasPressed('use')) b |= BTN.use; // el arco dispara al soltar

    let aim = input.yaw;
    let { pitch } = input;
    const target = this.updateLock(dt);
    if (target) {
      b |= BTN.lock;
      ({ aim, pitch } = this.aimAt({ x: target.pos.x, y: target.pos.y + 0.45 * sizeOf(target.type), z: target.pos.z }));
    } else if (bow && (p.aiming || b & BTN.use)) {
      ({ aim, pitch } = this.aimAt(this.crosshairPoint()));
      if (p.aiming) b |= BTN.lock; // mientras apuntas, mira hacia la diana
    }
    return { mx: cos * mv.x + sin * mv.z, mz: -sin * mv.x + cos * mv.z, aim, pitch, b };
  }

  idleCommand() { return { ...NO_CMD, aim: this.input.yaw }; }

  nextItem() {
    const p = this.player;
    for (let i = 1; i <= ITEMS.length; i++) {
      const k = (p.item + i + ITEMS.length) % ITEMS.length;
      if (!this.session.flags.has(ITEMS[k])) continue;
      if (k !== p.item) { this.session.selectItem(k); this.sfx.select(); }
      return;
    }
  }

  // Giro e inclinación para acertar en un punto, contando con que la flecha cae un poco
  aimAt(q) {
    const { pos } = this.player;
    const dx = q.x - pos.x;
    const dz = q.z - pos.z;
    const flat = Math.max(0.5, Math.hypot(dx, dz));
    const drop = 0.5 * ARROW.gravity * (flat / ARROW.speed) ** 2;
    return { aim: Math.atan2(-dx, -dz), pitch: Math.max(-1.2, Math.min(1.2, Math.atan2(q.y - pos.y - 1.35 + drop, flat))) };
  }

  // Qué hay en el centro de la pantalla: un enemigo, un muro, el suelo... o aire a 60 m
  crosshairPoint() {
    const { yaw, pitch } = this.input;
    const d = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    const start = this.cameraRig.distance;
    const c = this.camera.position;
    const o = { x: c.x + d.x * start, y: c.y + d.y * start, z: c.z + d.z * start };
    let t = this.session.phys.raycast(o, d, 60, 0);
    for (let k = 1; k < t; k++) {
      if (o.y + d.y * k < terrainHeight(o.x + d.x * k, o.z + d.z * k)) { t = k; break; }
    }
    for (const e of this.enemies) {
      const ex = e.pos.x - o.x;
      const ey = e.pos.y + 0.5 - o.y;
      const ez = e.pos.z - o.z;
      const along = ex * d.x + ey * d.y + ez * d.z;
      if (along > 0 && along < t && Math.hypot(ex - d.x * along, ey - d.y * along, ez - d.z * along) < 0.2 + 0.6 * sizeOf(e.type)) t = along;
    }
    return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
  }

  // Fijar objetivo: la cámara lo sigue y te mueves alrededor de él sin perderlo de vista
  updateLock(dt) {
    const { input, player: p } = this;
    const dist = (e) => Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
    const pick = (range) => {
      let best = null;
      let bestScore = Infinity;
      for (const e of this.enemies) {
        const d = dist(e);
        if (d > range || Math.abs(e.pos.y - p.pos.y) > 8 || e.mode === 'sleep') continue;
        const off = Math.abs(shortestAngle(input.yaw, Math.atan2(-(e.pos.x - p.pos.x), -(e.pos.z - p.pos.z))));
        const score = d + off * 7; // lo cercano y lo que tienes delante, primero
        if (score < bestScore) { best = e; bestScore = score; }
      }
      return best;
    };
    if (input.wasPressed('lock')) {
      const e = this.lockId === null ? pick(LOCK_RANGE) : null;
      this.lockId = e?.id ?? null;
      if (e) this.sfx.lock();
    }
    if (this.lockId === null) return null;
    let e = this.enemies.find((q) => q.id === this.lockId);
    if (!e || dist(e) > LOCK_RANGE + 6 || !p.active) {
      e = e || !p.active ? null : pick(9); // al caer uno, pasa al siguiente si está cerca
      this.lockId = e?.id ?? null;
      if (!e) return null;
    }
    const to = Math.atan2(-(e.pos.x - p.pos.x), -(e.pos.z - p.pos.z));
    input.yaw += shortestAngle(input.yaw, to) * (1 - Math.exp(-dt * 6));
    input.pitch += (-0.3 - input.pitch) * (1 - Math.exp(-dt * 3));
    return e;
  }

  // ---------------- Después de cada paso ----------------

  afterStep(dt) {
    const p = this.player;
    this.updateSave(dt);
    this.hints.update(dt, mainStep(this.session), inDungeon(p.pos.x) ? null : challengeStatus(p.pos, this.session)?.id);

    // pasos: suenan (y levantan polvo al correr) cada cierta distancia recorrida
    if (p.onGround && p.speed > 1 && !p.rolling) {
      this.stepDistance += p.speed * dt;
      if (this.stepDistance > (p.speed > 6 ? 2.5 : 1.5)) {
        this.stepDistance = 0;
        this.sfx.step(p.speed > 6 ? 1 : 0.6);
        if (p.speed > 6) this.effects.dust(p.pos.x, p.pos.y, p.pos.z, 3);
      }
    }
    if (p.swimming && p.speed > 1 && Math.random() < dt * 2) this.effects.splash(p.pos.x, p.pos.y + 1.05, p.pos.z);
    if (p.rolling && Math.random() < dt * 20) this.effects.dust(p.pos.x, p.pos.y, p.pos.z, 1);
  }

  // ---------------- Sucesos de la partida: sonidos, chispas y avisos ----------------

  onEvent(e) {
    const { sfx, effects, input, player: me } = this;
    const mine = e.p === undefined || e.p === me.id;
    let v = 1;
    if (e.x !== undefined && e.p !== me.id) {
      const d = Math.hypot(e.x - me.pos.x, e.z - me.pos.z);
      v = 1 / (1 + (d / HEAR) ** 2);
    }
    const who = () => this.session.players.get(e.p)?.name ?? 'Alguien';
    switch (e.t) {
      case 'sword': case 'jump': case 'roll': case 'bow': case 'bomb': sfx[e.t](v); break;
      case 'flap': sfx.flap(v); effects.ring(e.x, e.y - 0.1, e.z, 1.1, '#e8f8ff', 0.3, 0.6); break;
      case 'splash': sfx.splash(v); effects.splash(e.x, 0, e.z); break;
      case 'tired': if (e.p === me.id) sfx.tired(); break;
      case 'empty':
        if (e.p === me.id) { sfx.empty(); ui.toast(ITEMS[me.item] === 'arco' ? 'Sin flechas: se recuperan solas' : 'Sin pólvora: se recupera sola'); }
        break;
      case 'hurt':
        sfx.hurt(v);
        this.view.players.get(e.p)?.hurt();
        if (e.p === me.id) { ui.flashDamage(); this.cameraRig.shake(0.7); }
        break;
      case 'down':
        sfx.down(1);
        if (e.p !== me.id) ui.toast(`${who()} ha caído: ve a ayudar`, 5000);
        break;
      case 'revived': sfx.revived(1); if (e.p !== me.id) ui.toast(`${who()} vuelve a estar en pie`); break;
      case 'dead':
        if (e.p === me.id) {
          sfx.death();
          if (!this.session.online) this.setState('dying');
        }
        break;
      case 'respawn':
        if (e.p === me.id) this.cameraRig.smooth = null;
        break;
      case 'talk': if (e.p === me.id) {
        const i = this.npcs.findIndex((n) => n.id === e.npc);
        const { name, def } = this.npcs[i];
        this.startTalk(name, e.lines);
        this.talkCamera.start(this.view.npcs[i].model.root.position, def.look.scale);
      }
        break;
      case 'note': {
        const n = findNote(e.id);
        if (e.p === me.id) { sfx.paper(); this.startTalk(n.by, n.lines); }
        break;
      }
      // ---- hogueras ----
      case 'camp': if (e.p === me.id) { this.lockId = null; this.restAt = e.id; this.setState('rest'); } break;
      case 'kindle': {
        sfx.kindle();
        effects.sparkle(e.x, e.y + 0.6, e.z, '#ff9a4a', 30);
        effects.ring(e.x, e.y + 0.2, e.z, 5, '#ffb15a', 0.8, 0.7);
        const n = firesLit(this.session);
        const first = CAMPFIRES.filter((f) => !f.always && isLit(f, this.session.flags)).length <= 1;
        if (first && mine) ui.showCard('La hoguera vuelve a arder', `Descansa junto al fuego para curarte y viaja a él desde el mapa (${ui.mapKey()}). Si caes, volverás aquí.`);
        else ui.toast(`${mine ? 'Has encendido' : `${who()} ha encendido`} una hoguera: ${campfire(e.id).name} · ${n} de ${CAMPFIRES.length}`, 4500);
        this.requestSave();
        break;
      }
      case 'journey':
        if (e.p === me.id) {
          sfx.torch();
          ui.fade();
          ui.showBanner(campfire(e.id).name);
          this.cameraRig.smooth = null;
          this.lockId = null;
          input.yaw = e.facing;
          this.requestSave();
        } else ui.toast(`${who()} ha viajado a una hoguera: ${campfire(e.id).name}`);
        break;
      case 'rest': {
        const time = REST_TIMES.find((r) => r.id === e.to);
        if (e.p !== me.id && !e.passes) break;
        sfx.rest();
        ui.fade();
        const told = time && !e.passes ? 'Has descansado, pero el tiempo no pasa: tenéis que estar todos junto al fuego.' : `${time ? `${time.done} ` : ''}Vida, flechas y bombas al completo.`;
        ui.toast(e.p === me.id ? told : `${who()} descansa y el tiempo pasa para todos. ${told}`, 5000);
        this.requestSave();
        break;
      }
      case 'shop': if (e.p === me.id) { this.lockId = null; this.setState('shop'); } break;
      case 'bought': {
        const g = GOODS.find((q) => q.id === e.id);
        sfx.bought();
        // con la fragua abierta la tarjeta quedaría tapada por el panel: basta un aviso
        if (this.state === 'shop') ui.toast(`${mine ? 'Comprado' : `${who()} ha comprado`}: ${g.name}`);
        else ui.showCard(mine ? 'Has comprado' : `${who()} ha comprado`, `${g.name}. ${g.text}`);
        this.requestSave();
        break;
      }
      case 'reward': sfx.quest(); ui.showCard('Encargo cumplido', e.text); break;
      case 'chest': {
        const c = D.chests.find((q) => q.id === e.id);
        sfx.chest();
        effects.sparkle(e.x, e.y, e.z, '#ffcd75', 24);
        ui.showCard(mine ? 'Has encontrado' : `${who()} ha encontrado`, c.text);
        break;
      }
      // ---- lugares de la isla ----
      case 'place': {
        const cold = campfire(e.id) && !isLit(campfire(e.id), this.session.flags);
        ui.toast(`${place(e.id).name} · ${placesFound(this.session)} de ${PLACES.length} lugares${cold ? '. La hoguera está apagada: se puede encender' : ''}`, cold ? 6000 : 4200);
        sfx.paper();
        break;
      }
      case 'cache':
        sfx.chest();
        effects.sparkle(e.x, e.y + 0.8, e.z, '#ffcd75', 18);
        ui.toast(`${mine ? 'En el cofre había' : `${who()} ha encontrado`} ${e.n} monedas`);
        break;
      // ---- criaturas fuertes ----
      case 'growl': sfx.growl(v, e.kind); break;
      case 'howl': sfx.howl(Math.max(v, 0.5)); this.cameraRig.shake(0.4); break;
      case 'elitedead':
        sfx.boom(0.5);
        this.cameraRig.shake(0.7);
        ui.showCard(`${ELITES[e.id].name} ha caído`, `${ELITES[e.id].text} Había ${ELITES[e.id].coins} monedas entre sus restos.`);
        break;
      // ---- retos de la isla ----
      case 'bell': sfx.bell(e.i, Math.max(v, 0.35)); effects.ring(e.x, e.y, e.z, 2.4, '#ffd98a', 0.6, 0.7); effects.sparkle(e.x, e.y, e.z, '#ffd98a', 10); break;
      case 'stone': if (e.ok) { sfx.stone(e.i, Math.max(v, 0.5)); effects.sparkle(e.x, e.y, e.z, '#cfeaff', 7); } break;
      case 'verse': sfx.quest(); effects.ring(e.x, e.y - 0.9, e.z, 8, '#cfeaff', 0.8, 0.6); break;
      case 'wrong': sfx.wrong(Math.max(v, 0.5)); break;
      case 'solved':
        sfx.solved(Math.max(v, 0.6));
        effects.sparkle(e.x, e.y, e.z, '#8fe3ff', 36);
        effects.ring(e.x, e.y - 0.6, e.z, 4, '#8fe3ff', 0.9);
        ui.showBanner('Prueba superada');
        break;
      case 'sealed': if (e.p === me.id) { sfx.locked(); ui.toast(`${challenge(e.id).hint}.`, 5000); } break;
      case 'prize':
        sfx.chest();
        effects.sparkle(e.x, e.y, e.z, '#ffcd75', 30);
        ui.showCard(mine ? 'Has encontrado' : `${who()} ha encontrado`, challenge(e.id).prize.text);
        break;
      case 'echo': sfx.echo(v); effects.ring(e.x, e.y + 0.3, e.z, e.r, '#bfe8ff', 0.45, 0.9); break;
      case 'roll-stone': sfx.charge(v); effects.dust(e.x, e.y, e.z, 10); break;
      case 'bubbles': sfx.bubbles(v); effects.ring(e.x, 0, e.z, 1.3, '#e8f8ff', 0.7, 0.8); effects.sparkle(e.x, 0.1, e.z, '#dff4ff', 6); break;
      case 'locked': if (e.p === me.id) { sfx.locked(); ui.toast('Está cerrada. La llave tiene que estar por aquí.'); } break;
      case 'open': sfx.open(Math.max(v, 0.4)); effects.dust(e.x, e.y, e.z, 12); break;
      case 'lever': sfx.lever(v); this.world.dungeon?.pull(); break;
      case 'push': sfx.push(v); effects.dust(e.x, D.floor, e.z, 6); break;
      case 'travel': if (e.p === me.id) { sfx.stairs(); ui.fade(); this.cameraRig.smooth = null; this.lockId = null; } break;
      case 'hit':
        (e.counter ? sfx.counter : e.heavy ? sfx.heavy : sfx.hit)(v);
        effects.hit(e.x, e.y, e.z, e.heavy, awayFrom(this.session.players.get(e.p)?.pos, e));
        if (e.counter) {
          effects.ring(e.x, e.y - 0.4, e.z, 2.6, '#ffb84a', 0.35, 0.9);
          const view = this.view.players.get(e.p);
          if (view) view.counterT = Math.min(view.counterT, 0.35); // ya lo ha gastado
        }
        if (e.p === me.id) {
          this.hitStop = e.counter ? 0.11 : e.heavy ? 0.075 : 0.045;
          this.cameraRig.shake(e.counter ? 0.6 : e.heavy ? 0.4 : 0.2);
          this.foe = { id: e.id, t: FOE_BAR };
        }
        this.fightT = 7;
        break;
      case 'perfect': {
        const view = this.view.players.get(e.p);
        if (view) view.counterT = P.counterTime;
        sfx.perfect(v);
        effects.ring(e.x, e.y + 0.1, e.z, 2.2, '#ffd98a', 0.4, 0.8);
        if (e.p !== me.id) break;
        this.slowT = SLOW_SECONDS;
        if (!this.taughtDodge) ui.toast('Esquiva perfecta: tu próximo golpe hace el doble de daño', 4500);
        this.taughtDodge = true;
        break;
      }
      case 'clink': sfx.clink(v); effects.sparkle(e.x, e.y, e.z, '#cfd8de', 5); break;
      case 'kill': sfx.enemyDie(v); effects.puff(e.x, e.y, e.z); break;
      case 'bossdead': {
        sfx.boom(0.6); sfx.light();
        const at = D.crypts.find((c) => c.boss.type === e.id).boss;
        if (e.id === 'boss') effects.boom(at.x, D.floor + 1, at.z);
        effects.sparkle(at.x, D.floor + 1.5, at.z, '#ffe3a0', 40);
        this.cameraRig.shake(1);
        ui.showBanner(e.id === 'boss' ? 'El Extinto ha caído' : 'La guardia de Sira ha terminado');
        break;
      }
      // ---- pozo de Poniente ----
      case 'flooded': if (e.p === me.id) { sfx.bubbles(1); ui.toast('El pozo está inundado hasta el borde. Muy abajo hay una luz, y no se mueve.', 6000); } break;
      case 'valve': sfx.lever(1); sfx.bubbles(v); effects.sparkle(e.x, e.y + 0.3, e.z, '#9fd0dc', 10); if (e.n < 4) ui.toast(`${e.n} de 4 válvulas cerradas`); break;
      case 'badvalve': sfx.wrong(1); sfx.splash(1); this.cameraRig.shake(0.4); ui.toast('Ese no era el orden: las válvulas se abren otra vez. Algo sale del agua.', 5000); break;
      case 'tide': sfx.solved(1); sfx.open(1); ui.showBanner('El agua baja'); break;
      case 'mirror': sfx.lever(v); break;
      case 'gleam': sfx.solved(Math.max(v, 0.6)); effects.sparkle(e.x, e.y, e.z, '#ffe3a0', 36); ui.showBanner('La luz ha llegado'); break;
      case 'lens': sfx.light(); effects.sparkle(e.x, e.y, e.z, '#ffe3a0', 16); break;
      case 'revealed': sfx.echo(1); effects.sparkle(e.x, e.y, e.z, '#ffe3a0', 30); this.cameraRig.shake(0.4); break;
      case 'spit': sfx.spit(v); break;
      case 'pop': sfx.pop(v); effects.sparkle(e.x, e.y, e.z, '#c7b8dc', 6); break;
      case 'thud': sfx.thud(v); effects.sparkle(e.x, e.y, e.z, '#e8dcc4', 3); break;
      case 'boom': sfx.boom(v); effects.boom(e.x, e.y, e.z); this.cameraRig.shake(0.9 * v); break;
      case 'crumble': effects.rubble(e.x, e.y, e.z); break;
      case 'torch': sfx.torch(v); effects.sparkle(e.x, e.y, e.z, '#ff9a4a', 14); break;
      case 'pickup': {
        const kind = e.kind;
        sfx[kind](v);
        effects.sparkle(e.x, e.y, e.z, { coin: '#ffcd75', heart: '#e0435a', light: '#fff2c0' }[kind], kind === 'light' ? 40 : 9);
        if (kind === 'light') ui.showCard(...(e.flag === 'luz2'
          ? ['El ascua de Poniente', 'Tiembla cuando te acercas a la puerta, como si oyera a la otra. Su faro está justo encima.']
          : ['El ascua del faro', 'Arde sin consumirse. Hay que llevarla al faro de la colina.']));
        break;
      }
      case 'region': if (e.p === me.id) { ui.showBanner(e.name); this.requestSave(); } break;
      case 'quest': sfx.quest(); ui.questChanged(); break;
      case 'ending': this.startEnding(e.flag); break;
      case 'roar': sfx.roar(1); this.cameraRig.shake(0.8); if (e.phase === 1) ui.showBanner(BOSSES[e.boss ?? 'boss']); break;
      case 'slam': sfx.boom(0.8 * v); effects.ring(e.x, e.y, e.z, e.r, '#ffd98a', 0.4); effects.dust(e.x, e.y, e.z, 24); this.cameraRig.shake(0.8 * v); break;
      case 'charge': sfx.charge(v); break;
      case 'puff': effects.puff(e.x, e.y, e.z); break;
    }
  }

  // ---------------- Conversaciones ----------------

  startTalk(title, lines) {
    this.lockId = null;
    this.player.aiming = false;
    this.dialogue.start(title, lines);
    this.setState('dialog');
    ui.updateDialog(this.dialogue);
  }

  updateDialog(dt) {
    const { input } = this;
    this.dialogue.update(dt);
    const next = ['interact', 'attack', 'jump', 'start'].some((a) => input.wasPressed(a));
    if (next && this.dialogue.advance()) {
      this.session.endTalk();
      this.setState('play');
      this.requestSave();
      return;
    }
    ui.updateDialog(this.dialogue);
  }

  // ---------------- Final ----------------

  // flag: qué faro se ha encendido ('faro' o 'poniente')
  startEnding(flag = 'faro') {
    if (this.dialogue.active) this.session.endTalk(true); // otro ha encendido el faro mientras hablabas
    this.dialogue.active = false;
    this.lockId = null;
    this.setState('ending');
    this.sfx.light();
    this.endingLight = WORLD.lighthouses.find((L) => L.flag === flag);
    ui.showEnding(this.session, flag === 'poniente');
    this.requestSave();
    if (!this.session.online) this.trySave(true);
  }

  // ---------------- Dibujo: una vez por fotograma ----------------

  // alpha (0..1): cuánto del siguiente paso ha pasado ya (ver views/session-view.js)
  draw(dt, alpha = 1) {
    const { session, input, player: p, world, cameraRig } = this;
    this.view.update(dt, session, alpha);
    const armed = !!this.view.players.get(p.id)?.model.sword?.visible;
    if (armed && !this.armed && this.state === 'play') this.sfx.draw(); // desenvaina
    this.armed = armed;
    this.effects.update(dt);
    const at = this.view.players.get(p.id)?.root.position ?? p.pos;

    // dentro de la cripta se esconde la isla entera, y al revés
    const inside = inDungeon(p.pos.x);
    if (inside !== this.inside) {
      this.inside = inside;
      world.setInside(inside);
    }
    world.dungeon?.update(dt, this.time, session, p.pos);
    if (!inside) {
      world.challenges?.update(dt, this.time, session, p.pos);
      world.places?.update(dt, session, p.pos);
      world.village?.update(dt, this.time, p.pos, [...[...session.players.values()].map((q) => q.pos), ...this.npcs.map((n) => n.pos)]);
      const fire = world.fires?.update(dt, this.time, session, p.pos, world.village.night) ?? Infinity;
      if (fire < 14 && Math.random() < dt * 9 && this.state === 'play') this.sfx.crackle(1 / (1 + (fire / 4) ** 2));
    }
    world.setHours(this.state === 'intro' ? this.intro.hours : session.hours);
    world.setLighthouse(session.flags.has('faro'), session.flags.has('poniente'));

    if (this.state === 'ending') this.endingCamera();
    else {
      const zoom = BEFORE_PLAYING.has(this.state) || (this.state === 'options' && BEFORE_PLAYING.has(this.optionsFrom)) ? 9 : input.zoom;
      cameraRig.update(dt, at, input.yaw, input.pitch, zoom, !!p.aiming);
    }
    if (this.state !== 'dialog') this.talkCamera.stop();
    this.talkCamera.apply(dt, this.camera, at, this.dialogue.index ?? 0, this.fov + this.cameraRig.inside * INDOOR_FOV);
    if (this.state === 'intro') this.intro.place(this.camera, cameraRig.look);
    world.extraFog = this.state === 'intro' ? this.intro.current.fog ?? 1 : 1;
    this.focus = this.state === 'intro' ? this.camera.position : p.pos; // lo que rodea la hierba nítida
    world.follow(this.state === 'ending' ? this.endingLight : this.state === 'intro' ? this.intro.at : at, this.camera);

    const target = this.lockId === null ? null : this.enemies.find((e) => e.id === this.lockId);
    this.lockMark.visible = !!target;
    if (target) {
      const v = this.view.enemies.get(target.id)?.root.position ?? target.pos;
      this.lockMark.position.set(v.x, v.y + 0.2 + 1.3 * sizeOf(target.type) + (target.type === 'ahogado' || target.type === 'capitan' ? 0.7 : 0) + Math.sin(this.time * 5) * 0.06, v.z);
      this.lockMark.rotation.y = this.time * 3;
    }
    this.drawHud(dt);
  }

  drawHud(dt) {
    const { session, player: p } = this;
    ui.updateHud(this, dt);
    this.drawFoe(dt);
    ui.showPrompt(this.state === 'play' ? interactionFor(p, session) : null, session);

    // ¿qué música toca?
    this.fightT = Math.max(0, this.fightT - dt);
    const boss = this.enemies.find((e) => isBoss(e.type) && e.mode !== 'sleep' && Math.abs(e.pos.z - p.pos.z) < 40);
    const elite = this.fightT > 0 && this.enemies.some((e) => e.type in ELITES && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 24);
    const night = session.hours > 20 || session.hours < 6;
    const home = Math.hypot(p.pos.x, p.pos.z - 30) < 45;
    this.music.setMood(this.state === 'ending' ? 'final' : (boss && this.inside) || elite ? 'jefe' : this.fightT > 0 ? 'combate' : this.inside ? 'cripta' : night ? 'noche' : home ? 'aldea' : 'dia');

    // marca del objetivo actual sobre el mundo
    this.lowT -= dt;
    if (this.lowT <= 0) {
      this.lowT = 0.25;
      const { hints } = this;
      const who = hints.step?.npc && this.npcs.find((n) => n.id === hints.step.npc);
      this.goal = this.goalPoint(who ? who.pos : hints.goal);
      ui.setChallenge(this.inside ? null : challengeStatus(p.pos, session, hints.challengeHelping));
    }
    ui.setMarker(this.state === 'play' && settings.marker ? this.goal : null, this.camera, p.pos);
  }

  // La vida del enemigo fijado o del último golpeado, sobre su cabeza (los grandes tienen su barra)
  drawFoe(dt) {
    this.foe.t = Math.max(0, this.foe.t - dt);
    const id = this.lockId ?? (this.foe.t > 0 ? this.foe.id : null);
    const e = id === null || this.state !== 'play' ? null : this.enemies.find((q) => q.id === id);
    const at = e && !isBoss(e.type) && !(e.type in ELITES) && this.view.enemies.get(id)?.root.position;
    ui.setFoe(at ? { x: at.x, y: at.y + 0.75 + sizeOf(e.type) + (e.type === 'ahogado' ? 0.7 : 0), z: at.z, part: e.hp / e.maxHp } : null, this.camera);
  }

  // Dónde está el siguiente objetivo. Si está al otro lado de la escalera, se señala la escalera.
  goalPoint(goal) {
    if (!goal) return null;
    const { pos } = this.player;
    const from = inDungeon(pos.x) ? cryptAt(pos.z) : null;
    const to = inDungeon(goal.x) ? cryptAt(goal.z) : null;
    let at = goal;
    if (from && from !== to) at = this.session.flags.has(from.ember) ? from.boss : from.exit;
    else if (to && !from) at = to.entrance;
    return { x: at.x, y: inDungeon(at.x) ? D.floor + (at.y ?? 2) : terrainHeight(at.x, at.z) + 2.4, z: at.z };
  }

  // La cámara rodea el faro mientras se enciende
  endingCamera() {
    const L = this.endingLight;
    const a = 2.2 + this.stateT * 0.07;
    const r = 46;
    const x = L.x + Math.sin(a) * r;
    const z = L.z + Math.cos(a) * r;
    const base = terrainHeight(L.x, L.z);
    this.camera.position.set(x, Math.max(terrainHeight(x, z) + 6, base + 9), z);
    this.camera.lookAt(L.x, base + L.h * 0.75, L.z);
  }
}
