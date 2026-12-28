// Partida en línea vista desde el navegador. Tiene la misma forma que LocalSession, así que el
// resto del juego no sabe si está jugando solo o acompañado.
//
//  - PREDICCIÓN: tu personaje se mueve al instante con tus teclas, sin esperar al servidor.
//    Cuando llega la respuesta, se parte de la posición oficial y se repiten las órdenes que el
//    servidor aún no había visto. Si algo no cuadra, se corrige poco a poco, sin saltos.
//  - INTERPOLACIÓN: a los demás (y a los enemigos) se les ve con un pequeño retraso, siempre
//    entre dos fotos recibidas, y por eso se mueven suaves aunque lleguen 20 fotos por segundo.

import { Physics } from '../sim/physics.js';
import { SIM_DT, PLAYER as P } from '../sim/config.js';
import { NPCS } from '../sim/npcs-data.js';
import { DungeonState } from '../sim/dungeon.js';
import { inDungeon } from '../sim/dungeon-data.js';
import { ChallengeState } from '../sim/challenges.js';
import { dockShip } from '../sim/ship.js';
import { placeStand } from '../sim/vigil.js';
import { SerenoState } from '../sim/sereno.js';
import { FlockState } from '../sim/flock.js';
import { WildlifeState } from '../sim/wildlife.js';
import { RamState } from '../sim/ram.js';
import { PlayerState, stepPlayer, ITEMS, NO_CMD, shortestAngle } from '../sim/player.js';
import { pushOutOfNpc } from '../sim/npc.js';
import {
  SEND_EVERY, encodeCmd, decodeCmd, applySelf, decodePlayer, decodeEnemy, decodeShot, decodePickup,
} from './protocol.js';

const MIN_DELAY = 6;    // pasos de retraso con que se ve a los demás (6 = 100 ms)...
const MAX_DELAY = 27;   // ...que sube hasta aquí si la red va a tirones
const AHEAD = 6;        // si aun así falta la foto siguiente, se prolonga el movimiento hasta 100 ms
const MAX_PENDING = 120;
const RESEND = 30;      // cuántas órdenes sin confirmar se repiten en cada envío
const MAX_EVENTS = 60;  // con la pestaña oculta no se vacían: se guardan solo los últimos
const SNAP = 4;         // si el error es mayor que esto (m), se salta directamente
// lo que hace tu personaje ya suena al predecirlo: no hay que repetirlo cuando lo confirma el servidor
const PREDICTED = new Set(['sword', 'jump', 'roll', 'splash', 'tired', 'bow', 'bomb', 'empty', 'flap']);

const lerp = (a, b, t) => a + (b - a) * t;

export class NetSession {
  constructor(phys, connection) {
    this.online = true;
    this.connection = connection;
    this.phys = new Physics(phys);
    this.dungeon = new DungeonState(this.phys);
    this.challenges = new ChallengeState(); // copia de lo que dice el servidor
    this.sereno = new SerenoState();        // y esta también
    this.flock = new FlockState();
    this.wildlife = new WildlifeState();
    this.ram = new RamState();
    this.flags = new Set();
    this.talked = new Set();
    this.collected = new Set();
    this.kills = {};
    this.coins = 0;
    this.meat = 0;
    this.hours = 9.5;
    this.rain = 0;       // ver sim/weather.js
    this.candles = 0;    // ver sim/vigil.js
    this.memory = { best: {}, party: {}, now: null }; // ver sim/memory.js
    this.names = [];     // quienes firman la carta (chart.js)
    this.members = [];
    this.marks = new Map(); // marcas del mapa de cada jugador (marks.js)
    this.hostId = null;
    this.group = null;   // qué partida guardada es (la misma otro día, aunque cambie el código)
    this.started = false;
    this.arrival = null; // 'tarde' (la partida ya iba) o 'inicio'; null si se vuelve de un corte (recap.js)
    this.players = new Map();
    this.enemies = [];
    this.shots = [];
    this.pickups = [];
    this.npcs = NPCS.map((def) => ({
      def, id: def.id, name: def.name, pos: { x: def.x, y: this.phys.standAt(def.x, def.z), z: def.z }, facing: 0, speed: 0, talking: 0,
    }));
    this.events = [];
    this.me = null;
    this.stats = { corrections: 0, maxError: 0, snapshots: 0 };
    this.resetClock();
  }

  resetClock() {
    this.seq = 0;
    this.pending = [];   // órdenes que el servidor aún no ha confirmado
    this.buffer = [];    // últimas fotos recibidas
    this.view = null;    // instante (en pasos) que se está mostrando
    this.delay = MIN_DELAY;
    this.lateness = 0;
    this.steps = 0;
    this.offset = { x: 0, y: 0, z: 0 }; // error que se va corrigiendo poco a poco
  }

  get id() { return this.me?.id; }
  get maxHp() { return this.me?.maxHp ?? P.maxHp; }

  // ---------------- Mensajes del servidor ----------------

  receive(msg) {
    switch (msg.k) {
      case 'joined': {
        const again = this.me?.id === msg.id;
        this.resetClock();
        if (!again) { this.me = new PlayerState(this.phys, msg.id); this.myMark = null; }
        this.started = msg.started;
        if (!again) this.arrival = msg.late ? 'tarde' : null;
        this.group = msg.group ?? null;
        if (this.myMark) this.setMark(this.myMark.at); // la pudo cambiar durante el corte
        break;
      }
      case 'members': {
        this.members = msg.list;
        this.hostId = msg.host;
        const mine = msg.list.find((m) => m.id === this.id);
        if (mine) Object.assign(this.me, { name: mine.name, look: mine.look });
        this.readMarks(msg.list);
        break;
      }
      case 'started': this.started = true; this.arrival = 'inicio'; break;
      case 'progress':
        this.flags = new Set(msg.flags);
        this.talked = new Set(msg.talked);
        this.collected = new Set(msg.collected);
        this.kills = msg.kills;
        this.memory.best = msg.best;
        this.memory.party = msg.party;
        this.names = msg.names;
        this.dungeon.apply(this.flags);
        break;
      case 'ev':
        for (const e of msg.e) if (!(e.p === this.id && PREDICTED.has(e.t))) this.events.push(e);
        if (this.events.length > MAX_EVENTS) this.events.splice(0, this.events.length - MAX_EVENTS);
        break;
      case 's': this.snapshot(msg); break;
    }
  }

  // Las marcas de los demás las dice el servidor. La propia solo al entrar (tras recargar la página):
  // luego manda la de aquí, que puede ser más nueva
  readMarks(list) {
    const before = this.marks;
    this.marks = new Map();
    for (const m of list) {
      const at = m.id === this.id && this.myMark ? this.myMark.at : m.mark && { x: m.mark[0], z: m.mark[1] };
      if (!at) continue;
      this.marks.set(m.id, at);
      const old = before.get(m.id);
      if (m.id !== this.id && !(old && old.x === at.x && old.z === at.z)) this.events.push({ t: 'mark', p: m.id, moved: !!old, at });
    }
  }

  setMark(at) {
    this.myMark = { at };
    if (at) this.marks.set(this.id, at); else this.marks.delete(this.id);
    this.connection.send({ k: 'mark', at: at && [at.x, at.z] });
  }

  snapshot(s) {
    const last = this.buffer.at(-1);
    if (last && s.t <= last.t) return; // vieja o repetida
    this.stats.snapshots++;
    s.players = new Map(s.p.map((a) => [a[0], decodePlayer(a)]));
    s.enemies = new Map(s.e.map((a) => [a[0], decodeEnemy(a)]));
    s.shots = new Map((s.s ?? []).map((a) => [a[0], decodeShot(a)]));
    this.buffer.push(s);
    if (this.buffer.length > 40) this.buffer.shift();
    if (s.i) this.pickups = s.i.map(decodePickup);
    this.coins = s.c;
    this.meat = s.x ?? 0;
    this.hours = s.h;
    this.rain = s.w ?? 0;
    this.candles = s.v ?? 0;
    this.memory.now = s.u ? { id: s.u[0], t: s.u[1] } : null;
    placeStand(this.phys, (f) => this.flags.has(f));
    dockShip(this.phys, this.hours, (f) => this.flags.has(f));
    if (s.b) s.b.forEach(([x, z], i) => this.dungeon.moveBlock(this.dungeon.blocks[i], x, z));
    this.dungeon.tide.decode(s.q);
    this.challenges.decode(s.r);
    this.sereno.decode(s.f);
    this.flock.decode(s.g, s.o);
    this.ram.decode(s.d);
    if (s.y) this.wildlife.decode(s.y); // vienen en una foto de cada dos
    if (s.l !== undefined) this.dungeon.lit = this.dungeon.lit.map((_, i) => !!(s.l & (1 << i)));

    // ¿Cuánto se retrasan las fotos respecto a lo esperado? Si van a tirones, más colchón
    if (this.view !== null) {
      const late = this.view + this.delay - s.t; // positivo = llega más tarde de lo previsto
      this.lateness = Math.max(this.lateness * 0.996, late);
      this.delay = Math.max(MIN_DELAY, Math.min(MAX_DELAY, MIN_DELAY + this.lateness));
    }
    this.reconcile(s);
  }

  // Partimos de la posición oficial y repetimos lo que el servidor aún no ha visto
  reconcile(s) {
    const { me } = this;
    if (!me) return;
    const before = { ...me.pos };
    const facing = me.facing;
    applySelf(me, s.m);
    this.pending = this.pending.filter((p) => p.seq > s.a);
    for (const { cmd } of this.pending) this.predict(cmd, () => {});
    const dx = before.x - me.pos.x;
    const dy = before.y - me.pos.y;
    const dz = before.z - me.pos.z;
    const err = Math.hypot(dx, dy, dz);
    if (this.stats.snapshots > 5) this.stats.maxError = Math.max(this.stats.maxError, err);
    if (err > 0.02) this.stats.corrections++;
    if (err > SNAP) this.offset = { x: 0, y: 0, z: 0 };
    else {
      this.offset.x += dx;
      this.offset.y += dy;
      this.offset.z += dz;
    }
    if (Math.abs(shortestAngle(facing, me.facing)) < 0.3) me.facing = facing;
  }

  predict(cmd, emit) {
    const { me } = this;
    stepPlayer(me, cmd, SIM_DT, emit, (i) => this.flags.has(i));
    if (!inDungeon(me.pos.x)) for (const n of this.npcs) pushOutOfNpc(n.pos, me.pos, P.radius);
  }

  // ---------------- Un paso de 1/60 s ----------------

  update(dt, cmd) {
    this.steps++;
    if (!this.me || !this.started || this.buffer.length === 0) return;

    // órdenes propias: predecir, guardar y enviar
    if (this.connection.state === 'dentro' && this.pending.length < MAX_PENDING) {
      const seq = this.seq++;
      const wire = encodeCmd(seq, cmd ?? NO_CMD);
      const clean = decodeCmd(wire);
      this.pending.push({ seq, wire, cmd: clean });
      const { me } = this;
      this.predict(clean, (t) => this.events.push({ t, p: me.id, x: me.pos.x, y: me.pos.y, z: me.pos.z }));
      if (this.steps % SEND_EVERY === 0) this.connection.send({ k: 'in', c: this.pending.slice(0, RESEND).map((p) => p.wire) });
    }
    const k = Math.exp(-dt * 10);
    this.offset.x *= k;
    this.offset.y *= k;
    this.offset.z *= k;

    // reloj de lo que se muestra: avanza a ritmo constante, con pequeños ajustes
    const wanted = this.buffer.at(-1).t - this.delay;
    if (this.view === null || Math.abs(wanted - this.view) > 45) this.view = wanted;
    else this.view += 1 + Math.max(-0.12, Math.min(0.12, (wanted - this.view) * 0.02));
    this.interpolate();
  }

  interpolate() {
    const { buffer, view } = this;
    let i = buffer.length - 1;
    while (i > 0 && buffer[i].t > view) i--;
    if (i === buffer.length - 1 && i > 0 && view > buffer[i].t) i--; // no ha llegado la siguiente
    const a = buffer[i];
    const b = buffer[i + 1] ?? a;
    const t = b === a ? 0 : Math.max(0, Math.min(1 + AHEAD / (b.t - a.t), (view - a.t) / (b.t - a.t)));
    const names = new Map(this.members.map((m) => [m.id, m]));

    // se conserva el mismo objeto de un fotograma a otro para que el dibujo lo siga
    const blend = (from, to, keep) => {
      const out = new Map();
      for (const [id, q] of to) {
        const p = from.get(id) ?? q;
        const o = keep.get(id) ?? {};
        Object.assign(o, t > 0.5 ? q : p);
        const far = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) > 8; // un viaje, no un paso
        o.pos = far ? { ...q.pos } : { x: lerp(p.pos.x, q.pos.x, t), y: lerp(p.pos.y, q.pos.y, t), z: lerp(p.pos.z, q.pos.z, t) };
        if (p.facing !== undefined) o.facing = p.facing + shortestAngle(p.facing, q.facing) * t;
        out.set(id, o);
      }
      return out;
    };
    this.playerMap = blend(a.players, b.players, this.playerMap ?? new Map());
    for (const [id, p] of this.playerMap) {
      p.name = names.get(id)?.name ?? '';
      p.look = names.get(id)?.look ?? 0;
    }
    this.players = new Map(this.playerMap);
    this.players.set(this.id, this.me);
    this.enemyMap = blend(a.enemies, b.enemies, this.enemyMap ?? new Map());
    this.enemies = [...this.enemyMap.values()];
    this.shotMap = blend(a.shots, b.shots, this.shotMap ?? new Map());
    this.shots = [...this.shotMap.values()];
    if (a.n) {
      const next = new Map((b.n ?? []).map(([j, ...q]) => [j, q]));
      for (const [j, ...p] of a.n) { // solo vienen los que están cerca
        const n = this.npcs[j];
        const q = next.get(j) ?? p;
        n.pos = { x: lerp(p[0], q[0], t), y: lerp(p[1], q[1], t), z: lerp(p[2], q[2], t) };
        n.facing = p[3] + shortestAngle(p[3], q[3]) * t;
        n.speed = p[4];
        n.talking = p[5];
      }
    }
  }

  takeEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---------------- Acciones ----------------

  selectItem(i) {
    if (!this.flags.has(ITEMS[i])) return;
    this.me.item = i;
    this.connection.send({ k: 'item', i });
  }

  endTalk(cancel = false) { this.connection.send({ k: 'endTalk', ...(cancel && { cancel }) }); }
  call(aim) { this.connection.send({ k: 'call', aim }); } // avisar al grupo (sim/call.js)
  journey(id) { this.connection.send({ k: 'journey', id }); }
  rest(to) { this.connection.send({ k: 'rest', ...(to && { to }) }); }
  eat() { this.connection.send({ k: 'eat' }); }
  buy(id) { this.connection.send({ k: 'buy', id }); }
  respawn() {}            // en línea lo decide el servidor
  start() { this.connection.send({ k: 'start' }); }
  chooseLook(i) { this.connection.send({ k: 'look', i }); }
  close() { this.connection.leave(); }
}
