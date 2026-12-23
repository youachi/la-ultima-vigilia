// Reglas de los puzles del pozo de Poniente: válvulas, espejos y lente. Los datos están en
// poniente-data.js. Lo usan el servidor y el navegador (que en línea recibe el estado con decode).

import { PONIENTE as Q } from './poniente-data.js';
import { cryptAt, inDungeon, DUNGEON } from './dungeon-data.js';

const F = DUNGEON.floor;
const inside = (pos) => inDungeon(pos.x) && cryptAt(pos.z) === Q;

export class TideState {
  constructor() {
    this.closed = 0;                          // cuántas válvulas van bien cerradas
    this.mirrors = Q.mirrors.map((m) => m.turn);
    this.lens = { t: 0, angle: 0 };           // segundos de luz que quedan y hacia dónde va
  }

  apply(flags) {
    if (flags.has(Q.valvesFlag)) this.closed = Q.order.length;
    if (flags.has(Q.mirrorsFlag)) this.mirrors = [...Q.solution];
  }

  isClosed(valve) { return Q.order.indexOf(valve.waves) < this.closed; }

  encode() { return [this.closed, ...this.mirrors, Math.round(this.lens.t * 10), Math.round(this.lens.angle * 100)]; }
  decode(a) {
    if (!a) return;
    this.closed = a[0];
    this.mirrors = a.slice(1, 1 + Q.mirrors.length);
    this.lens = { t: a.at(-2) / 10, angle: a.at(-1) / 100 };
  }

  // Golpear la lente desde (x, z)
  strike(sim, x, z) {
    if (this.lens.t > 0) return false;
    this.lens = { t: Q.lens.time, angle: Math.atan2(Q.lens.x - x, Q.lens.z - z) };
    sim.emit({ t: 'lens', x: Q.lens.x, y: F + 1.4, z: Q.lens.z });
    return true;
  }

  // ¿Le da la luz de la lente a algo de radio r que está en pos?
  shines(pos, r) {
    if (this.lens.t <= 0) return false;
    const dx = pos.x - Q.lens.x;
    const dz = pos.z - Q.lens.z;
    const s = Math.sin(this.lens.angle);
    const c = Math.cos(this.lens.angle);
    return dx * s + dz * c > 0 && Math.abs(dx * c - dz * s) < r + Q.lens.width;
  }

  step(dt) { if (this.lens.t > 0) this.lens.t = Math.max(0, this.lens.t - dt); }
}

// Camino de la luz por la galería: { points, hit }. Se para en muros, columnas y espejos de frente
export function traceBeam(turns) {
  const room = Q.rooms.find((r) => r.id === 'galeria');
  let { x, z } = Q.lamp;
  let { x: dx, z: dz } = Q.lamp.dir;
  const points = [{ x, z }];
  for (let n = 0; n < 12; n++) {
    // lo primero que hay en esa dirección
    let best = { t: dx ? (dx > 0 ? room.x1 - 0.5 - x : x - room.x0 - 0.5) : dz > 0 ? room.z1 - 0.5 - z : z - room.z0 - 0.5 };
    const look = (o, r, kind, i) => {
      const t = (o.x - x) * dx + (o.z - z) * dz;
      if (t > 0.6 && t - r < best.t && Math.abs((o.x - x) * dz) + Math.abs((o.z - z) * dx) < Math.max(r, 0.2)) best = { t: t - r, kind, i };
    };
    Q.pillars.forEach((p) => look(p, p.r, 'muro'));
    look(Q.crystal, 0, 'cristal');
    Q.mirrors.forEach((m, i) => look(m, 0, 'espejo', i));
    x += dx * best.t;
    z += dz * best.t;
    points.push({ x, z });
    if (best.kind === 'cristal') return { points, hit: true };
    if (best.kind !== 'espejo') break;
    const a = (turns[best.i] * Math.PI) / 4;
    const [ux, uz] = [Math.cos(a), Math.sin(a)];
    const k = 2 * (dx * ux + dz * uz);
    const [nx, nz] = [Math.round(k * ux - dx), Math.round(k * uz - dz)];
    if (nx === -dx && nz === -dz) break; // de frente: vuelve por donde vino
    [dx, dz] = [nx, nz];
  }
  return { points, hit: false };
}

// Sólidos que no cambian
export function ponienteSolids() {
  const cyl = (o, r, h) => ({ kind: 'cyl', x: o.x, z: o.z, r, y0: F, y1: F + h });
  return [...Q.valves.map((v) => cyl(v, 0.45, 1.3)), cyl(Q.lamp, 0.5, 1.5), ...Q.mirrors.map((m) => cyl(m, 0.5, 1.9)), cyl(Q.crystal, 0.45, 1.5), cyl(Q.lens, 0.6, 1.7)];
}

export function ponienteInteraction(p, s) {
  if (!inside(p.pos)) return null;
  const near = (list, r) => {
    let best = -1;
    let bestD = r;
    list.forEach((o, i) => { const d = Math.hypot(o.x - p.pos.x, o.z - p.pos.z); if (d < bestD) { best = i; bestD = d; } });
    return best;
  };
  if (!s.flags.has(Q.valvesFlag)) {
    const i = near(Q.valves, 1.8);
    if (i >= 0 && !s.dungeon.tide.isClosed(Q.valves[i])) return { kind: 'valve', id: i, label: 'Cerrar la válvula' };
  }
  if (!s.flags.has(Q.mirrorsFlag)) {
    const i = near(Q.mirrors, 1.8);
    if (i >= 0) return { kind: 'mirror', id: i, label: 'Girar el espejo' };
  }
  return null;
}

// Hace lo que ofrecía ponienteInteraction. true = era cosa de aquí
export function doPoniente(sim, p, it) {
  const { tide } = sim.dungeon;
  if (it.kind === 'flooded') { sim.emit({ t: 'flooded', p: p.id }); return true; }
  if (it.kind === 'valve') {
    const v = Q.valves[it.id];
    const at = { x: v.x, y: F + 1, z: v.z };
    if (v.waves === Q.order[tide.closed]) {
      tide.closed++;
      sim.emit({ t: 'valve', p: p.id, n: tide.closed, ...at });
      if (tide.closed === Q.order.length && sim.setFlag(Q.valvesFlag)) {
        sim.emit({ t: 'tide', x: 2000, y: F, z: 138 });
        sim.emit({ t: 'open', id: 'mareas', x: 1990, y: F + 1, z: 138 });
      }
    } else {
      tide.closed = 0;
      sim.emit({ t: 'badvalve', p: p.id, ...at });
      // sube lo que hay debajo, sin amontonarse
      const alive = sim.enemies.filter((e) => e.guest && !e.dead && inside(e.pos)).length;
      for (let i = alive; i < 2; i++) {
        const e = sim.addEnemy('ahogado', 2000 + (i ? 4 : -4), 138);
        e.guest = true;
        sim.emit({ t: 'puff', x: e.pos.x, y: F, z: e.pos.z });
      }
    }
    return true;
  }
  if (it.kind === 'mirror') {
    tide.mirrors[it.id] = (tide.mirrors[it.id] + 1) % 4;
    sim.emit({ t: 'mirror', x: Q.mirrors[it.id].x, y: F + 1.4, z: Q.mirrors[it.id].z });
    if (traceBeam(tide.mirrors).hit && sim.setFlag(Q.mirrorsFlag)) {
      sim.emit({ t: 'open', id: 'honda', x: 2000, y: F + 1, z: 128 });
      sim.emit({ t: 'gleam', x: Q.crystal.x, y: F + 1.4, z: Q.crystal.z });
    }
    return true;
  }
  return false;
}

// La espada y las flechas también mueven cosas aquí
export function swordPoniente(sim, p, reach) {
  if (inside(p.pos) && !p.hitThisSwing.has('lente') && reach(Q.lens.x, Q.lens.z, 0.6)) {
    p.hitThisSwing.add('lente');
    sim.dungeon.tide.strike(sim, p.pos.x, p.pos.z);
  }
}
export function arrowPoniente(sim, pos, v) {
  if (!inside(pos) || Math.hypot(pos.x - Q.lens.x, pos.z - Q.lens.z) > 0.8 || pos.y > F + 2.1) return false;
  sim.dungeon.tide.strike(sim, Q.lens.x - v.x, Q.lens.z - v.z);
  return true;
}
