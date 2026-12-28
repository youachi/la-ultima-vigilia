// La partida entera, sin dibujo ni navegador: jugadores, enemigos, objetos, flechas, bombas,
// cripta, misiones y hora del día. La ejecuta el navegador en solitario y el servidor en línea.
//
//   const sim = new Simulation({ phys });
//   const p = sim.addPlayer({ name: 'Ana' });
//   sim.stepPlayerInput(p, orden);   // 1/60 s de ese jugador
//   sim.step();                      // 1/60 s de todo lo demás
//   for (const e of sim.takeEvents()) ... // sonidos, chispas, avisos
//
// Nadie más cambia vidas, monedas ni marcas: por eso en línea no se puede hacer trampa.

import { WORLD } from './world-data.js';
import { NPCS } from './npcs-data.js';
import { SIM_DT, PLAYER as P, ARROW, BOMB, ECHO, DAY_SECONDS, WATER_LEVEL, MAX_NAMES } from './config.js';
import { regionAt } from './terrain.js';
import { safeSpot } from './physics.js';
import { VOLCANO } from './volcano.js';
import { DUNGEON as D, inDungeon, roomAt, cryptAt } from './dungeon-data.js';
import { DungeonState } from './dungeon.js';
import { PlayerState, stepPlayer, BTN, ITEMS } from './player.js';
import { createEnemy, HIT_FLASH } from './enemies.js';
import './boss.js'; // registra al jefe como un enemigo más
import './boss-sira.js'; // y a la del pozo de Poniente
import { doPoniente, swordPoniente, arrowPoniente } from './poniente.js';
import './enemies-island.js'; // y a los de los retos de la isla
import './enemies-dark.js'; // y a los que rondan los lugares perdidos
import { ELITES, isBoss } from './elites-data.js';
import { ChallengeState, doChallenge } from './challenges.js';
import { CHALLENGES } from './challenges-data.js';
import { placeFoes } from './places-data.js';
import { doPlace, discover } from './places.js';
import { campfire, isLit, fireFlag, seatFor, joinPoint, doCamp, journey, rest } from './campfires.js';
import { NpcState, pushOutOfNpc } from './npc.js';
import { GossipState } from './gossip.js';
import { SerenoState, doSereno } from './sereno.js';
import { RaidState } from './raid.js';
import { FlockState, doFlock } from './flock.js';
import { eat, MAX_MEAT } from './bag.js';
import { WildlifeState, doPet } from './wildlife.js';
import { RamState } from './ram.js';
import { WeatherState } from './weather.js';
import { wearsMantle, wrapMantle, strikeMantle, SHREDS } from './mantle.js';
import { SKIPPER, dockShip, doShip, shipPaid } from './ship.js';
import { VigilState, doVigil, placeStand } from './vigil.js';
import { MemoryState, doMemory } from './memory.js';
import { call } from './call.js';
import { interactionFor, REVIVE_DISTANCE } from './interactions.js';
import { GOODS, SHOP, goodState, maxArrows, maxBombs } from './shop-data.js';
import { noteFlag } from './notes-data.js';
import { dialogFor, usualTalk, MAIN_QUEST, ALL_QUESTS, CHART, met } from './quests-data.js';

const DROP_COIN = 0.4;
const DROP_HEART = 0.2;
const DROP_LIFE = 15;         // segundos que dura lo que sueltan los enemigos
const ENEMY_RESPAWN = 150;    // los enemigos vuelven pasado este tiempo...
const RESPAWN_CLEAR = 50;     // ...si no hay nadie a esta distancia
const ACTIVE_DISTANCE = 65;   // los enemigos más lejanos duermen (ahorra cálculo)
const DOWN_TIME = 30;         // segundos para que te reanimen
const REVIVE_TIME = 2.5;      // segundos manteniendo E
const MAX_ENEMIES = 160;

export class Simulation {
  constructor({ phys, save = null, solo = true }) {
    this.phys = phys;
    this.solo = solo;            // en solitario, al morir decide el juego (pantalla de derrota)
    this.tick = 0;
    this.hours = 9.5;
    this.timeSpeed = 1;
    this.players = new Map();
    this.nextId = 1;
    this.events = [];
    this.coins = save?.coins ?? 0;
    this.meat = save?.meat ?? 0; // la carne de la mochila (bag.js)
    this.collected = new Set(save?.collected);
    this.talked = new Set(save?.talked);
    this.flags = new Set(save?.flags);
    this.kills = { ...save?.kills };
    if (Number.isFinite(save?.hours)) this.hours = save.hours;
    this.dungeon = new DungeonState(phys);
    this.dungeon.apply(this.flags);
    this.challenges = new ChallengeState();
    this.npcs = NPCS.map((def) => new NpcState(phys, def));
    this.gossip = new GossipState();
    this.sereno = new SerenoState();
    this.raid = new RaidState();
    this.flock = new FlockState();
    this.wildlife = new WildlifeState(phys);
    this.ram = new RamState();
    this.weather = new WeatherState();
    this.vigil = new VigilState(save?.candles);
    this.memory = new MemoryState(save?.best, save?.party);
    this.names = [...(save?.names ?? [])]; // quienes han andado la isla: firman la carta (chart.js)
    this.fire = save?.fire ?? 'aldea'; // la última hoguera usada: ahí se vuelve al caer
    this.calls = new Map();      // el último aviso de cada jugador (call.js)
    this.wipeT = 0;
    this.progress = 0;           // sube con cada cambio de progreso (para saber cuándo guardar)
    this.populate();
  }

  emit(e) { this.events.push(e); }
  takeEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  get candles() { return this.vigil.lit; }

  has(flag) { return this.flags.has(flag); }

  setFlag(flag) {
    if (this.flags.has(flag)) return false;
    if (!flag.startsWith('visto:')) this.signAll(); // antes de añadirla: también firma quien ve terminar la carta
    this.flags.add(flag);
    this.dungeon.apply(this.flags);
    this.progress++;
    if (flag.startsWith('corazon:')) {
      for (const p of this.players.values()) { p.maxHp = this.maxHp; p.hp = p.maxHp; }
    }
    return true;
  }

  // En grupo se apunta a quien está cuando se consigue algo, aunque otro día ya no juegue. Pasar por un sitio no
  // cuenta: quien entra un momento a mirar no firma. Con la carta terminada ya no se añade a nadie.
  signAll() {
    if (this.solo || this.has(CHART)) return;
    for (const p of this.players.values()) {
      const known = this.names.some((n) => n.toLowerCase() === p.name.toLowerCase());
      if (!p.away && !known && this.names.length < MAX_NAMES) this.names.push(p.name);
    }
  }

  // Vida máxima: 3 corazones + los ganados en encargos
  get maxHp() { return P.maxHp + 2 * [...this.flags].filter((f) => f.startsWith('corazon:')).length; }
  get swordDamage() { return 1 + (this.has('espada-templada') ? 1 : 0) + (this.has('mejora:filo') ? 1 : 0); }
  get arrowDamage() { return ARROW.damage + (this.has('mejora:puntas') ? 1 : 0); }

  // La dificultad sube con cada jugador extra
  difficulty(perPlayer = 0.5) { return 1 + perPlayer * Math.max(0, this.connected - 1); }
  get connected() {
    let n = 0;
    for (const p of this.players.values()) if (!p.away) n++;
    return n;
  }

  // ---------------- Jugadores ----------------

  // late: llega con la partida empezada, y se le pone con los demás
  addPlayer({ name, look, pos = null, hp = null, late = false } = {}) {
    const p = new PlayerState(this.phys, this.nextId++, { name, look });
    p.maxHp = this.maxHp;
    const at = pos ? this.landing(pos) : late ? joinPoint(this, p) : this.spawnPoint(p);
    p.respawn(at.x, at.z);
    if (late) {
      p.facing = at.facing ?? 0;
      p.invuln = 3;
    }
    if (hp) p.hp = Math.min(hp, p.maxHp);
    p.item = ITEMS.findIndex((it) => this.has(it));
    this.refill(p);
    this.players.set(p.id, p);
    return p;
  }

  removePlayer(id) { this.players.delete(id); this.calls.delete(id); }

  // Un sitio seguro cerca de pos (una partida antigua puede apuntar a una casa o a un lago)
  landing(pos) {
    if (inDungeon(pos.x)) return cryptAt(pos.z).inside;
    return safeSpot(this.phys, pos.x, pos.z) ?? WORLD.start;
  }

  // Punto de salida: en una cripta, su primera sala; fuera, la última hoguera (la de la aldea, si no
  // se ha usado otra). Cada jugador un poco al lado.
  spawnPoint(p, crypt = null) {
    const f = campfire(this.fire);
    if (!crypt && f && !f.always && isLit(f, this.flags)) return seatFor(this, p, f);
    const base = crypt ? crypt.inside : WORLD.start;
    const slot = this.players.has(p.id) ? [...this.players.keys()].indexOf(p.id) : this.players.size;
    return { x: base.x + [0, 1.3, -1.3, 2.6][slot % 4], z: base.z };
  }

  respawnPlayer(p) {
    const at = this.spawnPoint(p, inDungeon(p.pos.x) ? cryptAt(p.pos.z) : null);
    p.maxHp = this.maxHp;
    p.respawn(at.x, at.z);
    this.refill(p);
    p.invuln = 2;
    this.emit({ t: 'respawn', p: p.id });
  }

  // Flechas y pólvora al máximo que se pueda llevar
  refill(p) {
    p.arrows = maxArrows((f) => this.has(f));
    p.bombs = maxBombs((f) => this.has(f));
  }

  selectItem(p, i) {
    if (Number.isInteger(i) && this.has(ITEMS[i])) p.item = i;
  }

  call(p, aim) { call(this, p, aim); }

  // Un paso de 1/60 s con las órdenes de un jugador. solids = paso ya validado.
  stepPlayerInput(p, cmd) {
    const from = this.events.length;
    const out = stepPlayer(p, cmd, SIM_DT, (t) => this.emit({ t, p: p.id, x: p.pos.x, y: p.pos.y, z: p.pos.z }), (i) => this.has(i));
    for (let i = from; i < this.events.length; i++) {
      const { t } = this.events[i];
      if (t === 'bow') this.shootArrow(p, cmd);
      else if (t === 'bomb') this.dropBomb(p);
    }
    if (p.counter > 0) p.counter -= SIM_DT;
    if (!inDungeon(p.pos.x)) for (const n of this.npcs) pushOutOfNpc(n.pos, p.pos, P.radius);
    p.lastCmd = cmd;

    if (out.landedVy < -P.fallDamageSpeed) this.hurtPlayer(p, out.landedVy < -P.fallDamageSpeed - 8 ? 4 : 2, p.pos.x, p.pos.z, { push: false, force: true, why: 'caida' });
    if (out.drowned) {
      p.respawnAtSafe();
      this.hurtPlayer(p, 2, p.pos.x, p.pos.z, { push: false, force: true, why: 'agua' });
    }
    if (out.burned) { // la lava: sales donde pisabas antes de caer
      p.respawnAtSafe();
      this.hurtPlayer(p, VOLCANO.hurts, p.pos.x, p.pos.z, { push: false, force: true, why: 'lava' });
    }
    if (p.active) {
      if (cmd.b & BTN.interact) this.interact(p);
      if (p.swordActive) this.swordHits(p);
      this.pushBlocks(p, cmd);
    }
    // reanimar: hay que mantener la tecla cerca del caído
    if (p.active && (cmd.b & BTN.hold)) {
      for (const q of this.players.values()) {
        if (q === p || q.down <= 0) continue;
        if (Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) > REVIVE_DISTANCE) continue;
        q.revive += SIM_DT / REVIVE_TIME;
        q.reviving = 0.2; // sigue contando mientras alguien pulse
        if (q.revive >= 1) {
          q.down = 0;
          q.revive = 0;
          q.hp = Math.min(q.maxHp, 4);
          q.invuln = 2;
          this.emit({ t: 'revived', p: q.id, by: p.id });
        }
        break;
      }
    }
  }

  // Jugador más cercano al que un enemigo pueda atacar
  nearestTarget(pos) {
    let player = null;
    let dist = Infinity;
    for (const p of this.players.values()) {
      if (!p.targetable || this.sereno.shelters(p)) continue;
      const d = Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z);
      if (d < dist) { dist = d; player = p; }
    }
    return { player, dist };
  }

  // Un golpe ha pasado de largo por la voltereta. Si llegó justo al empezarla, la esquiva es
  // perfecta: devuelve la resistencia gastada y deja un momento para contraatacar
  dodged(p) {
    if (p.perfect || p.invuln > 0 || p.rollT > P.perfectTime) return;
    p.perfect = true;
    p.counter = P.counterTime;
    p.stamina = Math.min(p.staminaMax, p.stamina + P.rollCost);
    this.emit({ t: 'perfect', p: p.id, x: p.pos.x, y: p.pos.y, z: p.pos.z });
  }

  // Daño a un jugador (en medios corazones) desde (fromX, fromZ)
  // why: qué ha sido (tipo de enemigo, 'caida', 'agua', 'lava' o 'polvora'), para contárselo a quien juega (src/lessons.js)
  hurtPlayer(p, amount, fromX, fromZ, { push = true, force = false, why = this.striker } = {}) {
    if (p.dead || p.down > 0 || p.away || p.talkingTo || p.calm > 0) return false;
    if (!force && p.dodging) this.dodged(p);
    if (!force && (p.invuln > 0 || p.dodging)) return false;
    p.hp = Math.max(0, p.hp - amount);
    p.invuln = P.invulnTime;
    p.attackT = -1;
    p.queued = false;
    if (push) {
      const dx = p.pos.x - fromX;
      const dz = p.pos.z - fromZ;
      const len = Math.hypot(dx, dz) || 1;
      p.kbX = (dx / len) * 9;
      p.kbZ = (dz / len) * 9;
      if (p.body.onGround) {
        p.body.vy = 3.5;
        p.body.onGround = false;
      }
    }
    this.emit({ t: 'hurt', p: p.id, x: p.pos.x, y: p.pos.y, z: p.pos.z, why });
    if (p.hp <= 0) this.fall(p);
    return true;
  }

  // Sin vida: con compañeros en pie, caes y te pueden reanimar; si no, derrota
  fall(p) {
    const help = [...this.players.values()].some((q) => q !== p && !q.dead && q.down <= 0 && !q.away);
    if (help) {
      p.down = DOWN_TIME;
      p.revive = 0;
      p.rollT = -1;
      this.emit({ t: 'down', p: p.id });
    } else {
      p.dead = true;
      p.deadT = 0;
      this.emit({ t: 'dead', p: p.id });
    }
  }

  // Nadie recibe daño mientras ve un final
  calmAll() { for (const q of this.players.values()) q.calm = 25; }

  addCoins(n) { this.coins = Math.min(9999, this.coins + n); }

  // ---------------- Interacciones (E) ----------------

  interact(p) {
    const it = interactionFor(p, this);
    if (!it || doChallenge(this, p, it) || doPlace(this, p, it) || doCamp(this, p, it) || doPoniente(this, p, it) || doSereno(this, p, it) || doShip(this, p, it) || doVigil(this, p, it) || doFlock(this, p, it) || doMemory(this, p, it) || doPet(this, p, it)) return;
    switch (it.kind) {
      case 'talk': {
        const npc = this.npcs.find((n) => n.id === it.id);
        const d = dialogFor(npc.def, this);
        p.facing = Math.atan2(-(npc.pos.x - p.pos.x), -(npc.pos.z - p.pos.z));
        if (d.usual) {
          const u = usualTalk(npc.def, d.lines, this, p.heard?.[npc.id]);
          d.lines = u.lines;
          p.heard = { ...p.heard, [npc.id]: u.seen };
        }
        this.startTalk(p, npc.id, d.quest?.id, d.flag);
        this.emit({ t: 'talk', p: p.id, npc: npc.id, lines: d.lines });
        break;
      }
      case 'note':
        this.startTalk(p, noteFlag(it.id), null, noteFlag(it.id));
        this.emit({ t: 'note', p: p.id, id: it.id });
        break;
      case 'shop': this.emit({ t: 'shop', p: p.id }); break;
      case 'chart': this.emit({ t: 'chart', p: p.id, again: true }); break; // la de la pared: solo la abre quien la mira
      case 'enter': {
        const c = D.crypts.find((q) => q.id === it.id);
        this.travel(p, c.inside, 0);
        this.setFlag(c.enter);
        break;
      }
      case 'exit': this.travel(p, cryptAt(p.pos.z).outside, Math.PI); break;
      case 'light':
        if (this.setFlag(it.id)) {
          this.emit({ t: 'ending', p: p.id, flag: it.id });
          this.calmAll();
        }
        break;
      case 'chest': {
        const c = D.chests.find((q) => q.id === it.id);
        this.setFlag(`cofre:${c.id}`);
        this.setFlag(c.gives);
        this.emit({ t: 'chest', p: p.id, id: c.id, x: c.x, y: D.floor + 0.8, z: c.z });
        const i = ITEMS.indexOf(c.gives);
        if (i >= 0) for (const q of this.players.values()) q.item = i;
        break;
      }
      case 'door': {
        const d = D.doors.find((q) => q.id === it.id);
        if (it.locked) this.emit({ t: 'locked', p: p.id });
        else if (this.setFlag(d.flag)) this.emit({ t: 'open', id: d.id, x: d.x, y: D.floor + 1, z: d.z });
        break;
      }
      case 'lever':
        this.dungeon.resetBlocks();
        this.emit({ t: 'lever', x: D.lever.x, y: D.floor + 1, z: D.lever.z });
        break;
    }
  }

  // Comprar en la fragua. Se comprueba todo aquí: en línea, quien pide es un navegador cualquiera
  buy(p, id) {
    const g = GOODS.find((q) => q.id === id);
    if (!g || !p.active || Math.hypot(p.pos.x - SHOP.x, p.pos.z - SHOP.z) > SHOP.radius + 1.5 || goodState(g, this) !== 'vale') return false;
    this.coins -= g.price;
    this.setFlag(g.flag);
    if (g.needs) for (const q of this.players.values()) this.refill(q);
    this.emit({ t: 'bought', p: p.id, id: g.id });
    return true;
  }

  // Hogueras: viajar a una y descansar (las reglas, en campfires.js)
  eat(p) { return eat(this, p); }
  journey(p, id) { return journey(this, p, id); }
  rest(p, to) { return rest(this, p, to); }

  // El tiempo salta hasta esa hora: los vecinos ya están donde les toca y vuelven los enemigos
  passTime(hours) {
    this.raid.giveUp(this);
    this.hours = hours;
    for (const n of this.npcs) n.spot = null;
    this.sereno.reset();
    this.flock.passTime(this);
    this.wildlife.refresh(this);
    this.weather.reset();
    this.vigil.snuff(this);
    for (const s of this.spawns) if (s.enemy?.dead) s.deadT = ENEMY_RESPAWN;
  }

  travel(p, to, facing) {
    const slot = [...this.players.keys()].indexOf(p.id);
    this.moveTo(p, to.x + [0, 1.3, -1.3, 2.6][slot % 4], to.z, facing);
    this.emit({ t: 'travel', p: p.id });
  }

  // Lleva a un jugador a otro sitio de golpe
  moveTo(p, x, z, facing) {
    Object.assign(p.pos, { x, y: this.phys.standAt(x, z), z });
    Object.assign(p.body, { vy: 0, onGround: true, swimming: false });
    p.kbX = p.kbZ = p.speed = 0;
    p.rollT = p.attackT = -1;
    p.facing = facing;
    p.lastSafe = { x, z };
  }

  // Empieza a leer: con un habitante o con una nota. quest y flag se dan al terminar
  startTalk(p, id, quest = null, flag = null) {
    p.attackT = -1;
    p.speed = 0;
    p.talkingTo = id;
    p.talkQuest = quest;
    p.talkFlag = flag;
    p.talkT = 0;
  }

  // El jugador ha terminado de leer. cancel = la charla se ha interrumpido: no cuenta
  endTalk(p, cancel = false) {
    if (!p.talkingTo) return;
    const id = p.talkingTo;
    p.talkingTo = null;
    if (cancel) { p.talkQuest = null; return; }
    if (p.talkFlag && this.setFlag(p.talkFlag)) {
      if (p.talkFlag === SKIPPER.flag) shipPaid(this, p);
      if (p.talkFlag === CHART) { this.emit({ t: 'chart', p: p.id }); this.calmAll(); }
    }
    if (!this.talked.has(id) && this.npcs.some((n) => n.id === id)) {
      this.talked.add(id);
      this.progress++;
    }
    const quest = ALL_QUESTS.find((q) => q.id === p.talkQuest);
    p.talkQuest = null;
    if (quest && this.setFlag(quest.reward)) this.emit({ t: 'reward', p: p.id, text: quest.rewardText });
  }

  // ---------------- Combate ----------------

  swordHits(p) {
    const f = p.forward;
    // el tercero encadenado pega doble, y el que sigue a una esquiva perfecta, también
    const counter = p.counter > 0;
    const dmg = this.swordDamage * (p.combo === 2 ? 2 : 1) * (counter ? 2 : 1);
    // ¿llega la espada a algo de radio r que está en (x, z)?
    const reach = (x, z, r) => {
      const dx = x - p.pos.x;
      const dz = z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > P.attackRange + r) return false;
      return dist <= 0.6 || Math.acos(Math.max(-1, Math.min(1, (dx * f.x + dz * f.z) / dist))) <= P.attackArc;
    };
    for (const e of this.enemies) {
      if (e.dead || p.hitThisSwing.has(e)) continue;
      if (e.pos.y > p.pos.y + 1.6 || e.pos.y + e.body.height < p.pos.y - 0.6 || !reach(e.pos.x, e.pos.z, e.radius)) continue;
      p.hitThisSwing.add(e);
      if (this.hitEnemy(e, dmg, p.pos.x, p.pos.z, 'sword', p, { counter })) p.counter = 0;
    }
    if (inDungeon(p.pos.x)) { swordPoniente(this, p, reach); return this.echo(p); }
    this.challenges.sword(this, p, reach);
    this.wildlife.strikeAll(this, (a) => a.pos.y < p.pos.y + 1.6 && a.pos.y + a.kind.height > p.pos.y - 0.6 && reach(a.pos.x, a.pos.z, a.kind.radius), dmg, p, p.hitThisSwing);
    return this.echo(p);
  }

  // Anillo del eco: el tercer golpe seguido suelta una onda (una sola por golpe)
  echo(p) {
    if (p.combo !== 2 || !this.has('eco') || p.hitThisSwing.has('eco')) return;
    p.hitThisSwing.add('eco');
    this.emit({ t: 'echo', p: p.id, x: p.pos.x, y: p.pos.y, z: p.pos.z, r: ECHO.radius });
    for (const e of this.enemies) {
      if (e.dead || p.hitThisSwing.has(e) || Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > ECHO.radius + e.radius || Math.abs(e.pos.y - p.pos.y) > ECHO.height) continue;
      p.hitThisSwing.add(e);
      this.hitEnemy(e, this.swordDamage * ECHO.damage, p.pos.x, p.pos.z, 'sword', p, { echo: true });
    }
    this.wildlife.strikeAll(this, (a) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < ECHO.radius + a.kind.radius && Math.abs(a.pos.y - p.pos.y) < ECHO.height, this.swordDamage * ECHO.damage, p, p.hitThisSwing);
  }

  // counter: devuelve una esquiva perfecta; echo: es la onda del Anillo
  hitEnemy(e, dmg, x, z, kind, by, { counter = false, echo = false } = {}) {
    const at = { x: e.pos.x, y: e.pos.y + Math.min(1.2, e.body.height * 0.6), z: e.pos.z };
    if (e.mantle && !e.dead) {
      const out = strikeMantle(e, kind, { counter, echo });
      this.emit({ t: out === 'nada' ? 'muffled' : 'torn', p: by?.id, ...at });
      if (out === 'nada') return false;
      if (out === 'cae') { // el daño, en el golpe siguiente
        e.flash = HIT_FLASH;
        e.struckBy = by?.id;
        this.emit({ t: 'hit', p: by?.id, id: e.id, heavy: true, ...at });
        return true;
      }
    }
    if (!e.hurt(dmg, x, z, kind, by?.id)) {
      if (e.flash > 0 || e.dead || e.mode === 'blink') return false;
      if (kind === 'arrow' && e.type in ELITES) this.emit({ t: 'warded', p: by?.id, id: e.type, ...at });
      else if (e.armored) this.emit({ t: 'clink', ...at });
      return false;
    }
    e.struckBy = by?.id;
    this.emit({ t: 'hit', p: by?.id, id: e.id, heavy: dmg > 1, ...(counter && { counter }), ...at });
    if (e.dead) this.killEnemy(e);
    return true;
  }

  killEnemy(e) {
    this.emit({ t: 'kill', id: e.id, x: e.pos.x, y: e.pos.y, z: e.pos.z, kind: e.type });
    this.kills[e.type] = (this.kills[e.type] ?? 0) + 1;
    this.progress++;
    if (e.recalled) return this.memory.won(this);
    const crypt = D.crypts.find((c) => c.boss.type === e.type);
    if (crypt) {
      this.setFlag(crypt.boss.flag);
      this.emit({ t: 'bossdead', id: e.type });
      return;
    }
    const elite = ELITES[e.type];
    if (elite) {
      if (this.setFlag(elite.flag)) this.addCoins(elite.coins);
      this.emit({ t: 'elitedead', id: e.type });
      return;
    }
    const r = Math.random();
    const kind = r < DROP_COIN || e.wrapped ? 'coin' : r < DROP_COIN + DROP_HEART ? 'heart' : null;
    // cae al suelo (los hay que vuelan) o flota en el agua, al alcance de quien nade
    const y = Math.max(WATER_LEVEL - 0.4, this.phys.groundAt(e.pos.x, e.pos.z, e.pos.y));
    if (kind) this.addPickup(kind, e.pos.x, y, e.pos.z, { life: DROP_LIFE });
  }

  shootArrow(p, cmd) {
    p.arrows--;
    const pitch = Math.max(-1.2, Math.min(1.2, cmd.pitch));
    const c = Math.cos(pitch);
    const dir = { x: -Math.sin(cmd.aim) * c, y: Math.sin(pitch), z: -Math.cos(cmd.aim) * c };
    this.shots.push({
      id: this.nextThing++, kind: 'arrow', by: p.id, life: ARROW.life, fire: false,
      pos: { x: p.pos.x + dir.x * 0.6, y: p.pos.y + 1.35, z: p.pos.z + dir.z * 0.6 },
      v: { x: dir.x * ARROW.speed, y: dir.y * ARROW.speed, z: dir.z * ARROW.speed },
    });
  }

  shootMist(from, target, speed, damage, spread = 0) {
    const dx = target.x - from.x;
    const dz = target.z - from.z;
    const flat = Math.hypot(dx, dz) || 1;
    const a = Math.atan2(dx, dz) + spread;
    const dy = target.y + 0.9 - from.y;
    const len = Math.hypot(flat, dy);
    this.shots.push({
      id: this.nextThing++, kind: 'mist', of: this.striker, damage, life: 4, pos: { ...from },
      v: { x: (Math.sin(a) * flat / len) * speed, y: (dy / len) * speed, z: (Math.cos(a) * flat / len) * speed },
    });
    this.emit({ t: 'spit', ...from });
  }

  dropBomb(p) {
    p.bombs--;
    const f = p.forward;
    this.shots.push({
      id: this.nextThing++, kind: 'bomb', by: p.id, life: BOMB.fuse,
      pos: { x: p.pos.x + f.x * 0.7, y: p.pos.y + 0.9, z: p.pos.z + f.z * 0.7 },
      v: { x: f.x * 5 + p.kbX * 0.3, y: 2.5, z: f.z * 5 + p.kbZ * 0.3 },
    });
  }

  explode(s) {
    const { x, y, z } = s.pos;
    this.emit({ t: 'boom', x, y, z });
    const near = (o, r) => Math.hypot(o.x - x, o.z - z) < r;
    for (const e of this.enemies) {
      if (!e.dead && near(e.pos, BOMB.radius + e.radius) && Math.abs(e.pos.y - y) < 3.5) this.hitEnemy(e, BOMB.damage, x, z, 'bomb', this.players.get(s.by));
    }
    this.wildlife.strikeAll(this, (a) => near(a.pos, BOMB.radius + a.kind.radius) && Math.abs(a.pos.y - y) < 3.5, BOMB.damage, this.players.get(s.by));
    // solo te hieren tus propias bombas: nadie puede fastidiar a un compañero
    const owner = this.players.get(s.by);
    if (owner && near(owner.pos, BOMB.radius * 0.7) && Math.abs(owner.pos.y - y) < 2) this.hurtPlayer(owner, 2, x, z, { why: 'polvora' });
    const w = D.crackedWall;
    if (inDungeon(x) && !this.has(w.flag) && near(w, BOMB.radius) && this.setFlag(w.flag)) this.emit({ t: 'crumble', x: w.x, y: D.floor + 1.5, z: w.z });
  }

  stepShots(dt) {
    for (const s of this.shots) {
      s.life -= dt;
      if (s.kind === 'bomb') {
        this.rollBomb(s, dt);
        // el Extinto acorazado revienta la bomba que pisa: déjasela en su camino
        const boss = this.enemies.find((e) => e.type === 'boss' && e.phase === 3 && (e.mode === 'chase' || e.mode === 'aim' || e.mode === 'charge'));
        if (boss && Math.hypot(boss.pos.x - s.pos.x, boss.pos.z - s.pos.z) < boss.radius + 0.4) s.life = 0;
        if (s.life <= 0) this.explode(s);
        continue;
      }
      if (s.kind === 'arrow') s.v.y -= ARROW.gravity * dt;
      // en trozos cortos: a esta velocidad una flecha atravesaría cosas entre paso y paso
      const n = s.kind === 'arrow' ? 3 : 1;
      for (let i = 0; i < n && s.life > 0; i++) {
        s.pos.x += (s.v.x * dt) / n;
        s.pos.y += (s.v.y * dt) / n;
        s.pos.z += (s.v.z * dt) / n;
        this.shotTouches(s);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  shotTouches(s) {
    const { pos } = s;
    const dist = (o, y) => Math.hypot(o.x - pos.x, o.z - pos.z, y - pos.y);
    if (s.kind === 'mist') {
      for (const p of this.players.values()) {
        if (p.dead || p.down > 0 || p.away) continue;
        if (Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < 0.6 && pos.y > p.pos.y - 0.2 && pos.y < p.pos.y + 1.9) {
          if (p.dodging) { this.dodged(p); continue; } // la voltereta la atraviesa
          this.hurtPlayer(p, s.damage, pos.x - s.v.x, pos.z - s.v.z, { why: s.of });
          s.life = 0;
          this.emit({ t: 'pop', x: pos.x, y: pos.y, z: pos.z });
          return;
        }
      }
    } else {
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < e.radius + 0.25 && pos.y > e.pos.y - 0.2 && pos.y < e.pos.y + e.body.height + 0.3) {
          this.hitEnemy(e, this.arrowDamage, pos.x - s.v.x, pos.z - s.v.z, 'arrow', this.players.get(s.by));
          s.life = 0;
          return;
        }
      }
      if (inDungeon(pos.x)) {
        // atravesar una llama enciende la flecha
        const F = D.floor;
        if (!s.fire && (dist(D.brazier, F + 1.4) < 1 || D.torches.some((t, i) => this.dungeon.lit[i] && dist(t, F + 1.7) < 0.8))) s.fire = true;
        if (s.fire) {
          D.torches.forEach((t, i) => {
            if (this.dungeon.lit[i] || dist(t, F + 1.6) > 0.8) return;
            this.dungeon.lit[i] = true;
            s.life = 0;
            this.emit({ t: 'torch', x: t.x, y: F + 1.7, z: t.z });
            if (this.dungeon.lit.every(Boolean) && this.setFlag(D.torchesFlag)) this.emit({ t: 'open', id: 'llamas', x: D.brazier.x, y: F + 1, z: D.brazier.z });
          });
          if (s.life <= 0) return;
        }
        if (!this.has(D.eye.flag) && dist(D.eye, F + D.eye.y) < 0.9) {
          this.setFlag(D.eye.flag);
          s.life = 0;
          this.emit({ t: 'open', id: 'ojo', x: D.eye.x, y: F + D.eye.y, z: D.eye.z });
          return;
        }
        if (arrowPoniente(this, pos, s.v)) { s.life = 0; return; }
      } else if (this.challenges.arrow(this, pos) || this.wildlife.arrow(this, pos, this.arrowDamage, this.players.get(s.by))) { s.life = 0; return; }
    }
    if (this.phys.blocked(pos.x, pos.y, pos.z)) {
      s.life = 0;
      this.emit({ t: s.kind === 'mist' ? 'pop' : 'thud', x: pos.x, y: pos.y, z: pos.z });
    }
  }

  // Las bombas caen, ruedan un poco y se paran
  rollBomb(s, dt) {
    s.v.y -= 22 * dt;
    const ground = this.phys.groundAt(s.pos.x, s.pos.z, s.pos.y);
    const body = { x: s.pos.x + s.v.x * dt, y: s.pos.y, z: s.pos.z + s.v.z * dt };
    this.phys.pushOut(body, 0.25, 0.4);
    s.pos.x = body.x;
    s.pos.z = body.z;
    s.pos.y += s.v.y * dt;
    if (s.pos.y <= ground + 0.22) {
      s.pos.y = ground + 0.22;
      s.v.y = 0;
      const k = Math.exp(-dt * 7);
      s.v.x *= k;
      s.v.z *= k;
    }
  }

  // ---------------- Bloques, placas y salas ----------------

  // Empujar un bloque: hay que apretar contra él un momento; se desliza una casilla (2 m)
  pushBlocks(p, cmd) {
    if (this.has(D.platesFlag) || !inDungeon(p.pos.x)) return;
    let pushing = null;
    for (const b of this.dungeon.blocks) {
      if (b.tx !== b.x || b.tz !== b.z) continue; // ya se está moviendo
      const dx = b.x - p.pos.x;
      const dz = b.z - p.pos.z;
      const alongX = Math.abs(dx) > Math.abs(dz);
      const main = alongX ? dx : dz;
      const side = alongX ? dz : dx;
      if (Math.abs(main) > D.blockSize / 2 + P.radius + 0.12 || Math.abs(side) > 0.85) continue;
      const push = (alongX ? cmd.mx : cmd.mz) * Math.sign(main);
      if (push < 0.7) continue;
      pushing = { b, sx: alongX ? Math.sign(main) : 0, sz: alongX ? 0 : Math.sign(main) };
      break;
    }
    if (!pushing) { p.pushT = 0; return; }
    p.pushT = (p.pushT ?? 0) + SIM_DT;
    if (p.pushT < 0.3) return;
    p.pushT = 0;
    const { b, sx, sz } = pushing;
    const tx = b.x + sx * D.blockStep;
    const tz = b.z + sz * D.blockStep;
    const A = D.blockArea;
    if (tx < A.x0 || tx > A.x1 || tz < A.z0 || tz > A.z1) return;
    if (this.dungeon.blocks.some((o) => o !== b && Math.hypot(o.tx - tx, o.tz - tz) < 1)) return;
    for (const q of this.players.values()) {
      if (q !== p && Math.abs(q.pos.x - tx) < 1.4 && Math.abs(q.pos.z - tz) < 1.4) return; // hay alguien detrás
    }
    b.tx = tx;
    b.tz = tz;
    this.emit({ t: 'push', x: b.x, y: D.floor + 0.5, z: b.z });
  }

  stepDungeon(dt) {
    const dun = this.dungeon;
    dun.tide.step(dt);
    for (const b of dun.blocks) {
      if (b.tx === b.x && b.tz === b.z) continue;
      const s = 5 * dt;
      const go = (v, t) => (Math.abs(t - v) <= s ? t : v + Math.sign(t - v) * s);
      dun.moveBlock(b, go(b.x, b.tx), go(b.z, b.tz));
    }
    if (this.tick % 15 !== 0) return;

    // placas: cuando las dos están tapadas, la reja se abre para siempre
    if (!this.has(D.platesFlag)) {
      if (D.plates.every((pl) => dun.platePressed(pl))) {
        this.setFlag(D.platesFlag);
        this.emit({ t: 'open', id: 'bloques', x: 2020, y: D.floor + 1, z: -30 });
      } else if (![...this.players.values()].some((p) => roomAt(p.pos.x, p.pos.z)?.id === 'bloques')) {
        dun.resetBlocks(); // si os vais, vuelven a su sitio
      }
    }
    // salas que hay que limpiar de enemigos
    for (const [room, flag] of Object.entries(D.clearRooms)) {
      if (this.has(flag)) continue;
      if (this.spawns.some((s) => s.room === room && s.enemy && !s.enemy.dead)) continue;
      this.setFlag(flag);
      const c = D.chests.find((q) => q.need === flag);
      this.emit({ t: 'open', id: room, x: c.x, y: D.floor + 1, z: c.z });
    }
    // el ascua de cada faro espera donde cayó su guardián hasta que alguien la coja
    for (const c of D.crypts) {
      if (this.has(c.boss.flag) && !this.has(c.ember) && !this.pickups.some((i) => i.flag === c.ember)) {
        this.addPickup('light', c.boss.x, D.floor, c.boss.z, { flag: c.ember });
      }
    }
  }

  // ---------------- Enemigos y objetos ----------------

  addPickup(kind, x, y, z, { mapId = null, life = Infinity, renew = false, flag = null } = {}) {
    this.pickups.push({ id: this.nextThing++, kind, pos: { x, y, z }, mapId, life, pop: life < Infinity ? 0.4 : 0, renew, gone: 0, flag });
  }

  // (Re)pone enemigos y objetos. Los objetos del mapa ya recogidos no vuelven.
  populate() {
    this.nextThing ??= 1;
    this.raid.giveUp(this);
    this.flock.repopulate(this);
    this.wildlife.refresh(this);
    this.shots = [];
    this.pickups = [];
    this.spawns = [
      ...WORLD.enemies.map(([type, x, z]) => ({ type, x, z, room: null })),
      ...CHALLENGES.flatMap((c) => c.enemies).map(([type, x, z]) => ({ type, x, z, room: null })),
      ...placeFoes().map((f) => ({ ...f, room: null })),
      ...D.enemies.map(([type, x, z, room]) => ({ type, x, z, room })),
    ];
    this.challenges.reset();
    this.enemies = [];
    for (const s of this.spawns) if (!this.cleared(s)) this.spawn(s);
    this.wrap(true);
    for (const { boss } of D.crypts) if (!this.has(boss.flag)) this.addEnemy(boss.type, boss.x, boss.z);
    // las criaturas fuertes de cada zona, si aún no han caído
    for (const [type, e] of Object.entries(ELITES)) if (!this.has(e.flag)) this.addEnemy(type, e.x, e.z);
    WORLD.items.forEach(([kind, x, z], i) => {
      if (!this.collected.has(`item${i}`)) this.addPickup(kind, x, this.phys.standAt(x, z), z, { mapId: `item${i}` });
    });
    for (const h of D.hearts) this.addPickup('heart', h.x, D.floor, h.z, { renew: true });
  }

  // ¿Ya no vuelve nadie a ese puesto? (sala despejada o campamento con el fuego encendido)
  cleared(s) { return !!(s.room && this.has(D.clearRooms[s.room])) || !!(s.place && this.has(fireFlag(s.place))); }

  addEnemy(type, x, z) {
    const e = createEnemy(type, this.phys, x, z, isBoss(type) ? 1 : this.difficulty());
    e.id = this.nextThing++;
    this.enemies.push(e);
    return e;
  }

  spawn(s) {
    s.enemy = this.addEnemy(s.type, s.x, s.z);
    s.deadT = 0;
  }

  // La niebla se agarra a quien le toca, también a mitad de partida, si está entero y no hay nadie mirando
  wrap(all = false) {
    const lit = this.has('poniente') ? 2 : this.has('faro') ? 1 : 0;
    if (this.mantled?.lit !== lit || this.mantled.spawns !== this.spawns) this.mantled = { lit, spawns: this.spawns, who: wearsMantle(this.spawns, (f) => this.has(f)) };
    for (const s of this.mantled.who) {
      const e = s.enemy;
      if (!e || e.dead || e.mantle === SHREDS || e.hp < e.maxHp || (!all && this.playerNear(e.pos.x, e.pos.z, RESPAWN_CLEAR))) continue;
      wrapMantle(e);
    }
  }

  // Ayudantes que llama el jefe (como mucho unos pocos a la vez)
  summon(type, x, z, max, room) {
    const alive = this.enemies.filter((e) => e.summoned && !e.dead).length;
    for (let i = alive; i < max; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = this.addEnemy(type, x + Math.cos(a) * 3, z + Math.sin(a) * 3);
      e.summoned = room;
      this.emit({ t: 'puff', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    }
  }

  playerNear(x, z, r) {
    for (const p of this.players.values()) if (!p.away && Math.hypot(p.pos.x - x, p.pos.z - z) < r) return true;
    return false;
  }

  stepEnemies(dt) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (this.playerNear(e.pos.x, e.pos.z, ACTIVE_DISTANCE)) { this.striker = e.type; e.update(dt, this); this.striker = null; }
      if (e.dead && !e.counted) e.counted = true;
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.tick % 30 !== 0) return;
    // reaparición de enemigos en zonas donde no hay nadie
    for (const s of this.spawns) {
      if (!s.enemy || !s.enemy.dead) continue;
      s.deadT += 0.5;
      if (s.deadT < ENEMY_RESPAWN || this.enemies.length >= MAX_ENEMIES) continue;
      if (this.cleared(s) || this.playerNear(s.x, s.z, RESPAWN_CLEAR)) continue;
      this.spawn(s);
    }
    this.wrap();
    // los ayudantes del jefe desaparecen con él
    if (this.enemies.some((e) => e.summoned)) {
      const awake = this.enemies.filter((e) => isBoss(e.type) && e.mode !== 'sleep').map((e) => e.room.id);
      this.enemies = this.enemies.filter((e) => !e.summoned || awake.includes(e.summoned));
    }
    // los que vinieron por un fallo en un reto, cuando ya no queda nadie por allí
    this.enemies = this.enemies.filter((e) => !e.guest || this.playerNear(e.pos.x, e.pos.z, RESPAWN_CLEAR));
  }

  stepPickups(dt) {
    for (const it of this.pickups) {
      if (it.gone > 0) { it.gone -= dt; continue; }
      it.life -= dt;
      if (it.pop > 0) { it.pop -= dt; continue; }
      for (const p of this.players.values()) {
        if (!p.active) continue;
        if (Math.hypot(p.pos.x - it.pos.x, p.pos.z - it.pos.z) > 1 || p.pos.y < it.pos.y - 1 || p.pos.y > it.pos.y + 1.6) continue;
        if (it.kind === 'heart' && it.renew && p.hp >= p.maxHp) continue; // no lo desperdicies
        if (it.kind === 'meat' && this.meat >= MAX_MEAT) continue; // no cabe más
        if (it.kind === 'coin') this.addCoins(1);
        else if (it.kind === 'meat') { this.meat++; this.progress++; } else if (it.kind === 'heart') p.heal(2);
        else if (it.kind === 'light') this.setFlag(it.flag);
        this.emit({ t: 'pickup', p: p.id, kind: it.kind, ...(it.flag && { flag: it.flag }), x: it.pos.x, y: it.pos.y + 0.6, z: it.pos.z });
        if (it.mapId) {
          this.collected.add(it.mapId);
          this.progress++;
        }
        if (it.renew) it.gone = 90;
        else it.life = 0;
        break;
      }
    }
    this.pickups = this.pickups.filter((i) => i.life > 0);
  }

  // ---------------- Paso general ----------------

  step(dt = SIM_DT) {
    this.tick++;
    this.hours = (this.hours + (dt * this.timeSpeed * 24) / DAY_SECONDS) % 24;
    dockShip(this.phys, this.hours, (f) => this.flags.has(f));
    placeStand(this.phys, (f) => this.flags.has(f));
    this.weather.step(dt, this);
    this.moveNpcs(dt);
    this.gossip.step(dt, this);
    this.sereno.step(dt, this);
    this.raid.step(dt, this);
    this.ram.step(dt, this);
    this.flock.step(dt, this);
    this.vigil.step(dt, this);
    this.wildlife.step(dt, this);
    this.stepEnemies(dt);
    this.stepShots(dt);
    this.memory.step(dt, this);
    this.stepPickups(dt);
    this.stepDungeon(dt);
    this.challenges.step(dt, this);
    if (this.tick % 20 === 0) discover(this);
    this.stepPlayers(dt);
  }

  moveNpcs(dt) { for (const n of this.npcs) n.update(dt, this.players, this.hours, this.weather.wet, this.npcs); }

  stepPlayers(dt) {
    const has = (f) => this.has(f);
    const [arrows, bombs] = [maxArrows(has), maxBombs(has)];
    let standing = 0;
    let fallen = 0;
    for (const p of this.players.values()) {
      if (p.away) continue;
      if (p.dead || p.down > 0) fallen++;
      else standing++;
      if (p.calm > 0) p.calm -= dt;

      // las flechas y las bombas se recuperan solas: nunca te quedas sin poder seguir
      p.arrowT = p.arrows < arrows ? (p.arrowT ?? 0) + dt : 0;
      if (p.arrowT > P.arrowRegen) { p.arrows++; p.arrowT = 0; }
      p.bombT = p.bombs < bombs ? (p.bombT ?? 0) + dt : 0;
      if (p.bombT > P.bombRegen) { p.bombs++; p.bombT = 0; }

      if (p.talkingTo) {
        p.talkT += dt;
        if (p.talkT > 120) this.endTalk(p); // por si se ha ido dejando la charla abierta
      }
      if (p.down > 0) {
        if (p.reviving > 0) p.reviving -= dt; // mientras te ayudan no corre el tiempo
        else {
          p.revive = Math.max(0, p.revive - dt * 0.5);
          p.down -= dt;
          if (p.down <= 0) {
            p.down = 0;
            p.dead = true;
            p.deadT = 0;
            this.emit({ t: 'dead', p: p.id });
          }
        }
      }
      if (p.dead && !this.solo) {
        p.deadT += dt;
        if (p.deadT > 3) this.respawnPlayer(p);
      }

      // zonas visitadas
      if (this.tick % 20 === p.id % 20) {
        const region = this.regionOf(p);
        if (region !== p.region) {
          p.region = region;
          this.emit({ t: 'region', p: p.id, name: region });
          this.setFlag(`visto:${region}`);
        }
      }
    }
    // todos en el suelo: volvéis juntos al último punto de salida, sin perder el progreso
    if (!this.solo && fallen > 0 && standing === 0) {
      this.wipeT += dt;
      if (this.wipeT > 2.5) {
        for (const p of this.players.values()) if (p.dead || p.down > 0) this.respawnPlayer(p);
        this.wipeT = 0;
      }
    } else this.wipeT = 0;

    if (this.tick % 30 === 0) {
      const step = MAIN_QUEST.steps.findIndex((q) => !met(q.done, this));
      if (step !== this.questStep) {
        if (this.questStep !== undefined) this.emit({ t: 'quest' });
        this.questStep = step;
      }
    }
  }

  regionOf(p) {
    if (inDungeon(p.pos.x)) return roomAt(p.pos.x, p.pos.z)?.name ?? cryptAt(p.pos.z).name;
    return regionAt(p.pos.x, p.pos.z);
  }

  // Lo que se guarda (el progreso es del grupo; posición y vida, de un jugador)
  toSave(p = null) {
    return {
      ...(p && { pos: { x: p.lastSafe.x, z: p.lastSafe.z }, hp: Math.max(2, p.hp), region: this.regionOf(p) }),
      coins: this.coins,
      ...(this.meat > 0 && { meat: this.meat }),
      collected: [...this.collected],
      talked: [...this.talked],
      flags: [...this.flags],
      kills: { ...this.kills },
      hours: Math.round(this.hours * 100) / 100,
      fire: this.fire,
      ...(this.candles > 0 && { candles: this.candles }), // solo las de esta noche (vigil.js)
      ...(this.names.length > 0 && { names: [...this.names] }),
      ...(Object.keys(this.memory.best).length > 0 && { best: { ...this.memory.best } }), // marcas de los recuerdos (memory.js)
      ...(Object.keys(this.memory.party).length > 0 && { party: { ...this.memory.party } }),
    };
  }
}
