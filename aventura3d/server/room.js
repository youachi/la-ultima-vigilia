// Una sala = una partida en línea de 1 a 4 jugadores.
//
// El servidor ejecuta la simulación de verdad. Los clientes solo envían órdenes ("quiero andar
// hacia allí", "ataco") y reciben fotos de cómo ha quedado todo. Nada de lo que diga un cliente
// sobre su posición, su vida o sus monedas se tiene en cuenta: ni siquiera se lee.

import { randomBytes } from 'node:crypto';
import { Physics } from '../src/sim/physics.js';
import { Simulation } from '../src/sim/simulation.js';
import { NO_CMD } from '../src/sim/player.js';
import { inDungeon } from '../src/sim/dungeon-data.js';
import { CHALLENGES } from '../src/sim/challenges-data.js';
import { SERENO_VIEW } from '../src/sim/sereno.js';
import { FLOCK_VIEW } from '../src/sim/flock.js';
import {
  MAX_PLAYERS, SNAPSHOT_EVERY, RESUME_SECONDS, decodeCmd, encodePlayer, encodeSelf, encodeEnemy, encodeNpc, encodeShot, encodePickup, cleanName,
} from '../src/net/protocol.js';

const MAX_QUEUE = 60;      // órdenes en espera como mucho (1 s)
const MAX_CREDIT = 20;     // pasos que se pueden "recuperar" tras un corte breve de la red
const CATCH_UP = 3;        // órdenes atrasadas que se ejecutan por paso: el resto ve correr, no saltar
const IDLE_TICKS = 24;     // sin noticias de un jugador durante este tiempo, se queda quieto
const LOBBY_MINUTES = 20;
const VIEW = 95;           // solo se envía lo que está a menos de esta distancia (m)
const NPC_VIEW = 130;      // los vecinos se ven desde más lejos
const EVENT_VIEW = 80;
const LOOKS = 8;
const MAP_EDGE = 700;      // las marcas del mapa no van más allá (m)
const SAVE_EVERY = 2 * 60; // pasos entre envíos de la partida guardada (2 s, y solo si hay algo nuevo)
const SHIELD_EVERY = 15000; // al volver de un corte eres invulnerable 2 s, pero no más a menudo que esto (ms)
const MAX_BUFFERED = 128 * 1024; // si un cliente no da abasto, se salta fotos

export class Room {
  constructor(code, phys, { save = null, sign, onEmpty }) {
    this.code = code;
    this.group = save?.group ?? randomBytes(8).toString('hex'); // distingue unas partidas guardadas de otras
    this.sign = sign;
    this.onEmpty = onEmpty;
    this.sim = new Simulation({ phys: new Physics(phys), save, solo: false });
    this.members = new Map(); // id de jugador -> miembro
    this.started = false;
    this.hostId = null;
    this.sentProgress = -1;
    this.savedProgress = 0;
    this.lastActive = Date.now();
  }

  get size() { return this.members.size; }
  get isFull() { return this.size >= MAX_PLAYERS; }

  // ---------------- Entrar, salir y volver ----------------

  join(link, { name, look }) {
    const used = new Set([...this.members.values()].map((m) => m.player.look));
    let l = Number.isInteger(look) && look >= 0 && look < LOOKS ? look : 0;
    for (let i = 0; used.has(l) && i < LOOKS; i++) l = (l + 1) % LOOKS; // nadie va igual que otro
    const late = this.started;
    const player = this.sim.addPlayer({ name: this.uniqueName(cleanName(name)), look: l, late });
    const m = {
      player, link, token: randomBytes(16).toString('hex'),
      queue: [], lastSeq: -1, ack: -1, credit: 0, idle: 0, goneAt: 0, pickups: '',
    };
    this.members.set(player.id, m);
    this.hostId ??= player.id;
    this.welcome(m, late);
    this.toast(`${player.name} se ha unido`, player.id);
    return m;
  }

  uniqueName(name) {
    const taken = new Set([...this.members.values()].map((m) => m.player.name));
    if (!taken.has(name)) return name;
    for (let i = 2; ; i++) if (!taken.has(`${name.slice(0, 14)} ${i}`)) return `${name.slice(0, 14)} ${i}`;
  }

  // Volver a la misma partida con el resguardo (token) que se dio al entrar
  resume(link, token) {
    for (const m of this.members.values()) {
      if (typeof token !== 'string' || m.token !== token) continue;
      if (m.link && m.link !== link) m.link.close(4001, 'sustituida'); // la conexión vieja ya no vale
      m.link = link;
      m.goneAt = 0;
      m.queue = [];
      m.lastSeq = m.ack = -1; // el cliente vuelve a numerar sus órdenes desde cero
      m.credit = 0;
      m.pickups = '';
      m.player.away = false;
      if (Date.now() - (m.shieldAt ?? 0) > SHIELD_EVERY) {
        m.player.invuln = 2;
        m.shieldAt = Date.now();
      }
      this.welcome(m);
      this.toast(`${m.player.name} ha vuelto`, m.player.id);
      return m;
    }
    return null;
  }

  // late: acaba de llegar a una partida empezada (no es alguien que vuelve de un corte)
  welcome(m, late = false) {
    m.link.send({ k: 'joined', code: this.code, id: m.player.id, token: m.token, tick: this.sim.tick, started: this.started, group: this.group, ...(late && { late }) });
    this.sendMembers();
    this.sendProgress([m]);
  }

  // Corte de conexión: su sitio se guarda un rato
  disconnected(m, link) {
    if (m.link !== link) return; // ya había vuelto por otra conexión
    m.link = null;
    m.goneAt = Date.now();
    m.player.away = true;
    // si era quien mandaba en la sala de espera, que mande otro que siga conectado
    const other = [...this.members.values()].find((o) => o.link);
    if (this.hostId === m.player.id && other) this.hostId = other.player.id;
    this.sendMembers();
    this.toast(`${m.player.name} ha perdido la conexión`);
  }

  leave(m) {
    if (!this.members.has(m.player.id)) return;
    this.sendSave(true); // que se lleve lo último conseguido
    this.members.delete(m.player.id);
    this.sim.removePlayer(m.player.id);
    if (this.hostId === m.player.id) this.hostId = [...this.members.keys()][0] ?? null;
    this.sendMembers();
    this.toast(`${m.player.name} se ha ido`);
    if (this.size === 0) this.onEmpty(this);
  }

  // ---------------- Mensajes de los clientes ----------------

  handle(m, msg) {
    this.lastActive = Date.now();
    switch (msg.k) {
      case 'in':
        if (!Array.isArray(msg.c)) return;
        for (const raw of msg.c.slice(0, MAX_QUEUE)) {
          const cmd = decodeCmd(raw);
          if (!cmd || cmd.seq <= m.lastSeq) continue; // mal formada, repetida o antigua
          if (cmd.seq > m.lastSeq + 100000) continue;
          m.lastSeq = cmd.seq;
          m.queue.push(cmd);
        }
        if (m.queue.length > MAX_QUEUE) m.queue.splice(0, m.queue.length - MAX_QUEUE);
        break;
      case 'item': this.sim.selectItem(m.player, msg.i); break;
      case 'buy': if (typeof msg.id === 'string') this.sim.buy(m.player, msg.id); break;
      case 'eat': if (this.started) this.sim.eat(m.player); break;
      case 'journey': if (typeof msg.id === 'string') this.sim.journey(m.player, msg.id); break;
      case 'rest': this.sim.rest(m.player, msg.to); break;
      case 'mark': this.setMark(m, msg.at); break;
      case 'call': if (this.started) this.sim.call(m.player, msg.aim); break;
      case 'endTalk': this.sim.endTalk(m.player, msg.cancel === true); break;
      case 'start':
        if (m.player.id === this.hostId && !this.started) {
          this.started = true;
          this.broadcast({ k: 'started' });
        }
        break;
      case 'look': // cambiar de aspecto en la sala de espera
        if (!this.started && Number.isInteger(msg.i) && msg.i >= 0 && msg.i < LOOKS
          && ![...this.members.values()].some((o) => o !== m && o.player.look === msg.i)) {
          m.player.look = msg.i;
          this.sendMembers();
        }
        break;
    }
  }

  // Marca en el mapa: [x, z] en metros enteros, o null para quitarla. Solo se enseña a los demás
  setMark(m, at) {
    const ok = Array.isArray(at) && at.length === 2 && at.every((v) => Number.isInteger(v) && Math.abs(v) <= MAP_EDGE);
    if (!ok && at !== null) return;
    if (String(at) === String(m.mark ?? null)) return;
    m.mark = at;
    this.sendMembers();
  }

  // ---------------- Bucle: 60 veces por segundo ----------------

  tick() {
    const now = Date.now();
    // sala de espera olvidada (nadie toca nada en 20 minutos): se cierra para no ocupar sitio
    if (!this.started && now - this.lastActive > LOBBY_MINUTES * 60000) {
      this.broadcast({ k: 'error', error: 'La sala llevaba mucho tiempo sin usarse y se ha cerrado.', code: 'inactiva' });
      for (const m of [...this.members.values()]) this.leave(m);
      return;
    }
    for (const m of this.members.values()) {
      if (m.goneAt && now - m.goneAt > RESUME_SECONDS * 1000) this.leave(m);
    }
    if (!this.started || this.size === 0) return;
    const { sim } = this;

    // Cada orden vale 1/60 s. Cada jugador gana un crédito por paso y cada orden gasta uno:
    // enviar órdenes más deprisa no hace correr más.
    for (const m of this.members.values()) {
      if (m.player.away) continue;
      m.credit = Math.min(m.credit + 1, MAX_CREDIT);
      if (m.queue.length > MAX_CREDIT + 5 && m.credit <= 1) {
        // se han acumulado demasiadas (tirón largo): saltamos las más viejas para no ir con retraso
        const drop = m.queue.splice(0, m.queue.length - 6);
        m.ack = drop.at(-1).seq;
      }
      if (m.queue.length) m.idle = 0;
      for (let n = 0; n < CATCH_UP && m.queue.length && m.credit >= 1; n++) {
        const cmd = m.queue.shift();
        sim.stepPlayerInput(m.player, cmd);
        m.ack = cmd.seq;
        m.credit--;
      }
      // sin noticias: el personaje se queda quieto, pero cae, flota y se cansa como siempre
      if (++m.idle > IDLE_TICKS) {
        sim.stepPlayerInput(m.player, NO_CMD);
        m.credit = 0;
      }
    }
    sim.step();

    const events = sim.takeEvents();
    // antes que los sucesos: los avisos cuentan lo conseguido («3 de 44 lugares») y tienen que contar también lo de ahora
    if (sim.progress !== this.sentProgress && (events.length || sim.tick % 6 === 0)) {
      this.sentProgress = sim.progress;
      this.sendProgress([...this.members.values()]);
    }
    if (events.length) this.sendEvents(events);
    if (sim.tick % SNAPSHOT_EVERY === 0) for (const m of this.members.values()) this.sendSnapshot(m);
    if (sim.tick % SAVE_EVERY === 0) this.sendSave();
  }

  // ---------------- Envíos ----------------

  broadcast(msg) {
    for (const m of this.members.values()) m.link?.send(msg);
  }

  toast(text, except = null) {
    for (const m of this.members.values()) if (m.player.id !== except) m.link?.send({ k: 'toast', text });
  }

  sendMembers() {
    this.broadcast({
      k: 'members', host: this.hostId,
      list: [...this.members.values()].map((m) => ({ id: m.player.id, name: m.player.name, look: m.player.look, away: m.player.away, ...(m.mark && { mark: m.mark }) })),
    });
  }

  sendProgress(members) {
    const { sim } = this;
    const msg = { k: 'progress', flags: [...sim.flags], talked: [...sim.talked], collected: [...sim.collected], kills: sim.kills, best: sim.memory.best, party: sim.memory.party, names: sim.names };
    for (const m of members) m.link?.send(msg);
  }

  // La partida del grupo la guarda cada jugador en su navegador, firmada: sin la firma del
  // servidor nadie puede inventarse una partida con todo conseguido
  sendSave(always = false) {
    if (!this.started || (!always && this.savedProgress === this.sim.progress)) return; // nada nuevo
    this.savedProgress = this.sim.progress;
    const data = JSON.stringify({ ...this.sim.toSave(), group: this.group, version: 2, savedAt: Date.now() });
    this.broadcast({ k: 'save', data, sig: this.sign(data) });
  }

  sendEvents(events) {
    for (const m of this.members.values()) {
      if (!m.link) continue;
      const { x, z } = m.player.pos;
      const near = events.filter((e) => e.p === m.player.id || e.x === undefined || Math.hypot(e.x - x, e.z - z) < (e.far ?? EVENT_VIEW))
        .map((e) => (e.x === undefined ? e : { ...e, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, z: Math.round(e.z * 10) / 10 }));
      if (near.length) m.link.send({ k: 'ev', e: near });
    }
  }

  sendSnapshot(m) {
    const { sim } = this;
    if (!m.link || m.link.buffered > MAX_BUFFERED) return;
    const { x, z } = m.player.pos;
    const near = (o) => Math.hypot(o.pos.x - x, o.pos.z - z) < VIEW;
    const msg = {
      k: 's', t: sim.tick, a: m.ack, m: encodeSelf(m.player),
      p: [...sim.players.values()].filter((p) => p !== m.player).map(encodePlayer),
      e: sim.enemies.filter(near).map(encodeEnemy),
      h: Math.round(sim.hours * 1000) / 1000, c: sim.coins,
    };
    if (sim.meat > 0) msg.x = sim.meat;
    if (sim.weather.level > 0) msg.w = Math.round(sim.weather.level * 100) / 100; // la lluvia
    if (sim.candles > 0 && Math.hypot(x, z - 30) < 130) msg.v = sim.candles; // las velas de la plaza
    const shots = sim.shots.filter(near);
    if (shots.length) msg.s = shots.map(encodeShot);
    if (inDungeon(x)) {
      if (sim.memory.now) msg.u = [sim.memory.now.id, Math.floor(sim.memory.now.t)]; // el recuerdo en pie
      msg.b = sim.dungeon.blocks.map((b) => [Math.round(b.x * 100) / 100, Math.round(b.z * 100) / 100]);
      msg.q = sim.dungeon.tide.encode();
      msg.l = sim.dungeon.lit.reduce((n, on, i) => n | (on ? 1 << i : 0), 0);
    } else {
      // los vecinos que tenga cerca, cada uno con su número
      const folk = sim.npcs.flatMap((n, i) => (Math.hypot(n.pos.x - x, n.pos.z - z) < NPC_VIEW ? [[i, ...encodeNpc(n)]] : []));
      if (folk.length) msg.n = folk;
      if (sim.tick % (SNAPSHOT_EVERY * 2) === 0) msg.y = sim.wildlife.encode(x, z); // los animales, a mitad de ritmo: el dibujo suaviza
    }
    // campanas y piedras: solo a quien esté por allí
    if (CHALLENGES.some((c) => (c.bells || c.stones) && Math.hypot(x - c.area.x, z - c.area.z) < VIEW)) msg.r = sim.challenges.encode();
    // el farol del sereno se ve desde mucho más lejos que lo demás
    if (sim.sereno.out && Math.hypot(sim.sereno.pos.x - x, sim.sereno.pos.z - z) < SERENO_VIEW) msg.f = sim.sereno.encode();
    if (sim.flock.out && Math.hypot(sim.flock.pos.x - x, sim.flock.pos.z - z) < FLOCK_VIEW) msg.g = sim.flock.encode();
    if (sim.flock.milked && Math.hypot(x, z - 30) < 130) msg.o = sim.flock.milked; // las que ya han dado leche hoy
    if (sim.ram.out && Math.hypot(x, z - 30) < 170) msg.d = sim.ram.encode(); // la Abuela, durante el asalto
    // los objetos casi nunca cambian: se envían al cambiar, y una vez por segundo por si acaso
    const items = JSON.stringify(sim.pickups.filter((i) => i.gone <= 0 && near(i)).map(encodePickup));
    if (items !== m.pickups || sim.tick % 60 === 0) {
      m.pickups = items;
      msg.i = JSON.parse(items);
    }
    m.link.send(msg, true);
  }
}
