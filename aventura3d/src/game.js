// Reglas del juego y estados:
//   title -> play <-> dialog
//            play -> dying -> gameover -> play
// Se encarga de enemigos, habitantes, objetos, golpes, zonas, conversaciones, guardado
// y de reiniciar al morir.

import { WORLD } from './sim/world-data.js';
import { NPCS } from './sim/npcs-data.js';
import { PLAYER as P } from './sim/config.js';
import { regionAt } from './sim/terrain.js';
import { safeSpot } from './sim/physics.js';
import { Player } from './player.js';
import { createEnemy } from './enemies.js';
import { Npc, TALK_DISTANCE } from './npc.js';
import { Pickup } from './items.js';
import { Effects } from './effects.js';
import { CameraRig } from './camera.js';
import { Dialogue } from './dialogue.js';
import { loadSave, writeSave } from './save.js';
import * as ui from './ui.js';

const DROP_COIN = 0.4;
const DROP_HEART = 0.2;
const AUTOSAVE_EVERY = 20; // segundos

export class Game {
  constructor({ scene, camera, world, input, sfx }) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.input = input;
    this.sfx = sfx;
    this.effects = new Effects(scene);
    this.cameraRig = new CameraRig(camera, world.phys);
    this.player = new Player(scene, world.phys, sfx);
    this.npcs = NPCS.map((def) => new Npc(scene, world.phys, def));
    this.dialogue = new Dialogue(sfx);
    this.coins = 0;
    this.collected = new Set(); // objetos del mapa ya recogidos
    this.talked = new Set();    // habitantes con los que ya has hablado
    this.enemies = [];
    this.pickups = [];
    this.time = 0;
    this.stateT = 0;
    this.saveTimer = AUTOSAVE_EVERY;
    this.saveWanted = false;
    this.savedSave = loadSave();
    ui.setTitleSave(this.savedSave);
    this.resetWorld();
    this.setState('title');
  }

  setState(state) {
    this.state = state;
    this.stateT = 0;
    ui.showScreen(state);
  }

  // Coloca a Tavi (por defecto en la aldea, con la vida llena) y repone enemigos y objetos.
  // Los objetos del mapa ya recogidos no vuelven; las monedas se conservan.
  resetWorld(pos = WORLD.start, hp = P.maxHp) {
    const { phys } = this.world;
    this.player.respawn(pos.x, pos.z);
    this.player.hp = hp;
    for (const e of this.enemies) e.remove();
    for (const p of this.pickups) p.remove();
    this.effects.clear();
    this.enemies = WORLD.enemies.map(([type, x, z]) => createEnemy(type, this.scene, phys, x, z));
    this.pickups = WORLD.items
      .map(([kind, x, z], i) => ({ kind, x, z, id: `item${i}` }))
      .filter((it) => !this.collected.has(it.id))
      .map((it) => new Pickup(this.scene, it.kind, it.x, phys.groundAt(it.x, it.z, 1000), it.z, { id: it.id }));
    this.region = null;
  }

  newGame() {
    this.coins = 0;
    this.collected.clear();
    this.talked.clear();
    this.resetWorld();
    this.saveWanted = true;
  }

  continueGame(save) {
    this.coins = save.coins;
    this.collected = new Set(save.collected);
    this.talked = new Set(save.talked);
    // si la partida es de un mapa antiguo, ese punto puede ser ahora una casa o un lago
    const pos = safeSpot(this.world.phys, save.pos.x, save.pos.z) ?? WORLD.start;
    this.resetWorld(pos, save.hp);
  }

  // ---------------- Guardado ----------------

  // Pide guardar en cuanto sea seguro (Tavi en tierra firme, sin nadar ni caer)
  requestSave() {
    this.saveWanted = true;
  }

  trySave() {
    const p = this.player;
    if (!p.body.onGround || p.swimming || p.dead) return;
    const ok = writeSave({
      pos: { ...p.lastSafe },
      hp: p.hp,
      coins: this.coins,
      collected: [...this.collected],
      talked: [...this.talked],
      region: regionAt(p.lastSafe.x, p.lastSafe.z),
    });
    this.saveWanted = false;
    this.saveTimer = AUTOSAVE_EVERY;
    if (ok) {
      this.sfx.saved();
      ui.toast('Partida guardada');
    }
  }

  // ---------------- Bucle ----------------

  update(dt) {
    this.time += dt;
    this.stateT += dt;
    const { input, player } = this;

    switch (this.state) {
      case 'title':
        input.yaw += dt * 0.15; // la cámara da vueltas alrededor de Tavi
        player.syncModel(dt);
        if (input.wasPressed('start') || input.wasPressed('newgame')) {
          if (this.savedSave && !input.wasPressed('newgame')) this.continueGame(this.savedSave);
          else this.newGame();
          this.sfx.start();
          this.setState('play');
        }
        break;
      case 'play':
        this.updatePlay(dt);
        break;
      case 'dialog':
        this.updateDialog(dt);
        break;
      case 'dying':
        player.animateDeath(this.stateT, dt);
        if (this.stateT > 1.8) {
          ui.setGameOverCoins(this.coins);
          this.setState('gameover');
        }
        break;
      case 'gameover':
        if (input.wasPressed('start')) {
          this.resetWorld();
          this.sfx.start();
          this.setState('play');
          this.requestSave();
        }
        break;
    }

    // Cosas que se animan siempre
    if (this.state !== 'play' && this.state !== 'dialog') for (const n of this.npcs) n.update(dt, player);
    if (this.state !== 'play') for (const e of this.enemies) e.updateVisual();
    for (const p of this.pickups) p.update(dt);
    this.effects.update(dt);
    this.cameraRig.update(dt, player.pos, input.yaw, input.pitch, this.state === 'title' ? 9 : input.zoom);
    this.world.follow(player.pos, this.camera);
    ui.updateHud(this, dt);
    input.endStep();
  }

  updatePlay(dt) {
    const p = this.player;
    const hpBefore = p.hp;
    p.update(dt, this.input, this.input.yaw);
    if (p.swimming && Math.random() < dt * 2) this.effects.splash(p.pos.x, p.pos.y + 1.05, p.pos.z);

    // Habitantes (y que Tavi no los atraviese)
    for (const n of this.npcs) {
      n.update(dt, p);
      n.pushOut(p.pos, P.radius);
    }

    // ¿Hay alguien con quien hablar?
    const near = this.nearestNpc();
    ui.showPrompt(near ? `Hablar con ${near.name}` : null);
    if (near && this.input.wasPressed('interact')) {
      this.startTalk(near);
      return;
    }

    // Enemigos
    for (const e of this.enemies) {
      const attack = e.update(dt, p);
      if (attack) p.hurt(attack.damage, e.pos.x, e.pos.z);
      if (e.touches(p)) p.hurt(e.damage, e.pos.x, e.pos.z);
    }

    // Espadazo: golpea a los enemigos en un arco delante de Tavi (una vez por espadazo)
    if (p.swordActive) {
      const f = p.forward;
      for (const e of this.enemies) {
        if (e.dead || p.hitThisSwing.has(e)) continue;
        const dx = e.pos.x - p.pos.x;
        const dz = e.pos.z - p.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > P.attackRange + e.radius || Math.abs(e.pos.y - p.pos.y) > 1.6) continue;
        const angle = Math.acos(Math.max(-1, Math.min(1, (dx * f.x + dz * f.z) / (dist || 1))));
        if (dist > 0.6 && angle > P.attackArc) continue;
        p.hitThisSwing.add(e);
        if (e.hurt(1, p.pos.x, p.pos.z)) {
          this.sfx.hit();
          this.effects.sparkle(e.pos.x, e.pos.y + 0.5, e.pos.z, '#ffffff');
          if (e.dead) this.killEnemy(e);
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);

    // Objetos
    for (const item of this.pickups) {
      if (!item.canBeCollectedBy(p)) continue;
      if (item.kind === 'coin') {
        this.coins++;
        this.sfx.coin();
        this.effects.sparkle(item.pos.x, item.pos.y + 0.6, item.pos.z, '#ffcd75');
      } else {
        p.heal(2);
        this.sfx.heart();
        this.effects.sparkle(item.pos.x, item.pos.y + 0.6, item.pos.z, '#e0435a');
      }
      if (item.id) {
        this.collected.add(item.id);
        this.requestSave();
      }
      item.life = 0;
    }
    this.pickups = this.pickups.filter((item) => {
      if (item.expired) item.remove();
      return !item.expired;
    });

    if (p.hp < hpBefore) ui.flashDamage();

    // Nombre de la zona al entrar en otra
    const region = regionAt(p.pos.x, p.pos.z);
    if (region !== this.region) {
      if (this.region) this.requestSave(); // (no al empezar: acabamos de cargar)
      this.region = region;
      ui.showBanner(region);
    }

    // Guardado automático
    this.saveTimer -= dt;
    if (this.saveTimer <= 0) this.saveWanted = true;
    if (this.saveWanted) this.trySave();

    if (p.dead) {
      this.sfx.death();
      this.setState('dying');
    }
  }

  nearestNpc() {
    let best = null;
    let bestD = TALK_DISTANCE;
    for (const n of this.npcs) {
      const d = n.distanceTo(this.player.pos);
      if (d < bestD && Math.abs(n.pos.y - this.player.pos.y) < 1.5) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  startTalk(npc) {
    const p = this.player;
    // Tavi se gira hacia quien le habla
    p.facing = Math.atan2(-(npc.pos.x - p.pos.x), -(npc.pos.z - p.pos.z));
    p.attackT = -1;
    p.speed = 0;
    npc.talking = true;
    this.talkingTo = npc;
    const lines = this.talked.has(npc.id) ? npc.def.again : npc.def.talk;
    this.dialogue.start(npc.name, lines);
    this.setState('dialog');
    ui.updateDialog(this.dialogue);
  }

  updateDialog(dt) {
    const { input } = this;
    this.dialogue.update(dt);
    const next = ['interact', 'attack', 'jump', 'start'].some((a) => input.wasPressed(a));
    if (next && this.dialogue.advance()) {
      this.talkingTo.talking = false;
      this.talked.add(this.talkingTo.id);
      this.talkingTo = null;
      this.setState('play');
      this.requestSave();
      return;
    }
    ui.updateDialog(this.dialogue);
    // mientras se habla, el mundo se detiene; solo se animan Tavi y los habitantes
    this.player.speed = 0;
    this.player.syncModel(dt);
    for (const n of this.npcs) n.update(dt, this.player);
  }

  killEnemy(e) {
    this.effects.puff(e.pos.x, e.pos.y, e.pos.z);
    this.sfx.enemyDie();
    const r = Math.random();
    const kind = r < DROP_COIN ? 'coin' : r < DROP_COIN + DROP_HEART ? 'heart' : null;
    if (kind) this.pickups.push(new Pickup(this.scene, kind, e.pos.x, e.pos.y, e.pos.z, { temporary: true }));
    e.remove();
  }
}
