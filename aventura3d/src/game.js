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
//   chart                  la carta terminada, cuando no queda nada por hacer (chart.js)
//
// En solitario, el mundo se para en todo lo que no sea "play". En línea nunca se para.

import * as THREE from 'three';
import { WORLD } from './sim/world-data.js';
import { NPCS } from './sim/npcs-data.js';
import { GOODS } from './sim/shop-data.js';
import { overheard, EARSHOT, lineSeconds } from './sim/gossip-data.js';
import { findNote } from './sim/notes-data.js';
import { Hints } from './hints.js';
import { QuestNews } from './quest-news.js';
import { Marks } from './marks.js';
import { Calls } from './calls.js';
import { actionName, named } from './pad.js';
import { LOOKS } from './looks.js';
import { LESSONS } from './lessons.js';
import { ELITES, BOSSES, isBoss, sizeOf } from './sim/elites-data.js';
import { eatState } from './sim/bag.js';
import { ANIMALS, pettedKinds } from './sim/wildlife-data.js';
import { WAVE_TIME } from './sim/enemies.js';
import { PLACES, place } from './sim/places-data.js';
import { ROUNDS } from './sim/sereno.js';
import { GOATS, CROWS_SEEN } from './sim/flock.js';
import { pouring } from './sim/weather.js';
import { houseAt } from './sim/village.js';
import { SHIP, SKIPPER } from './sim/ship.js';
import { CANDLES } from './sim/vigil.js';
import { DOWN } from './sim/ram.js';
import { RAIDS, RAID_COINS, RAID_HEARD } from './sim/raid.js';
import { campfire, CAMPFIRES, REST_TIMES, isLit, firesLit, travelBlock } from './sim/campfires.js';
import { placesFound } from './sim/places.js';
import { PLAYER as P, ARROW } from './sim/config.js';
import { terrainHeight, regionAt } from './sim/terrain.js';
import { DUNGEON as D, inDungeon, cryptAt } from './sim/dungeon-data.js';
import { BTN, ITEMS, NO_CMD, shortestAngle } from './sim/player.js';
import { interactionFor } from './sim/interactions.js';
import { challenge } from './sim/challenges-data.js';
import { challengeStatus } from './sim/challenges.js';
import { mainStep, lastStep } from './sim/quests-data.js';
import { MEMORIES, MEMORY_COINS, clock, company, recalling, timed } from './sim/memory.js';
import { LocalSession } from './local-session.js';
import { SessionView, CALM } from './views/session-view.js';
import { SceneCamera } from './scene-camera.js';
import { BOSS_SCENES } from './boss-scenes.js';
import { CREATURE_FX } from './creature-fx.js';
import { Effects } from './effects.js';
import { CameraRig } from './camera.js';
import { Dialogue } from './dialogue.js';
import { loadSave, writeSave, writeMark, takeSolo, ownsSolo } from './save.js';
import { settings } from './settings.js';
import { Film } from './film.js';
import { SHOTS } from './intro.js';
import { TITLE_SHOTS } from './title-film.js';
import { TalkCamera } from './talk-camera.js';
import { recap } from './recap.js';
import { Cheats } from './cheats.js';
import * as ui from './ui.js';

const AUTOSAVE_EVERY = 20;  // segundos
const LOCK_RANGE = 20;      // distancia para fijar un objetivo
const HUNT_RANGE = 28;      // y un animal: un ciervo te oye a unos doce metros andando
const idOf = (e) => (e ? (e.kind ? `a${e.id}` : e.id) : null); // el de un animal lleva una «a» delante, como en los sucesos
const SLOW = 0.3;           // tras una esquiva perfecta, los enemigos van a esta velocidad...
const SLOW_SECONDS = 0.9;   // ...durante este rato (solo en solitario)
const FOUND = 12;           // a esta distancia (m) de un compañero, quien llega tarde ya lo ha encontrado
const FOE_BAR = 3.5;        // segundos que se ve la vida de un enemigo golpeado
const HEAR = 14;            // a esta distancia los sonidos bajan a la mitad
const MENUS = new Set(['title', 'online', 'lobby', 'pause', 'options', 'map', 'shop', 'bag', 'rest', 'gameover', 'ending', 'chart']);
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
    this.view.onFx = (what, x, y, z, power) => {
      const d = Math.hypot(x - this.player.pos.x, z - this.player.pos.z);
      if (d < 45) CREATURE_FX[what](this, x, y, z, power, 1 / (1 + (d / HEAR) ** 2));
    };
    this.dialogue = new Dialogue(sfx);
    this.lockMark = this.createLockMark();
    this.time = 0;
    this.stateT = 0;
    this.saveTimer = AUTOSAVE_EVERY;
    this.saveWanted = false;
    this.slowT = 0;         // segundos que quedan de enemigos lentos
    this.foe = { id: null, t: 0 }; // último enemigo golpeado: se enseña su vida
    this.taught = new Set(); // golpes que ya se han explicado (lessons.js)
    this.taughtDodge = false;
    this.taughtRain = false;
    this.taughtFight = false;
    this.taughtMantle = false;
    this.taughtCall = false;
    this.taughtArrows = new Set(); // criaturas fuertes de las que ya se ha explicado cómo acertarles
    this.skipIntro = false; // lo ponen las pruebas (main.js)
    this.intro = new Film(SHOTS);
    this.titleFilm = new Film(TITLE_SHOTS, { loop: true });
    this.talkCamera = new TalkCamera(world.phys);
    this.sceneCamera = new SceneCamera(world.phys);
    this.fov = camera.fov;
    this.cardSoon = null;   // un cartel que espera: { t, what: [título, texto] }
    this.hitStop = 0;       // pausa brevísima al acertar un golpe: se nota el impacto
    this.inside = null;     // ¿estamos en la cripta?
    this.rained = 0;        // cuánto llovía en la imagen anterior
    this.lockId = null;     // enemigo fijado
    this.lowT = 0;
    this.stepDistance = 0;
    this.fightT = 0;        // segundos que quedan de música de combate
    this.onLeave = () => {}; // lo usa la partida en línea para despedirse
    this.cancelOnline = () => {}; // lo usa la partida en línea: olvida la entrada que esté en curso
    this.onBag = () => {};   // y esto, la mochila
    this.onShop = () => {};  // lo usan los menús: enseña lo que vende Bram
    this.onPad = () => {};   // lo usan los menús para moverse con el mando
    this.cheats = new Cheats(this);
    this.setSession(new LocalSession(world.phys));
    this.toTitle();
  }

  // ---------------- Atajos a la partida ----------------
  // La escena de cámara que toca ahora: la apertura, las vistas del menú principal o ninguna
  get film() {
    if (this.state === 'intro') return this.intro;
    return BEFORE_PLAYING.has(this.state) || (this.state === 'options' && BEFORE_PLAYING.has(this.optionsFrom)) ? this.titleFilm : null;
  }
  get inMenu() { return MENUS.has(this.state) && this.state !== 'ending'; }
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
    this.cheats.reset();
    this.soloStarted = false; // lo pone a true startSolo()
    this.view.reset();
    this.effects.clear();
    this.cameraRig.phys = session.phys;
    if (this.sceneCamera) this.sceneCamera.phys = session.phys;
    this.sceneCamera?.clear();
    this.cardSoon = null;
    ui.setFilming(false);
    this.cameraRig.smooth = null;
    this.lockId = null;
    this.slowT = 0;
    this.foe.id = null;
    this.inside = null;
    this.hints = new Hints();
    this.questNews = new QuestNews();
    this.marks = new Marks(this); // lo que se señala en el mapa
    this.markList = [];
    this.seeking = false; // ver seekMate()
    this.calls = new Calls(this); // los avisos del grupo
    this.lastSize = -1; // ver last()
    this.lastTodo = null;
    this.questNews.reset();
    this.hurtBy = null; // qué te ha herido la última vez (LESSONS)
    this.world.fires?.reset();
    this.saveWanted = false;
    this.saveTimer = AUTOSAVE_EVERY;
    this.lastProgress = session.progress;
    this.deadT = 0;
    ui.resetHud();
    ui.setGrouped(session.online);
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
    if (!save) writeMark('solo', null);
    this.marks.restore('solo');
    this.soloStarted = true;
    this.input.yaw = this.player.facing;
    this.sfx.start();
    if (save || this.skipIntro) this.setState('play');
    else { this.intro.restart(); this.stepT = 0; ui.startIntro(); this.setState('intro'); }
    if (!save) this.saveWanted = true;
  }
  newGame() { this.startSolo(null); }
  continueGame() { this.startSolo(loadSave()); } // se lee ahora: otra pestaña puede haberla cambiado

  // La partida en línea ya ha empezado y tenemos la primera foto
  enterOnline(session) {
    this.setSession(session);
    this.marks.restore(session.group);
    this.input.yaw = session.me.facing;
    this.sfx.start();
    this.setState('play');
    const told = recap(session);
    this.seeking = session.arrival === 'tarde';
    if (told) ui.showCard(told.title, told.text, 11000);
  }

  // Quien llega tarde tiene una señal hacia el compañero más cercano hasta que da con él
  seekMate() {
    if (!this.seeking) return null;
    const { pos, id } = this.player;
    const far = (p) => Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z);
    const mates = [...this.session.players.values()].filter((p) => p.id !== id && !p.away);
    if (!mates.length) return null;
    const mate = mates.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(mate) < FOUND) { this.seeking = false; return null; }
    return { ...this.goalPoint(mate.pos), color: LOOKS[mate.look ?? 0].color, name: mate.name };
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
    if (this.cheats.used) { this.saveWanted = false; return; }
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
    input.pollPad?.(dt, MENUS.has(this.state));
    if (MENUS.has(this.state)) {
      const { state } = this;
      this.onPad(dt);
      if (this.state !== state) input.endStep(); // el botón ya ha hecho lo suyo: que Maren no salte ni ruede al cerrar el menú
    }

    // el golpe se "clava" un instante (solo en solitario: en línea el tiempo es de todos)
    if (this.hitStop > 0 && !session.online && this.state === 'play') {
      this.hitStop -= dt;
      this.view.remember(session); // quieto de verdad: sin esto temblaría entre los dos últimos pasos
      return;
    }
    this.time += dt;
    this.stateT += dt;
    this.view.remember(session);

    this.updateScene(dt);
    const playing = this.state === 'play';
    if (this.film === this.titleFilm) this.titleFilm.update(dt);
    this.updateState(dt);
    if (this.session !== session) { input.endStep(); return; } // acaba de empezar otra partida

    if (session.online || playing) session.update(this.slowed(dt), playing && !this.watching ? this.cheats.before(this.command(dt)) : this.idleCommand());
    else session.idle(dt);
    if (playing) this.cheats.after(dt);
    for (const e of session.takeEvents()) this.onEvent(e);

    // La partida cree que estamos hablando, pero aquí no hay diálogo (se ha recargado la página a
    // media charla, por ejemplo): se da por cancelada para no quedarnos clavados
    this.ghostTalk = this.state === 'play' && this.player.talkingTo ? (this.ghostTalk ?? 0) + dt : 0;
    if (this.ghostTalk > 1) { session.endTalk(true); this.ghostTalk = 0; }

    if (playing) this.afterStep(dt);
    input.endStep();
  }

  // ¿Está Maren quieta mirando una escena? En línea no se para nadie: el tiempo es de todos
  get watching() { return this.sceneCamera.on && !this.session.online; }

  // Un jefe despierta o cae: lo enseña la cámara. what: 'wake' | 'fall'; at: dónde está; light: adonde vuelve su ascua
  startScene(id, what, at, light = null) {
    const { player: p } = this;
    if (this.state !== 'play' || Math.hypot(at.x - p.pos.x, at.z - p.pos.z) > 32 || p.dead || p.down > 0) return false;
    const angle = Math.atan2(p.pos.x - at.x, p.pos.z - at.z);
    this.sceneCamera.start(BOSS_SCENES[id][what], at, angle, light);
    if (!this.session.online) {
      this.input.yaw = p.facing = angle; // al volver, el jefe sigue delante
      p.calm = Math.max(p.calm ?? 0, BOSS_SCENES[id][what].seconds + 0.4); // nadie le pega mientras mira
    }
    ui.setFilming(true, !this.session.online);
    return true;
  }

  updateScene(dt) {
    const { sceneCamera, input } = this;
    if (!sceneCamera.on) return;
    const skip = !this.session.online && sceneCamera.t > 0.5 && ['start', 'interact', 'attack', 'jump', 'menu', 'roll'].some((a) => input.wasPressed(a));
    for (const c of sceneCamera.update(dt)) ui.showSceneCard(c.name, c.text, Math.max(1, sceneCamera.left - 0.35));
    if (skip || this.state !== 'play') { sceneCamera.stop(); ui.hideSceneCard(); input.endStep(); }
    if (!sceneCamera.on) ui.setFilming(false);
  }

  // Tras una esquiva perfecta los enemigos van despacio y tú no. En línea el tiempo es de todos
  slowed(dt) {
    if (this.slowT <= 0 || this.session.online) return dt;
    this.slowT -= dt;
    return dt * SLOW;
  }

  updateIntro(dt) {
    const skip = this.stateT > 0.4 && ['start', 'interact', 'attack', 'jump', 'menu'].some((a) => this.input.wasPressed(a));
    if (skip) { this.endIntro(); return; }
    for (const c of this.intro.update(dt)) {
      if (c.end) { this.endIntro(false); return; }
      if (c.text !== undefined) ui.showIntroText(c.text);
      if (c.sfx) this.sfx[c.sfx]();
      if (c.title) ui.showIntroTitle();
      if (c.bars) ui.openBars();
    }
    this.actMaren(dt);
  }

  // Coloca lo que sale en el plano: vecinos, la criatura y desde dónde se mira. Los vecinos vuelven a su sitio después
  setStage() {
    const { film, view } = this;
    view.eye = film?.floor !== undefined ? this.camera.position : null;
    view.puppet = film?.puppet ?? null;
    view.bare = !!film?.cast;
    if (view.puppet) for (const [id, v] of view.enemies) if (this.enemies.find((e) => e.id === id)?.type === view.puppet.type) v.entrance = true;
    const cast = this.state === 'intro' ? film.cast : null;
    if (this.placed && this.placed.cast !== cast) {
      for (const { n, pos, facing } of this.placed.list) { Object.assign(n.pos, pos); n.facing = facing; }
      this.placed = null;
    }
    if (!cast) return;
    this.placed ??= { cast, list: cast.map((c) => this.npcs.find((n) => n.id === c.id)).filter(Boolean).map((n) => ({ n, pos: { ...n.pos }, facing: n.facing })) };
    for (const { n } of this.placed.list) {
      const c = cast.find((q) => q.id === n.id);
      Object.assign(n.pos, { x: c.x, y: this.session.phys.standAt(c.x, c.z), z: c.z });
      n.facing = c.facing;
      n.speed = 0;
      n.speaking = !!c.talks;
    }
  }

  // En la apertura, Maren no la mueve el jugador sino la escena
  actMaren(dt) {
    const { maren } = this.intro;
    if (!this.intro.current.walk) return;
    const p = this.player;
    maren.y = this.session.phys.standAt(maren.x, maren.z);
    Object.assign(p.pos, { x: maren.x, y: maren.y, z: maren.z });
    p.facing = maren.facing;
    p.speed = maren.speed;
    this.stepT += p.speed * dt;
    if (this.stepT > 0.78) { this.stepT = 0; this.sfx.step(0.8); }
  }

  endIntro(skipped = true) {
    if (this.state !== 'intro') return;
    if (skipped) ui.fade(); // el corte no se ve
    this.player.respawn(WORLD.start.x, WORLD.start.z); // donde termina la escena
    this.input.yaw = this.player.facing;
    if (skipped) this.cameraRig.smooth = null;
    this.setState('play');
  }

  updateState(dt) {
    const { input } = this;
    const accept = input.wasPressed('start');
    switch (this.state) {
      case 'title':
        if (accept) this.continueGame();
        break;
      case 'online':
      case 'lobby':
        if (input.wasPressed('menu') && this.state === 'online') { this.cancelOnline(); this.setState('title'); }
        break;
      case 'intro':
        this.updateIntro(dt);
        break;
      case 'play':
        if (input.wasPressed('menu')) this.setState('pause');
        else if (input.wasPressed('map')) this.setState('map');
        else if (input.wasPressed('bag')) this.setState('bag');
        else if (input.wasPressed('eat')) this.eat();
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
      case 'bag':
        if (input.wasPressed('menu') || input.wasPressed('bag')) this.setState('play');
        else if (input.wasPressed('eat')) this.eat();
        this.onBag();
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
          ui.setGameOver(this.coins, this.hurtBy);
          this.setState('gameover');
        }
        break;
      case 'gameover':
        if (accept) this.retry();
        break;
      case 'ending':
        if (this.stateT > 4 && (accept || input.wasPressed('menu'))) this.setState('play');
        break;
      case 'chart':
        if (input.wasPressed('menu')) this.setState('play');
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

  // Una pieza de carne de la mochila (sim/bag.js)
  eat() {
    const why = { vacia: 'No llevas carne. La dejan los animales al cazarlos.', lleno: 'No te hace falta: tienes toda la vida.' }[eatState(this.player, this.session)];
    if (why) { this.sfx.locked(); ui.toast(why, 3000); } else this.session.eat();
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
    if (input.wasPressed('call') && session.online) session.call(p.down > 0 ? null : this.calls.aim());
    const bow = ITEMS[p.item] === 'arco' && session.flags.has('arco');
    p.aiming = input.aiming = bow && input.isDown('use') && p.active && !p.swimming && !p.rolling;
    if (bow ? input.wasReleased('use') : input.wasPressed('use')) b |= BTN.use; // el arco dispara al soltar

    let aim = input.yaw;
    let { pitch } = input;
    const target = this.updateLock(dt);
    if (target) {
      b |= BTN.lock;
      ({ aim, pitch } = this.aimAt(target.kind ? this.leadOn(target) : { x: target.pos.x, y: target.pos.y + 0.45 * sizeOf(target.type), z: target.pos.z }));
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

  // A un animal que corre se le tira delante: donde estará cuando llegue la flecha
  leadOn(a) {
    const { pos } = this.player;
    const t = Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z) / ARROW.speed;
    return { x: a.pos.x - Math.sin(a.facing) * a.speed * t, y: a.pos.y + a.kind.height * 0.6, z: a.pos.z - Math.cos(a.facing) * a.speed * t };
  }

  // Qué hay en el centro de la pantalla: un enemigo, un muro, el suelo... o aire, si no hay nada hasta "far" (m)
  crosshairPoint(far = 60) {
    const { yaw, pitch } = this.input;
    const d = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    const start = this.cameraRig.distance;
    const c = this.camera.position;
    const o = { x: c.x + d.x * start, y: c.y + d.y * start, z: c.z + d.z * start };
    let t = this.session.phys.raycast(o, d, far, 0);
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
    for (const a of this.session.wildlife?.list ?? []) {
      if (!a.shown || a.mode === 'cae' || a.kind.pet) continue;
      const ex = a.pos.x - o.x;
      const ey = a.pos.y + a.kind.height * 0.6 - o.y;
      const ez = a.pos.z - o.z;
      const along = ex * d.x + ey * d.y + ez * d.z;
      if (along > 0 && along < t && Math.hypot(ex - d.x * along, ey - d.y * along, ez - d.z * along) < 0.25 + a.kind.radius) t = along;
    }
    return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
  }

  // Lo que se puede fijar por su id: un enemigo o, para cazar, un animal del monte (los que tienen dueño no: se pagan)
  lockable(id) { return this.enemies.find((e) => e.id === id) ?? this.prey.find((a) => idOf(a) === id); }
  get prey() { return (this.session.wildlife?.list ?? []).filter((a) => a.shown && a.mode !== 'cae' && !a.kind.pet && !a.kind.price); }

  // Fijar objetivo: la cámara lo sigue y te mueves alrededor de él sin perderlo de vista
  updateLock(dt) {
    const { input, player: p } = this;
    const dist = (e) => Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
    const pick = (range, list = this.enemies) => {
      let best = null;
      let bestScore = Infinity;
      for (const e of list) {
        const d = dist(e);
        if (d > range || Math.abs(e.pos.y - p.pos.y) > 8 || e.mode === 'sleep') continue;
        const off = Math.abs(shortestAngle(input.yaw, Math.atan2(-(e.pos.x - p.pos.x), -(e.pos.z - p.pos.z))));
        const score = d + off * 7; // lo cercano y lo que tienes delante, primero
        if (score < bestScore) { best = e; bestScore = score; }
      }
      return best;
    };
    if (input.wasPressed('lock')) {
      const e = this.lockId === null ? pick(LOCK_RANGE) ?? pick(HUNT_RANGE, this.prey) : null; // los enemigos, primero
      this.lockId = idOf(e);
      if (e) this.sfx.lock();
    }
    if (this.lockId === null) return null;
    let e = this.lockable(this.lockId);
    if (!e || dist(e) > (e.kind ? HUNT_RANGE : LOCK_RANGE) + 6 || !p.active) {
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
    if (this.cardSoon && (this.cardSoon.t -= dt) <= 0) { ui.showCard(...this.cardSoon.what); this.cardSoon = null; }
    this.updateSave(dt);
    this.hints.update(dt, mainStep(this.session) ?? this.last(), inDungeon(p.pos.x) ? null : challengeStatus(p.pos, this.session)?.id);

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

  // Lo último que hacer, si ya no queda nada más. Se avisa al llegar a ese punto, y al volver otro día
  last() {
    const { session } = this;
    const size = session.flags.size + session.talked.size;
    if (size !== this.lastSize) { // solo se mira cuando cambia algo
      this.lastSize = size;
      const before = this.lastTodo;
      this.lastTodo = lastStep(session);
      if (this.lastTodo && !before) { this.sfx.quest(); ui.toast('Ya no queda nada en blanco en tu carta de Halmar. Enséñasela a Aldren.', 7000); }
    }
    return this.lastTodo;
  }

  // Una sacudida (0..1): tiembla la cámara y vibra el mando
  jolt(amount, rumble = true) {
    this.cameraRig.shake(amount);
    if (rumble) this.input.rumble?.(amount);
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
        if (e.p === me.id) { ui.flashDamage(); this.jolt(0.7); this.learn(e.why); }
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
        this.talkCamera.start(this.view.npcs[i]?.model.root.position ?? this.npcs[i].pos, def.look.scale);
      }
        break;
      case 'gossip': { // unos vecinos hablan entre ellos: se oye al pasar
        const [who, line] = overheard(e.chat, e.line);
        const { def } = this.npcs.find((n) => n.id === who);
        sfx.murmur(v, def.voice, line.length);
        if (Math.hypot(e.x - me.pos.x, e.z - me.pos.z) < EARSHOT + 2) ui.showOverheard(def.name, line, lineSeconds(line) * 1000);
        break;
      }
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
      case 'mark': // otro ha marcado un sitio: solo se avisa la primera vez, no cada vez que la mueve
        if (e.moved) break;
        sfx.paper();
        ui.toast(`${who()} ha marcado un sitio en el mapa: ${regionAt(e.at.x, e.at.z)}`, 4500);
        break;
      case 'call': this.hearCall(e); break;
      case 'reward': sfx.quest(); ui.showCard('Encargo cumplido', e.text); break;
      case 'chest': {
        const c = D.chests.find((q) => q.id === e.id);
        sfx.chest();
        effects.sparkle(e.x, e.y, e.z, '#ffcd75', 24);
        ui.showCard(mine ? 'Has encontrado' : `${who()} ha encontrado`, named(c.text));
        break;
      }
      // ---- lugares de la isla ----
      case 'place': {
        const cold = campfire(e.id) && !isLit(campfire(e.id), this.session.flags);
        ui.toast(`${place(e.id).name} · ${placesFound(this.session)} de ${PLACES.length} lugares${cold ? '. La hoguera está apagada: se puede encender' : ''}`, cold ? 6000 : 4200);
        sfx.paper();
        break;
      }
      // ---- el sereno ----
      case 'sereno':
        if (e.what === 'apaga') {
          sfx.wrong(v);
          effects.puff(e.x, e.y + 0.6, e.z);
          if (Math.hypot(e.x - me.pos.x, e.z - me.pos.z) < 30) ui.toast('El farol se ha apagado. No quería que lo alcanzaran. Quizá vuelva mañana por la noche.', 6000);
          break;
        }
        sfx.handbell(Math.max(v, 0.4));
        if (e.what === 'posa') effects.sparkle(e.x, e.y + 0.4, e.z, '#ffcf86', 24);
        else if (!this.metSereno && Math.hypot(e.x - me.pos.x, e.z - me.pos.z) < 30) {
          this.metSereno = true;
          ui.toast('El farol te ha visto y echa a andar despacio. No parece que huya.', 5500);
        }
        break;
      // ---- las cabras de los Arce ----
      case 'flock': this.goatNews(e); break;
      case 'goat': {
        const g = GOATS[e.i];
        this.leading = false;
        const left = GOATS.filter((q) => !this.session.flags.has(q.flag) && q !== g).length;
        sfx.bleat(1);
        sfx.solved(0.6);
        const prize = g.heart ? 'Edda ha hecho queso para todos. Tu vida máxima aumenta.' : `Entre todos te dan ${g.coins} monedas.`;
        ui.showCard(`${g.name[0].toUpperCase()}${g.name.slice(1)} ya está en casa`, `${prize} ${left === GOATS.length - 1 ? 'Si vuelves con heridas, su leche te curará del todo una vez al día.' : left ? 'Lena dice que falta una.' : 'Las tres que quedaban de los Arce.'}`);
        this.requestSave();
        break;
      }
      case 'milk':
        sfx.heart();
        effects.sparkle(e.x, e.y + 1, e.z, '#fff3d8', 16);
        if (mine) ui.toast(`Leche tibia de ${GOATS[e.i].name}. Has recuperado toda la vida. Mañana dará más.`, 5000);
        break;
      case 'ram': // la Abuela, en el asalto (sim/ram.js)
        if (e.what === 'paw') { sfx.bleat(Math.max(v, 0.3), 0.72); effects.dust(e.x, e.y, e.z, 5); break; }
        sfx.heavy(v);
        this.view.enemies.get(e.id)?.tumble(DOWN);
        effects.hit(e.x, e.y + 0.5, e.z, true);
        effects.dust(e.x, e.y, e.z, 10);
        if (e.first) ui.toast('La Abuela ha embestido y lo ha tirado al suelo. Mientras no se levante, es tuyo.', 6500);
        break;
      // ---- las velas de los diecinueve ----
      case 'candle':
        sfx.candle(v, e.n);
        effects.sparkle(e.x, e.y, e.z, '#ffcf86', 4);
        if (e.n === 1) ui.toast(`${mine ? 'Has encendido' : `${who()} ha encendido`} la primera vela por los de la Perpetua. Hay sitio para ${CANDLES}.`, 5000);
        else if (e.n === CANDLES) ui.toast('Arden las diecinueve. En las casas se abre una puerta, y luego otra.', 6000);
        break;
      case 'vigil':
        if (Math.hypot(e.x - me.pos.x, e.z - me.pos.z) > EARSHOT + 5 && !e.first) break;
        sfx.solved(0.6);
        if (e.first) ui.showCard('Halmar ha velado a los suyos', 'En el suelo arde una vela más. No la ha encendido nadie. Tu vida máxima aumenta.');
        else ui.toast('Los vecinos vuelven a casa. En el suelo arde una vela más. Has recuperado toda la vida.', 6000);
        this.requestSave();
        break;
      // ---- algo baja a la aldea ----
      case 'raid':
        if (e.what === 'start') { this.raidTold = false; break; }
        if (!this.raidTold || inDungeon(me.pos.x)) break;
        if (e.what === 'won') { sfx.solved(0.6); ui.toast(`La aldea vuelve a abrir las puertas. Entre todos han juntado ${RAID_COINS} monedas para ti.`, 6000); }
        else ui.toast('Lo que bajó de la niebla se ha ido. En la aldea falta un saco de harina.', 6000);
        break;
      case 'alarm': // se oye de lejos; el aviso sale al primer toque que oyes, también si acabas de salir de la cripta
        if (inDungeon(me.pos.x) || Math.hypot(e.x - me.pos.x, e.z - me.pos.z) > RAID_HEARD) break;
        sfx.anvil(Math.max(v, 0.25));
        effects.sparkle(e.x, e.y + 0.9, e.z + 1, '#ffd98a', 5);
        if (this.raidTold) break;
        this.raidTold = true;
        ui.toast(`Suena el yunque de la aldea. Algo baja de la niebla por ${RAIDS.find((r) => r.id === e.id).where}.`, 6500);
        break;
      case 'lantern': {
        const r = ROUNDS.find((q) => q.id === e.id);
        sfx.solved(0.7);
        effects.sparkle(e.x, e.y + 0.4, e.z, '#ffcf86', 30);
        ui.showCard(mine ? 'Bajo el farol' : `${who()} ha mirado bajo el farol`, r.text);
        this.requestSave();
        break;
      }
      // ---- el barco ----
      case 'skipper':
        if (e.p !== me.id) break;
        this.startTalk(SKIPPER.name, e.lines);
        if (this.world.ship) this.talkCamera.start(this.world.ship.skipper);
        break;
      case 'pilot':
        sfx.bought();
        ui.showCard(mine ? 'La paga del práctico' : `${who()} ha cobrado la paga del práctico`, `${SKIPPER.pay} monedas. En ${SHIP.name} hay harina para todo el invierno.`);
        this.requestSave();
        break;
      case 'cache':
        sfx.chest();
        effects.sparkle(e.x, e.y + 0.8, e.z, '#ffcd75', 18);
        ui.toast(`${mine ? 'En el cofre había' : `${who()} ha encontrado`} ${e.n} monedas`);
        break;
      // ---- criaturas fuertes ----
      case 'growl': sfx.growl(v, e.kind); break;
      case 'howl': sfx.howl(Math.max(v, 0.5)); this.jolt(0.4); break;
      case 'elitedead':
        sfx.boom(0.5);
        this.jolt(0.7);
        this.cardSoon = { t: 1.9, what: [`${ELITES[e.id].name} ha caído`, `${ELITES[e.id].text} Había ${ELITES[e.id].coins} monedas entre sus restos.`] }; // cuando ya ha caído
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
        {
          const away = awayFrom(this.session.players.get(e.p)?.pos, e);
          effects.hit(e.x, e.y, e.z, e.heavy, away);
          const foe = e.animal ? null : this.view.enemies.get(e.id);
          if (foe && away !== null) { foe.away = away; foe.knock(away, foe.heavyBody ? 0.22 : e.heavy || e.counter ? 1 : 0.6); }
        }
        if (e.counter) {
          effects.ring(e.x, e.y - 0.4, e.z, 2.6, '#ffb84a', 0.35, 0.9);
          const view = this.view.players.get(e.p);
          if (view) view.counterT = Math.min(view.counterT, 0.35); // ya lo ha gastado
        }
        if (e.p === me.id) {
          this.hitStop = e.counter ? 0.11 : e.heavy ? 0.075 : 0.045;
          this.jolt(e.counter ? 0.6 : e.heavy ? 0.4 : 0.2);
          if (!e.animal) this.foe = { id: e.id, t: FOE_BAR };
        }
        if (!e.animal || ANIMALS[e.animal].charges) this.fightT = 7; // cazar un conejo no es una pelea
        break;
      case 'perfect': {
        const view = this.view.players.get(e.p);
        if (view) view.counterT = P.counterTime;
        sfx.perfect(v);
        effects.ring(e.x, e.y + 0.1, e.z, 2.2, '#ffd98a', 0.4, 0.8);
        if (e.p !== me.id) break;
        input.rumble?.(0.3); // sin temblor: ha salido bien
        this.slowT = SLOW_SECONDS;
        if (!this.taughtDodge) ui.toast('Esquiva perfecta: tu próximo golpe hace el doble de daño', 4500);
        this.taughtDodge = true;
        break;
      }
      case 'clink': sfx.clink(v); effects.sparkle(e.x, e.y, e.z, '#cfd8de', 5); break;
      case 'muffled': // la niebla que lleva encima se traga el golpe
        sfx.muffled(v);
        effects.mist(e.x, e.y, e.z);
        if (e.p !== me.id) break;
        this.fightT = 7;
        if (!this.taughtMantle) ui.toast('La niebla que lo envuelve se traga el golpe. La espada la arranca en tres; la pólvora, o devolver una esquiva perfecta, de una vez.', 8000);
        this.taughtMantle = true;
        break;
      case 'warded': // una criatura fuerte se libra de la flecha, cada una a su manera
        if (e.id === 'loba') { sfx.roll(v); effects.dust(e.x, e.y, e.z, 8); }
        else if (e.id === 'luzverde') { sfx.torch(v); effects.sparkle(e.x, e.y, e.z, '#ffb45a', 12); }
        else { sfx.clink(v); effects.sparkle(e.x, e.y, e.z, '#cfd8de', 7); }
        if (e.p !== me.id) break;
        this.fightT = 7;
        if (!this.taughtArrows.has(e.id)) ui.toast(ELITES[e.id].arrows, 7000);
        this.taughtArrows.add(e.id);
        break;
      case 'torn': sfx.torn(v); effects.mist(e.x, e.y, e.z, 26); effects.ring(e.x, e.y - 0.3, e.z, 2.4, '#dfe8ec', 0.45, 0.7); break;
      // ---- los animales (sim/wildlife.js) ----
      case 'startle': sfx.rustle(v); if (Math.random() < 0.4) sfx.animal(e.kind, v * 0.8); break;
      case 'snort': sfx.animal('jabali', Math.max(v, 0.3)); effects.dust(e.x, e.y, e.z, 7); break;
      case 'bark': sfx.animal('perro', v); break;
      case 'yelp': sfx.yelp(v); if (mine) ui.toast(e.kind === 'perro' ? 'El perro se aparta y te mira desde lejos.' : 'El gato bufa y se va.', 3500); break;
      case 'eat': sfx.meat(v); if (mine) effects.sparkle(e.x, e.y, e.z, '#e0a070', 8); break;
      case 'slain': {
        const { owner, price } = ANIMALS[e.kind];
        sfx.enemyDie(v * 0.5);
        effects.dust(e.x, e.y - 0.3, e.z, 8);
        if (mine && owner) ui.toast(e.owed ? `Era ${owner}. Le has dejado ${e.owed} ${e.owed === 1 ? 'moneda' : 'monedas'}${e.owed < price ? ', todo lo que llevabas' : ''}.` : `Era ${owner}, y no llevas con qué pagarlo.`, 5000);
        break;
      }
      case 'pet': {
        sfx.animal(e.kind === 'cabra' ? 'oveja' : e.kind, Math.max(v, 0.3) * 0.7);
        effects.sparkle(e.x, e.y, e.z, '#ffe9c4', e.first ? 14 : 5);
        this.view.players.get(e.p)?.point();
        const kinds = pettedKinds(this.session.flags);
        if (e.first) ui.toast(`Primera vez que se deja acariciar ${e.kind === 'cabra' ? 'una cabra' : ANIMALS[e.kind].name}. Animales distintos: ${kinds}.`, 5000);
        else if (mine && e.kind === 'perro') ui.toast('El perro se viene contigo un rato.', 3500);
        break;
      }
      case 'kill': {
        const view = this.view.enemies.get(e.id);
        const crypt = D.crypts.find((c) => c.boss.type === e.kind);
        const home = crypt && !this.session.memory.now && !this.session.flags.has(crypt.ember) ? { x: crypt.boss.x, y: D.floor + 1.3, z: crypt.boss.z } : null;
        const ground = Math.min(e.y, this.session.phys.groundAt(e.x, e.z, e.y + 0.3));
        sfx.enemyDie(v);
        if (!this.view.die(e.id, e.kind, { ground, away: view?.away, home })) effects.puff(e.x, e.y, e.z);
        const scene = home && this.startScene(e.kind, 'fall', { x: e.x, y: D.floor, z: e.z }, home);
        if (!scene && (e.kind in ELITES || crypt)) this.hitStop = 0.2; // el golpe final se nota
        break;
      }
      case 'bossdead': {
        sfx.boom(0.6); sfx.light();
        const at = D.crypts.find((c) => c.boss.type === e.id).boss;
        if (this.sceneCamera.on) break; // lo cuenta la escena
        effects.sparkle(at.x, D.floor + 1.5, at.z, '#ffe3a0', 40);
        this.jolt(1);
        ui.showBanner(e.id === 'boss' ? 'El Extinto ha caído' : 'La guardia de Sira ha terminado');
        break;
      }
      // ---- los recuerdos de los jefes ----
      case 'recalled': {
        const c = D.crypts.find((q) => q.boss.type === e.id);
        sfx.candle(1, 1);
        effects.mist(c.boss.x, D.floor + 1.5, c.boss.z, 40);
        if (!mine) ui.toast(`${who()} ha despertado el recuerdo ${MEMORIES[e.id].of}, en ${MEMORIES[e.id].place}`, 6000);
        break;
      }
      case 'remembered': {
        const c = D.crypts.find((q) => q.boss.type === e.id);
        sfx.light();
        effects.mist(c.boss.x, D.floor + 1.5, c.boss.z, 40);
        effects.sparkle(c.boss.x, D.floor + 1.5, c.boss.z, '#ffe3a0', 40);
        const mark = !e.old ? 'Queda apuntado en el mapa.' : e.record ? `Vuestra mejor marca: antes, ${timed(e.old, e.oldParty)}.` : `La mejor sigue siendo ${timed(e.old, e.oldParty)}.`;
        ui.showCard(`${MEMORIES[e.id].name}, en ${clock(e.time)}`, `${company(e.party)}. ${mark} Junto a la vela había ${MEMORY_COINS} monedas.${e.heart ? ' Recordados los dos, tu vida máxima aumenta.' : ''}`);
        this.requestSave();
        break;
      }
      case 'forgotten': if (this.inside) ui.toast('En la cámara no queda nadie que recuerde. La niebla se deshace y la vela espera.', 5000); break;
      // ---- pozo de Poniente ----
      case 'flooded': if (e.p === me.id) { sfx.bubbles(1); ui.toast('El pozo está inundado hasta el borde. Muy abajo hay una luz, y no se mueve.', 6000); } break;
      case 'valve': sfx.lever(1); sfx.bubbles(v); effects.sparkle(e.x, e.y + 0.3, e.z, '#9fd0dc', 10); if (e.n < 4) ui.toast(`${e.n} de 4 válvulas cerradas`); break;
      case 'badvalve': sfx.wrong(1); sfx.splash(1); this.jolt(0.4); ui.toast('Ese no era el orden: las válvulas se abren otra vez. Algo sale del agua.', 5000); break;
      case 'tide': sfx.solved(1); sfx.open(1); ui.showBanner('El agua baja'); break;
      case 'mirror': sfx.lever(v); break;
      case 'gleam': sfx.solved(Math.max(v, 0.6)); effects.sparkle(e.x, e.y, e.z, '#ffe3a0', 36); ui.showBanner('La luz ha llegado'); break;
      case 'lens': sfx.light(); effects.sparkle(e.x, e.y, e.z, '#ffe3a0', 16); break;
      case 'revealed': sfx.echo(1); effects.sparkle(e.x, e.y, e.z, '#ffe3a0', 30); this.jolt(0.4); break;
      case 'spit': { // El Extinto da un respingo al escupir
        sfx.spit(v);
        const boss = this.enemies.find((q) => q.type === 'boss' && q.mode === 'hover' && Math.hypot(q.pos.x - e.x, q.pos.z - e.z) < 2);
        this.view.enemies.get(boss?.id)?.recoil?.();
        break;
      }
      case 'pop': sfx.pop(v); effects.sparkle(e.x, e.y, e.z, '#c7b8dc', 6); break;
      case 'thud': sfx.thud(v); effects.sparkle(e.x, e.y, e.z, '#e8dcc4', 3); break;
      case 'boom': sfx.boom(v); effects.boom(e.x, e.y, e.z); this.jolt(0.9 * v); break;
      case 'crumble': effects.rubble(e.x, e.y, e.z); break;
      case 'torch': sfx.torch(v); effects.sparkle(e.x, e.y, e.z, '#ff9a4a', 14); break;
      case 'pickup': {
        const kind = e.kind;
        sfx[kind](v);
        effects.sparkle(e.x, e.y, e.z, { coin: '#ffcd75', heart: '#e0435a', light: '#fff2c0', meat: '#e0a070' }[kind], kind === 'light' ? 40 : 9);
        if (kind === 'meat' && mine && !this.toldMeat) { this.toldMeat = true; ui.toast(`Carne a la mochila. ${actionName('eat')} para comer: medio corazón cada una.`, 5000); }
        if (kind === 'light') ui.showCard(...(e.flag === 'luz2'
          ? ['El ascua de Poniente', 'Tiembla cuando te acercas a la puerta, como si oyera a la otra. Su faro está justo encima.']
          : ['El ascua del faro', 'Arde sin consumirse. Hay que llevarla al faro de la colina.']));
        break;
      }
      case 'region': if (e.p === me.id) { ui.showBanner(e.name); this.requestSave(); } break;
      case 'quest': sfx.quest(); ui.questChanged(); break;
      case 'ending': this.startEnding(e.flag); break;
      case 'chart': if (!e.again || e.p === me.id) this.openChart(); break;
      case 'roar': { // el rugido suena cuando el dibujo abre la boca (creature-fx.js)
        const view = this.view.enemies.get(e.id);
        if (view) view.entrance = !!e.long;
        else { sfx.roar(1); this.jolt(0.8); }
        const id = e.boss ?? 'boss';
        if (e.long && this.startScene(id, 'wake', { x: e.x, y: D.floor, z: e.z })) break;
        if (e.phase === 1) ui.showBanner(BOSSES[id]);
        break;
      }
      case 'slam': sfx.boom(0.8 * v); effects.wave(e.x, e.y, e.z, e.r, '#ffd98a', WAVE_TIME); effects.dust(e.x, e.y, e.z, 24); this.jolt(0.8 * v); break;
      case 'charge': sfx.charge(v); break;
      case 'puff': effects.puff(e.x, e.y, e.z); break;
    }
  }

  // Un compañero avisa de algo (o uno mismo: así se ve que ha salido)
  hearCall(e) {
    const { me } = this.session;
    const by = this.session.players.get(e.p);
    if (!by) return;
    this.calls.add(e);
    this.sfx.call(e.what, e.p === me.id ? 0.6 : 1);
    this.view.players.get(e.p)?.point();
    if (['here', 'chest'].includes(e.what)) this.effects.ring(e.x, e.y + 0.1, e.z, 2.2, LOOKS[by.look ?? 0].color, 0.9, 0.9);
    if (e.p === me.id || this.taughtCall || ['coming', 'hey'].includes(e.what)) return;
    this.taughtCall = true;
    ui.toastLater(`${by.name} te avisa. Mira hacia su señal y pulsa ${actionName('call')} para contestar «¡Voy!». Si miras otra cosa, la señalas tú.`, 7000);
  }

  // La bocina del barco (sim/ship.js) se oye en toda la isla. La primera vez con cada faro, un aviso dice de dónde viene
  hearHorn(volume) {
    this.sfx.foghorn(volume);
    const both = this.session.flags.has('poniente');
    const told = both ? 'entra' : 'duda';
    if (this.hornTold === told || this.session.flags.has(SKIPPER.flag) || this.state !== 'play') return;
    this.hornTold = told;
    ui.toastLater(both ? 'Suena la bocina de un barco. Esta vez no se aleja: hoy hay alguien en el embarcadero de Lago Hondo.' : 'Una bocina, en el mar de poniente. Un barco ve la luz y no se decide a entrar.', 6500);
  }

  // La primera vez que algo te hiere, un aviso dice cómo se evita. Si te vence, lo dice la pantalla de derrota
  learn(why) {
    this.hurtBy = LESSONS[why] ?? null;
    if (!this.hurtBy || this.taught.has(why)) return;
    if (this.player.hp > 0) { this.taught.add(why); ui.toast(ui.lessonText(this.hurtBy), 7000); }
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

  // Lo que le pasa a la cabra que está fuera. Solo se le cuenta a quien está cerca
  goatNews(e) {
    const { me } = this.session;
    const { name, where } = GOATS[e.i];
    if (e.what === 'pierde') { if (this.leading) ui.toast(`Nadie ha vuelto a por ${name}. Se ha ido otra vez a su peña.`, 6000); this.leading = false; return; }
    if (inDungeon(me.pos.x) && !this.leading) return;
    const d = Math.hypot(e.x - me.pos.x, e.z - me.pos.z);
    if (e.what === 'cuervos') { if (d < CROWS_SEEN + 10) { this.sfx.caw(0.6); ui.toastLater(`Unos cuervos dan vueltas sobre ${where}. Esperan algo.`, 6500); } return; }
    if (e.what === 'espera') { if (this.leading) ui.toast(`Has dejado atrás a ${name}. Espera donde la dejaste: no sabe viajar por las hogueras ni bajar a las criptas.`, 6500); return; }
    if (d > 45) return;
    if (e.what === 'libre') ui.toast(`Los lobos ya no están y los cuervos se van. Desde la peña te mira una cabra. Acércate.`, 6500);
    else if (e.what === 'miedo') ui.toast(`${name[0].toUpperCase()}${name.slice(1)} tiene miedo y no da un paso. Hay algo cerca.`, 5000);
    else if (e.what === 'sigue') {
      this.sfx.bleat(1);
      if (!this.leading) ui.toast(`En el collar pone «${name}, de los Arce». Te sigue: llévala a la aldea.`, 6000);
      this.leading = true;
    }
  }

  // La carta terminada: la primera vez la ve todo el grupo; después se abre desde el mapa o en la pared de Aldren
  openChart() {
    if (this.dialogue.active) this.session.endTalk(true);
    this.dialogue.active = false;
    this.lockId = null;
    this.sfx.solved(0.7);
    ui.hideToast();
    this.setState('chart');
    this.requestSave();
  }

  // ---------------- Dibujo: una vez por fotograma ----------------

  // alpha (0..1): cuánto del siguiente paso ha pasado ya (ver views/session-view.js)
  draw(dt, alpha = 1) {
    const { session, input, player: p, world, cameraRig } = this;
    this.setStage();
    this.view.update(dt, session, alpha);
    const armed = !!this.view.players.get(p.id)?.model.sword?.visible;
    if (armed && !this.armed && this.state === 'play') this.sfx.draw(); // desenvaina
    this.armed = armed;
    this.effects.update(dt);
    const at = this.view.players.get(p.id)?.root.position ?? p.pos;

    // dentro de la cripta se esconde la isla entera, y al revés
    const inside = this.film ? this.film.floor !== undefined : inDungeon(p.pos.x);
    if (inside !== this.inside) {
      this.inside = inside;
      world.setInside(inside);
    }
    world.dungeon?.update(dt, this.time, session, inside && this.film ? this.camera.position : p.pos);
    if (!inside) {
      world.challenges?.update(dt, this.time, session, p.pos);
      world.places?.update(dt, session, p.pos);
      const eye = this.film ? this.camera.position : p.pos; // desde dónde se mira: enciende la luz más cercana
      world.village?.update(dt, this.time, eye, [...[...session.players.values()].map((q) => q.pos), ...this.npcs.filter((n) => n.speed > 0.1).map((n) => n.pos)], session, !this.film && pouring(session.rain ?? 0) > 0);
      const fire = world.fires?.update(dt, this.time, session, eye, world.village.night) ?? Infinity;
      const bell = world.sereno?.update(dt, this.time, session, eye, world.village.night, fire) ?? 0;
      world.vigil?.update(dt, this.time, session, eye, fire);
      const lava = world.volcano?.update(this.time, eye, world.village.night) ?? 0;
      if (lava > 0 && !MENUS.has(this.state)) this.hearLava(lava, dt);
      if (bell > 0 && !MENUS.has(this.state)) this.sfx.handbell(bell);
      const horn = world.ship?.update(dt, this.time, this.film ? null : session, eye, world.village.night) ?? 0;
      if (horn > 0 && !MENUS.has(this.state)) this.hearHorn(horn);
      const cry = world.gulls?.update(dt, this.time, session, eye, world.village.night, world.ship?.at) ?? 0;
      if (cry > 0 && this.state === 'play') this.sfx.gull(cry);
      const herd = world.flock?.update(dt, this.time, session, eye, world.village.night);
      if (herd?.caw > 0 && this.state === 'play') this.sfx.caw(herd.caw);
      if (herd?.bleat > 0 && this.state === 'play') this.sfx.bleat(herd.bleat, herd.pitch);
      const call = world.wildlife?.update(dt, session.wildlife?.list, eye);
      if (call?.type && this.state === 'play') this.sfx.animal(call.type, call.vol);
      if (fire < 14 && Math.random() < dt * 9 && (this.state === 'play' || this.state === 'intro')) this.sfx.crackle(1 / (1 + (fire / 4) ** 2));
    }
    const film = this.film;
    world.setHours(film ? film.hours : session.hours);
    this.drawRain(film ? 0 : session.rain ?? 0, inside, at);
    world.setLighthouse(session.flags.has('faro'), session.flags.has('poniente'));
    world.stage?.(film ? film.stage : null, this.time);
    ui.setVeil(film ? film.veil : 0);

    if (this.state === 'ending') this.endingCamera();
    else {
      cameraRig.update(dt, at, input.yaw, input.pitch, input.zoom, !!p.aiming);
    }
    if (this.state !== 'dialog') this.talkCamera.stop();
    this.talkCamera.apply(dt, this.camera, at, this.dialogue.index ?? 0, this.fov + this.cameraRig.inside * INDOOR_FOV);
    if (!film && this.state !== 'ending') this.sceneCamera.apply(dt, this.camera, this.fov);
    film?.place(this.camera, cameraRig.look, this.fov);
    world.extraFog = film ? film.fog : this.cheats.clear ? 0.08 : 1;
    this.focus = film ? this.camera.position : p.pos; // lo que rodea la hierba nítida
    world.follow(this.state === 'ending' ? this.endingLight : film ? film.at : at, this.camera);

    const target = this.lockId === null ? null : this.lockable(this.lockId);
    this.lockMark.visible = !!target;
    if (target) {
      const v = target.kind ? { x: target.pos.x, y: target.pos.y + target.kind.height - 1.1, z: target.pos.z } : this.view.enemies.get(target.id)?.root.position ?? target.pos;
      this.lockMark.position.set(v.x, v.y + 0.2 + 1.3 * sizeOf(target.type) + (target.type === 'ahogado' || target.type === 'capitan' ? 0.7 : 0) + Math.sin(this.time * 5) * 0.06, v.z);
      this.lockMark.rotation.y = this.time * 3;
    }
    this.drawHud(dt);
  }

  // El volcán ronca siempre y de cerca, además, borbotea
  hearLava(v, dt) {
    this.lavaT = (this.lavaT ?? 0) - dt;
    if (this.lavaT <= 0) { this.lavaT = 1.1; this.sfx.rumble(v); }
    if (v > 0.35 && Math.random() < dt * 2.5) this.sfx.lavaBubble(v);
  }

  // Cielo, gotas y sonido de la lluvia. Un trueno lejano avisa de que viene
  drawRain(level, inside, at) {
    this.world.setRain?.(level);
    if (level > 0.08 && this.rained <= 0.08 && level < 0.3 && !inside && this.state === 'play') this.sfx.thunder();
    this.rained = level;
    this.sfx.rain(inside ? 0 : pouring(level), !!houseAt(at.x, at.z));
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
    this.music.setMood(this.film ? 'vigilia' : this.state === 'ending' || this.state === 'chart' ? 'final' : (boss && this.inside) || elite ? 'jefe' : this.fightT > 0 ? 'combate' : this.inside ? 'cripta' : night ? 'noche' : home ? 'aldea' : 'dia');

    // marca del objetivo actual sobre el mundo
    this.lowT -= dt;
    if (this.lowT <= 0) {
      this.lowT = 0.25;
      const { hints } = this;
      this.goal = this.whereNext();
      this.marks.update();
      this.markList = this.listMarks();
      this.teachRain();
      if (this.state === 'play') for (const news of this.questNews.read(session, ui.mapKey())) ui.toastLater(news, 6000);
      this.teachFight();
      ui.setChallenge(this.inside ? null : challengeStatus(p.pos, session, hints.challengeHelping));
    }
    const pointing = this.state === 'play' && settings.marker;
    ui.setMarker(pointing ? this.goal : null, this.camera, p.pos, this.goalName);
    ui.setCalls(this.state === 'play' ? this.calls.list() : [], this.camera, p.pos);
    ui.setMarks(pointing ? this.markList : [], this.camera, p.pos);
  }

  // El primer enemigo de una partida nueva: las teclas vuelven a salir, que es cuando hacen falta las de pelear
  teachFight() {
    if (this.taughtFight || this.state !== 'play') return;
    const { pos } = this.player;
    if (this.session.flags.has('limpio:nido')) this.taughtFight = true;
    else if (this.enemies.some((e) => e.hp > 0 && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 13)) { this.taughtFight = true; ui.remindKeys(); }
  }

  // La primera vez que llueve cerca de un enemigo que aún no te ha visto: ahora nota menos (notices, en sim/enemies.js)
  teachRain() {
    if (this.taughtRain || this.state !== 'play' || this.inside || pouring(this.session.rain ?? 0) < 0.7) return;
    const { pos } = this.player;
    if (!this.enemies.some((e) => CALM.has(e.mode) && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 26)) return;
    this.taughtRain = true;
    ui.toastLater('La lluvia tapa tus pasos: lo que ronda la isla no te nota hasta tenerte cerca. Se puede pasar de largo.', 7000);
  }

  // La vida del enemigo fijado o del último golpeado, sobre su cabeza (los grandes tienen su barra)
  drawFoe(dt) {
    this.foe.t = Math.max(0, this.foe.t - dt);
    const id = this.lockId ?? (this.foe.t > 0 ? this.foe.id : null);
    const e = id === null || this.state !== 'play' ? null : this.enemies.find((q) => q.id === id);
    const at = e && !isBoss(e.type) && !(e.type in ELITES) && this.view.enemies.get(id)?.root.position;
    ui.setFoe(at ? { x: at.x, y: at.y + 0.75 + sizeOf(e.type) + (e.type === 'ahogado' ? 0.7 : 0), z: at.z, part: e.hp / e.maxHp } : null, this.camera);
  }

  // La marca de cada jugador, donde hay que dibujarla
  listMarks() {
    const { session, player } = this;
    const mate = this.seekMate();
    const out = mate ? [mate] : [];
    for (const [id, at] of session.marks) {
      const who = session.players.get(id);
      if (!who) continue;
      const mine = id === player.id;
      out.push({ ...this.goalPoint(mine ? this.marks.spot : at), color: LOOKS[who.look ?? 0].color, name: mine ? '' : who.name });
    }
    return out;
  }

  // El siguiente paso de la historia, con el vecino en su sitio de ahora mismo (null: no queda ninguno)
  whereNext() {
    const { hints } = this;
    const who = hints.step?.npc && this.npcs.find((n) => n.id === hints.step.npc);
    this.goalName = who && !inDungeon(this.player.pos.x) ? who.name : '';
    return this.goalPoint(who ? who.pos : hints.goal);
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
    return { x: at.x, y: inDungeon(at.x) ? D.floor + (at.y ?? 2) : Math.max(0, terrainHeight(at.x, at.z)) + 2.4, z: at.z };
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
