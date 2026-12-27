// Un robot que sabe jugar la historia entera usando SOLO órdenes de jugador (andar, espada,
// voltereta, arco, bombas, E). No toca nada por dentro: si él puede terminarla, se puede terminar.
//
// Funciona con cualquier partida que tenga la forma de LocalSession o NetSession:
//   const bot = new Bot(session);
//   session.update(1/60, bot.think());
//
// Con varios robots, el de id más bajo resuelve los puzles y los demás le siguen y pelean.

import { BTN, ITEMS, shortestAngle } from '../../src/sim/player.js';
import { ARROW } from '../../src/sim/config.js';
import { DUNGEON as D, inDungeon, roomAt, cryptAt } from '../../src/sim/dungeon-data.js';
import { WORLD } from '../../src/sim/world-data.js';
import { mainStep } from '../../src/sim/quests-data.js';
import { interactionFor } from '../../src/sim/interactions.js';
import { houseAt, doorPoint } from '../../src/sim/village.js';
import { PONIENTE as Q } from '../../src/sim/poniente-data.js';

const F = D.floor;
const CELL = 0.5;
const X0 = 1968;
const Z0 = -82;
const NX = 128;
const NZ = 512; // llega hasta el final del pozo de Poniente
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Bot {
  constructor(session) {
    this.s = session;
    this.t = 0;
    this.path = [];
    this.pathGoal = null;
    this.pathT = 0;
    this.stuckT = 0;
    this.last = { x: 0, z: 0 };
    this.pressT = 0;
    this.side = 1;
    this.road = null;
  }

  // Una orden para este paso
  think() {
    const { s } = this;
    const { me } = s;
    this.t++;
    this.b = 0;
    this.go = null;
    this.aim = me.facing;
    this.pitch = 0;
    if (me.talkingTo) { // lee un par de segundos y sigue
      this.talkT = (this.talkT ?? 0) + 1;
      if (this.talkT > 60) { this.talkT = 0; s.endTalk(); }
      return this.command(0, 0);
    }
    if (!me.active) return this.command(0, 0);
    this.leader = Math.min(...[...s.players.values()].filter((p) => !p.away).map((p) => p.id)) === me.id;

    if (!this.helpFriend() && !this.fight()) {
      const step = mainStep(s);
      if (step) this.quest(step);
    }
    return this.move();
  }

  command(mx, mz) { return { mx, mz, aim: this.aim, pitch: this.pitch, b: this.b }; }

  // ---------------- Moverse ----------------

  move() {
    const { me } = this.s;
    if (!this.go) return this.command(0, 0);
    let { x, z } = this.go;
    if (inDungeon(me.pos.x) && !this.straight) ({ x, z } = this.nextPoint(this.go));
    this.straight = false;
    let dx = x - me.pos.x;
    let dz = z - me.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return this.command(0, 0);
    dx /= d;
    dz /= d;
    // el pozo de la plaza está en mitad del cruce de caminos: rodearlo
    const wx = WORLD.start.x - me.pos.x;
    const wz = 30 - me.pos.z;
    const wd = Math.hypot(wx, wz);
    if (wd < 2.6 && wx * dx + wz * dz > 0.2 * wd && d > 1.5) {
      const s = wx * dz - wz * dx > 0 ? 1 : -1;
      [dx, dz] = [(-wz / wd) * s * 0.95 - (wx / wd) * 0.3, (wx / wd) * s * 0.95 - (wz / wd) * 0.3];
    }
    // ¿atascado contra algo? saltar y rodearlo por un lado
    if (this.t % 30 === 0) {
      this.stuckT = dist(this.last, me.pos) < 0.5 && !this.allowStill ? this.stuckT + 1 : 0;
      this.last = { ...me.pos };
      if (this.stuckT === 4) this.side *= -1;
      if (this.stuckT > 8) this.stuckT = 0;
    }
    this.allowStill = false;
    if (this.stuckT > 0) {
      if (this.t % 25 === 0) this.b |= BTN.jump;
      if (this.stuckT > 1) [dx, dz] = [dx * 0.3 - dz * this.side, dz * 0.3 + dx * this.side];
    }
    if (!(this.b & BTN.lock)) this.aim = Math.atan2(-dx, -dz);
    if (this.run && me.stamina > 30 && !me.tired) this.b |= BTN.sprint;
    this.run = false;
    return this.command(dx, dz);
  }

  // Camino por la cripta (búsqueda en anchura sobre una cuadrícula de medio metro)
  free(i, j) {
    const pos = { x: X0 + i * CELL, y: F, z: Z0 + j * CELL };
    const { x, z } = pos;
    if (!roomAt(x, z)) return false;
    this.s.phys.pushOut(pos, 0.45, 1.8);
    return Math.hypot(pos.x - x, pos.z - z) < 0.02;
  }

  nextPoint(goal) {
    const { me } = this.s;
    this.pathT--;
    if (!this.pathGoal || dist(this.pathGoal, goal) > 0.6 || this.pathT <= 0) {
      this.pathGoal = { ...goal };
      this.pathT = 45;
      this.path = this.search(me.pos, goal);
    }
    while (this.path.length > 1 && dist(this.path[0], me.pos) < 0.55) this.path.shift();
    return this.path[0] ?? goal;
  }

  search(from, goal) {
    const id = (i, j) => j * NX + i;
    const cell = (p) => [Math.round((p.x - X0) / CELL), Math.round((p.z - Z0) / CELL)];
    const [si, sj] = cell(from);
    const [gi, gj] = cell(goal);
    const prev = new Map([[id(si, sj), -1]]);
    const queue = [[si, sj]];
    let best = [si, sj];
    let bestD = Infinity;
    for (let q = 0; q < queue.length; q++) {
      const [i, j] = queue[q];
      const d = Math.hypot(i - gi, j - gj);
      if (d < bestD) { bestD = d; best = [i, j]; }
      if (d < 1) break;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ni = i + a;
        const nj = j + b;
        if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ || prev.has(id(ni, nj)) || !this.free(ni, nj)) continue;
        if (a && b && (!this.free(i + a, j) || !this.free(i, j + b))) continue;
        prev.set(id(ni, nj), id(i, j));
        queue.push([ni, nj]);
      }
    }
    const out = [];
    for (let k = id(...best); k !== -1 && k !== undefined; k = prev.get(k)) out.unshift({ x: X0 + (k % NX) * CELL, z: Z0 + Math.floor(k / NX) * CELL });
    // solo las esquinas: menos puntos y camina más recto
    const corners = out.filter((p, i) => i === 0 || i === out.length - 1 || Math.abs((out[i + 1].x - p.x) - (p.x - out[i - 1].x)) + Math.abs((out[i + 1].z - p.z) - (p.z - out[i - 1].z)) > 0.01);
    corners.shift();
    if (bestD < 1.5 && this.free(gi, gj)) corners.push({ x: goal.x, z: goal.z });
    return corners;
  }

  // Por la isla: siguiendo los caminos (el más corto que lleve cerca del destino)
  travel(goal) {
    const { me } = this.s;
    // de una casa se sale por la puerta: primero ponerse delante, por dentro, y luego fuera
    const house = houseAt(me.pos.x, me.pos.z);
    const target = houseAt(goal.x, goal.z);
    if (target && target === house) { this.go = goal; this.road = null; return; }
    if (house && houseAt(goal.x, goal.z) !== house) {
      const sill = doorPoint(house, -0.7);
      const off = house.door === 'e' || house.door === 'w' ? me.pos.z - sill.z : me.pos.x - sill.x;
      this.go = Math.abs(off) < 0.35 ? doorPoint(house, 1.5) : sill;
      this.road = null;
      return;
    }
    // y se entra igual: primero ponerse delante, por fuera
    if (target) {
      const step = doorPoint(target, 1.5);
      const off = target.door === 'e' || target.door === 'w' ? me.pos.z - step.z : me.pos.x - step.x;
      if (dist(me.pos, step) < 2 && Math.abs(off) < 0.35) { this.go = doorPoint(target, -1.1); this.road = null; return; }
      goal = step;
      if (dist(me.pos, step) < 4) { this.go = step; this.road = null; return; }
    }
    // la ruta se calcula una vez por destino (y otra si algo nos ha llevado lejos, como revivir)
    const far = this.road && dist(this.road.points[0], me.pos) > 130; // el tramo más largo entre dos puntos mide unos 90 m
    if (!this.road || dist(this.road.goal, goal) > 1 || far) this.road = { goal, points: this.route(me.pos, goal) };
    const { points } = this.road;
    while (points.length > 1 && dist(points[0], me.pos) < 2.5) points.shift();
    this.go = points[0];
    this.run = true;
  }

  route(from, to) {
    // grafo con los puntos de todos los caminos
    const nodes = [];
    WORLD.roads.forEach((road, r) => road.forEach(([x, z], i) => nodes.push({ x, z, r, i })));
    const near = (p) => nodes.reduce((b, n) => (dist(n, p) < dist(b, p) ? n : b));
    const start = near(from);
    const end = near(to);
    const cost = new Map([[start, 0]]);
    const prev = new Map();
    const open = new Set([start]);
    while (open.size) {
      const n = [...open].reduce((b, o) => (cost.get(o) < cost.get(b) ? o : b));
      open.delete(n);
      if (n === end) break;
      for (const m of nodes) {
        const linked = (m.r === n.r && Math.abs(m.i - n.i) === 1) || (m.r !== n.r && dist(m, n) < 6);
        if (!linked) continue;
        const c = cost.get(n) + dist(m, n);
        if (c < (cost.get(m) ?? Infinity)) { cost.set(m, c); prev.set(m, n); open.add(m); }
      }
    }
    const out = [];
    for (let n = end; n; n = prev.get(n)) out.unshift({ x: n.x, z: n.z });
    out.push({ x: to.x, z: to.z });
    return out;
  }

  // ---------------- Ayudar y pelear ----------------

  helpFriend() {
    const { me, players } = this.s;
    for (const q of players.values()) {
      if (q.id === me.id || !(q.down > 0) || dist(q.pos, me.pos) > 40 || inDungeon(q.pos.x) !== inDungeon(me.pos.x)) continue;
      this.go = q.pos;
      if (dist(q.pos, me.pos) < 1.6) { this.go = null; this.b |= BTN.hold; }
      return true;
    }
    return false;
  }

  face(p) {
    const { me } = this.s;
    this.aim = Math.atan2(-(p.x - me.pos.x), -(p.z - me.pos.z));
    this.b |= BTN.lock;
  }

  swing() { if (this.t % 9 === 0) this.b |= BTN.attack; }

  fight() {
    const { s } = this;
    const { me } = s;
    const boss = s.enemies.find((e) => e.type === 'boss');
    const room = inDungeon(me.pos.x) ? roomAt(me.pos.x, me.pos.z)?.id : null;
    if (boss && room === 'tragaluz') return this.fightBoss(boss);
    const sira = room === 'celadora' && s.enemies.find((e) => e.type === 'sira');
    if (sira) return this.fightSira(sira);
    let e = null;
    for (const q of s.enemies) {
      if (q.type === 'boss' || q.type === 'sira' || Math.abs(q.pos.y - me.pos.y) > 3) continue;
      const d = dist(q.pos, me.pos);
      if (room ? roomAt(q.pos.x, q.pos.z)?.id !== room || d > 16 : d > 6) continue;
      if (!e || d < dist(e.pos, me.pos)) e = q;
    }
    if (!e) return false;
    const d = dist(e.pos, me.pos);
    this.face(e.pos);
    this.allowStill = d < 2.2;
    if (e.type === 'crab' && (e.mode === 'windup' || (e.mode === 'pinch' && e.modeT < 0.1)) && d < 2.6) {
      this.go = { x: me.pos.x * 2 - e.pos.x, z: me.pos.z * 2 - e.pos.z }; // atrás
      this.straight = true;
      if (!me.rolling && e.modeT > 0.2) this.b |= BTN.roll;
      return true;
    }
    if (d > 1.7) this.go = e.pos;
    if (d < 2.4) this.swing();
    return true;
  }

  choose(item) {
    const i = ITEMS.indexOf(item);
    if (this.s.me.item !== i) this.s.selectItem(i);
    return this.s.me.item === i;
  }

  // Dispara a un punto { x, y, z } (en altura absoluta)
  shoot(q) {
    const { me } = this.s;
    if (!this.choose('arco')) return;
    this.face(q);
    const flat = Math.max(0.5, dist(q, me.pos));
    const drop = 0.5 * ARROW.gravity * (flat / ARROW.speed) ** 2;
    this.pitch = Math.atan2(q.y - me.pos.y - 1.35 + drop, flat);
    if (me.arrows > 0 && this.t % 32 === 0) this.b |= BTN.use;
  }

  fightBoss(boss) {
    const { me } = this.s;
    const d = dist(boss.pos, me.pos);
    const away = () => {
      const a = Math.atan2(me.pos.x - boss.pos.x, me.pos.z - boss.pos.z);
      let x = me.pos.x + Math.sin(a) * 3;
      let z = me.pos.z + Math.cos(a) * 3;
      if (x < 1987 || x > 2013 || z < -78 || z > -52) { // contra la pared: rodear
        x = me.pos.x + Math.sin(a + 1.9) * 3;
        z = me.pos.z + Math.cos(a + 1.9) * 3;
      }
      return { x: Math.max(1985, Math.min(2015, x)), z: Math.max(-79, Math.min(-51.5, z)) };
    };
    this.face(boss.pos);
    this.straight = true;
    if (boss.mode === 'dazed') { // ¡ahora!
      this.allowStill = true;
      if (d > 2.6) { this.go = boss.pos; this.run = true; }
      if (d < 3.4) this.swing();
      return true;
    }
    if (boss.mode === 'sleep') { this.go = boss.pos; return true; }
    if (boss.phase === 1) {
      // aguantar cerca para que golpee, y salirse de la onda
      if (boss.mode === 'windup') { this.go = away(); this.run = true; if (boss.modeT > 0.45 && d < 5.2) this.b |= BTN.roll; } else if (d > 4) this.go = boss.pos;
      else if (d < 3) this.go = away();
      return true;
    }
    if (boss.phase === 2) {
      if (boss.mode === 'hover') this.shoot({ x: boss.pos.x, y: boss.pos.y + 1.2, z: boss.pos.z });
      // esquivar la niebla: moverse siempre de lado
      const a = Math.atan2(me.pos.x - boss.pos.x, me.pos.z - boss.pos.z) + 0.6;
      this.go = { x: Math.max(1987, Math.min(2013, boss.pos.x + Math.sin(a) * 8)), z: Math.max(-78, Math.min(-52, boss.pos.z + Math.cos(a) * 8)) };
      return true;
    }
    // fase 3: soltar una bomba a sus pies y apartarse; esquivar de lado la embestida
    if ((boss.mode === 'aim' && boss.modeT > 0.5) || boss.mode === 'charge') {
      const a = Math.atan2(me.pos.x - boss.pos.x, me.pos.z - boss.pos.z) + Math.PI / 2;
      this.go = { x: me.pos.x + Math.sin(a) * 3, z: me.pos.z + Math.cos(a) * 3 };
      if (d < 7 && !me.rolling) this.b |= BTN.roll;
      return true;
    }
    this.bombT = (this.bombT ?? 0) - 1;
    if (d < 5 && me.bombs > 0 && this.bombT <= 0 && this.choose('bombas')) { this.b |= BTN.use; this.bombT = 100; return true; }
    // mientras llega la siguiente bomba, quitarse de encima a las babosas
    const slime = this.s.enemies.find((e) => e.type === 'slime' && dist(e.pos, me.pos) < 2);
    if (slime) { this.face(slime.pos); this.swing(); this.allowStill = true; return true; }
    // con una bomba lista hay que esperarle cerca (se suelta a menos de 5 m); si no, lejos
    const ready = me.bombs > 0 && this.bombT <= 0;
    this.go = d < (ready ? 4 : 6) ? away() : boss.pos;
    return true;
  }

  // La Celadora: ponerse al otro lado de la lente, golpearla y, con la luz encima, atacar
  fightSira(boss) {
    const { me } = this.s;
    const { tide } = this.s.dungeon;
    const d = dist(boss.pos, me.pos);
    this.allowStill = true;
    if (boss.mode !== this.siraMode) { this.siraBefore = this.siraMode; this.siraMode = boss.mode; }
    if (boss.mode === 'dazed') {
      this.face(boss.pos);
      if (d > 2) { this.go = boss.pos; this.run = true; }
      if (d < 3) this.swing();
      return true;
    }
    if (boss.mode === 'windup' && d < 6.5) { // saltar para estar en el aire cuando llegue la onda
      const left = (this.siraBefore === 'slam' ? 0.75 : 0.95) - boss.modeT // el segundo golpe seguido avisa menos
        + (d / 5.5) * 0.4 - (this.s.delay ?? 0) / 60; // lo que tarda en llegar, y el retraso con que se ve
      if (left < 0.36 && left > 0.2) this.b |= BTN.jump;
      return true;
    }
    const near = this.s.enemies.find((e) => e.type === 'ahogado' && dist(e.pos, me.pos) < 2.6);
    if (near && d > 4) { this.face(near.pos); if (dist(near.pos, me.pos) > 1.6) this.go = near.pos; this.swing(); return true; }
    const L = Q.lens;
    const far = Math.max(0.1, dist(boss.pos, L));
    const spot = { x: L.x + ((L.x - boss.pos.x) / far) * 1.7, z: L.z + ((L.z - boss.pos.z) / far) * 1.7 };
    if (dist(spot, me.pos) > 0.45) { this.go = spot; this.run = dist(spot, me.pos) > 3; return true; }
    this.face(L);
    if (tide.lens.t <= 0 && (boss.mode === 'hover' || boss.mode === 'aim')) this.swing();
    return true;
  }

  // ---------------- La historia ----------------

  // Va hasta p y pulsa E cuando el juego ofrece hacer algo de ese tipo
  use(kind, p) {
    const { s } = this;
    const it = interactionFor(s.me, s);
    if (it?.kind === kind && (p.id === undefined || it.id === p.id)) { // si lleva id, tiene que ser ese y no el de al lado
      this.allowStill = true;
      if (this.t % 30 === 0) this.b |= BTN.interact;
      return;
    }
    if (inDungeon(s.me.pos.x)) this.go = p; else this.travel(p);
  }

  // Dónde está ahora ese habitante (cambia de sitio según la hora)
  villager(id) { const { pos } = this.s.npcs.find((n) => n.id === id); return { id, x: pos.x, z: pos.z }; }

  quest(step) {
    const { s } = this;
    const { me } = s;
    const done = step.done;
    const inside = inDungeon(me.pos.x);
    if (done.talked) { this.use('talk', this.villager(done.talked)); return; }
    // salir de donde esté si lo siguiente está fuera o en la otra cripta
    const here = inside ? cryptAt(me.pos.z) : null;
    const second = s.flags.has('visto:Faro de Poniente') && done.flag !== 'poniente';
    const light = WORLD.lighthouses.find((L) => L.flag === done.flag);
    const outside = light || done.flag === 'dicho:poniente' || done.flag === 'visto:Faro de Poniente';
    const crypt = outside ? null : D.crypts[second ? 1 : 0];
    if (here && here !== crypt) { this.use('exit', s.flags.has(here.ember) ? here.boss : here.exit); return; }
    if (light) { this.use('light', { x: light.x, z: light.z + light.r + 1 }); return; }
    if (done.flag === 'dicho:poniente') { this.use('talk', this.villager('mirta')); return; }
    if (outside) { this.travel(step.at); return; }
    if (!inside) { this.use('enter', crypt.entrance); return; }
    const chest = (i) => this.use('chest', { x: D.chests[i].x, z: D.chests[i].z });
    const door = (id) => { const { x, z } = D.doors.find((q) => q.id === id); this.use('door', { x, z }); };
    switch (done.flag) {
      case 'limpio:nido': this.go = { x: 1980, z: -20 }; break;
      case 'llave': chest(0); break;
      case 'abierta:cerradura': door('cerradura'); break;
      case 'abierta:bloques': this.solveBlocks(); break;
      case 'arco': chest(1); break;
      case 'abierta:ojo':
        this.go = { x: 2018, z: -43 };
        if (dist(this.go, me.pos) < 1.2) { this.go = null; this.shoot({ ...D.eye, y: F + D.eye.y }); }
        break;
      case 'abierta:llamas': this.lightTorches(); break;
      case 'bombas': chest(2); break;
      case 'rota:grieta': {
        const p = { x: 1978.8, z: -40 };
        const bomb = s.shots.some((q) => q.kind === 'bomb');
        if (bomb) this.go = { x: 1986, z: -40 };
        else if (dist(p, me.pos) > 0.8) this.go = p;
        else if (this.choose('bombas') && this.t % 30 === 0) { this.aim = Math.PI / 2; this.b |= BTN.use; }
        break;
      }
      case 'llave-grande': chest(3); break;
      case 'jefe-vencido':
        if (!s.flags.has('abierta:jefe')) door('jefe'); else this.go = { x: 2000, z: -55 };
        break;
      case 'luz': this.go = { x: D.boss.x, z: D.boss.z }; break;
      // ---- pozo de Poniente ----
      case Q.valvesFlag: {
        if (!this.leader) { this.go = { x: 2000, z: 140 }; break; }
        const id = Q.valves.findIndex((v) => v.waves === Q.order[s.dungeon.tide.closed]);
        this.use('valve', { ...Q.valves[id], id });
        break;
      }
      case 'limpio:cisterna': this.go = { x: 1980, z: 138 }; break;
      case 'llave-pozo': this.use('chest', { x: Q.chests[0].x, z: Q.chests[0].z }); break;
      case 'abierta:galeria': door('p-galeria'); break;
      case Q.mirrorsFlag: {
        if (!this.leader) { this.go = { x: 2013, z: 138 }; break; }
        const i = s.dungeon.tide.mirrors.findIndex((t, k) => t !== Q.solution[k]);
        if (i >= 0) this.use('mirror', { ...Q.mirrors[i], id: i });
        break;
      }
      case 'jefa-vencida': this.go = { x: 2000, z: 122 }; break;
      case 'luz2': this.go = { x: Q.boss.x, z: Q.boss.z }; break;
    }
  }

  // Empuja cada bloque: primero en X hasta la columna de su placa y luego en Z
  solveBlocks() {
    const { s } = this;
    const { me } = s;
    if (!this.leader) { this.go = { x: 2013, z: -13 }; return; }
    for (let i = 0; i < 2; i++) {
      const b = s.dungeon.blocks[i];
      const plate = D.plates[i];
      const dx = plate.x - b.x;
      const dz = plate.z - b.z;
      if (Math.abs(dx) < 0.3 && Math.abs(dz) < 0.3) continue;
      const alongX = Math.abs(dx) > 0.3;
      const dir = Math.sign(alongX ? dx : dz);
      const stand = alongX ? { x: b.x - dir * 1.5, z: b.z } : { x: b.x, z: b.z - dir * 1.5 };
      const off = alongX ? Math.abs(me.pos.z - b.z) : Math.abs(me.pos.x - b.x);
      const behind = (alongX ? b.x - me.pos.x : b.z - me.pos.z) * dir;
      if (off < 0.3 && behind > 0.9 && behind < 1.9) {
        this.go = alongX ? { x: b.x, z: me.pos.z } : { x: me.pos.x, z: b.z }; // empujar
        this.straight = true;
        this.allowStill = true;
      } else this.go = stand;
      return;
    }
  }

  // Se pone en línea con el brasero y cada antorcha apagada
  lightTorches() {
    const { s } = this;
    const i = s.dungeon.lit.findIndex((on) => !on);
    if (i < 0) return;
    if (!this.leader) { this.go = { x: 2006, z: -40 }; return; }
    const t = D.torches[i];
    const B = D.brazier;
    const len = Math.hypot(t.x - B.x, t.z - B.z);
    const p = { x: B.x - ((t.x - B.x) / len) * 3.5, z: B.z - ((t.z - B.z) / len) * 3.5 };
    if (dist(p, s.me.pos) > 0.2) { this.go = p; this.straight = dist(p, s.me.pos) < 1; return; }
    this.shoot({ x: t.x, y: F + 1.65, z: t.z });
  }
}

export const angleBetween = shortestAngle;
