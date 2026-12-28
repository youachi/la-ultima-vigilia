// Habitantes, sin dibujo: van de un sitio a otro según la hora, pasean un poco (o se quedan quietos)
// y miran a quien se acerca.
// Sus frases y su aspecto están en npcs-data.js.

import { moveBody } from './physics.js';
import { shortestAngle } from './player.js';
import { HOUSES } from './village-data.js';

const LOOK_AT_DISTANCE = 5; // a esta distancia se giran para mirarte
const SEEN = 120;           // más lejos no los ve nadie: no hace falta que anden
const WELL = { x: 0, z: 30, r: 1.9 }; // el pozo de la plaza: hay que rodearlo
const REST = 14;            // segundos que descansa un caminante en cada punta
const IDLE_CHECK = 12;      // quieto, su sitio solo se repasa uno de cada tantos pasos
const HURRY = 1.9;         // cuánto más deprisa van a esconderse, o a ponerse a cubierto
const ROOM = 0.95;          // a menos de esto de otro vecino, el que va detrás afloja y los que se cruzan se apartan
const SHOVED = 0.2;         // segundos empujándole antes de que ceda el paso...
const YIELD = 0.9;          // ...y lo que sigue apartándose desde el último empujón
const STUCK = 2.5;          // segundos sin avanzar antes de saltarse un punto del camino

// ¿Está en una casa o en su puerta? Ahí no hay sitio para apartarse a un lado
const cramped = ({ x, z }) => HOUSES.some((h) => Math.abs(x - h.x) < h.w / 2 + 0.9 && Math.abs(z - h.z) < h.d / 2 + 0.9);

// Fila del día que toca a esa hora (antes de la primera, la última del día anterior). Si llueve, su sitio a cubierto
export function spotAt(def, hours, rain = false) {
  const row = def.day.findLast((d) => hours >= d.from) ?? def.day.at(-1);
  return (rain && row.wet) || row;
}
// Adónde va si hay peligro: a su puesto si lo tiene (el herrero) o a casa, donde acaba el día
export const refuge = (def) => def.alarm ?? def.day.at(-1);

// Puntos por los que ir de un sitio a otro: se vuelve hacia la plaza y se sale hacia el nuevo, sin
// repetir el trozo que comparten. Cada punto lleva en "via" por dónde se vuelve a la plaza desde el tramo que acaba en él:
// si cambia de idea a medio camino, vuelve por donde se puede andar y no a través de una casa
export function routeBetween(a, b) {
  const back = [...a.via];
  const out = [...b.via, b.at];
  const keep = a.midway ? 1 : 0; // a medio tramo, lo único seguro es volver al último punto
  while (back.length > keep && out.length > 1 && back[0][0] === out[0][0] && back[0][1] === out[0][1]) { back.shift(); out.shift(); }
  const shared = a.via.length - back.length;
  const ways = [...back.map((_, i) => a.via.slice(0, shared + i + 1)).reverse(), ...out.map((_, i) => (i ? b.via.slice(0, shared + i) : a.via.slice(0, shared + 1)))];
  const points = [...back.reverse(), ...out];
  const route = [];
  let from = a.at;
  for (const [i, p] of points.entries()) {
    const via = ways[i];
    const dx = p[0] - from[0];
    const dz = p[1] - from[1];
    const len = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(len, ((WELL.x - from[0]) * dx + (WELL.z - from[1]) * dz) / len));
    const cx = from[0] + (dx / len) * t - WELL.x;
    const cz = from[1] + (dz / len) * t - WELL.z;
    if (Math.hypot(cx, cz) < WELL.r && t > 0 && t < len) {
      const s = cx * -dz + cz * dx >= 0 ? 1 : -1; // por el lado que pilla más cerca
      route.push({ x: WELL.x + (-dz / len) * s * 2.6, z: WELL.z + (dx / len) * s * 2.6, via });
    }
    route.push({ x: p[0], z: p[1], via });
    from = p;
  }
  return route;
}

export class NpcState {
  constructor(phys, def) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.phys = phys;
    this.home = { x: def.x, z: def.z };
    this.body = {
      pos: { x: def.x, y: phys.standAt(def.x, def.z), z: def.z },
      vy: 0, radius: 0.32, height: 1.7, onGround: true, swimming: false,
    };
    this.facing = Math.random() * Math.PI * 2;
    this.spot = null;     // fila de su día en la que está (o hacia la que va)
    this.route = [];      // puntos que le quedan para llegar
    this.trail = [];      // puntos por los que ya ha pasado: por ahí retrocede para dejar pasar
    this.shoveT = 0;      // cuánto lleva alguien empujándole
    this.yieldT = 0;      // lo que le queda de estar cediendo el paso
    this.aside = 0;       // hacia qué lado se aparta (1 o -1), si hay sitio
    this.stuckT = 0;
    this.idle = 0;        // pasos que lleva quieto
    this.pause = 4;       // caminantes: lo que descansa antes de dar la vuelta (spot.path)
    this.back = false;    // ...y si ahora le toca volver
    this.target = null;   // punto al que camina paseando
    this.waitT = Math.random() * 3;
    this.speed = 0;
    this.talking = 0;     // con cuántos jugadores está hablando
    this.chatting = false; // está en una charla con otros vecinos (gossip.js)...
    this.speaking = false; // ...y es quien habla
    this.alarm = false;    // hay enemigos en la aldea (raid.js)
    this.vigil = null;     // su sitio junto a las velas, si las están velando (vigil.js)
    this.hurry = false;    // va con prisa
  }

  get pos() { return this.body.pos; }

  turnTowards(angle, dt, rate = 6) {
    this.facing += shortestAngle(this.facing, angle) * (1 - Math.exp(-dt * rate));
  }

  // Aparece ya en su sitio
  settle() {
    const [x, z] = this.spot.at;
    Object.assign(this.pos, { x, y: this.phys.standAt(x, z), z });
    if (this.spot.face !== undefined) this.facing = this.spot.face;
    this.home = { x, z };
    this.route = [];
    this.back = false;
    this.target = null;
  }

  // ¿Le está empujando ese jugador? Pasa cuando los dos quieren cruzar la misma puerta
  shovedBy(p, dist) {
    const { mx = 0, mz = 0 } = p.lastCmd ?? {};
    return dist < 0.8 && Math.abs(p.pos.y - this.pos.y) < 1.5 && mx * (this.pos.x - p.pos.x) + mz * (this.pos.z - p.pos.z) > 0.3 * dist;
  }

  // Cede el paso: en una casa o en su puerta vuelve por donde venía; fuera se hace a un lado.
  // Devuelve hacia dónde anda, o null si no tiene que apartarse
  giveWay(dt, p, dist) {
    const shoved = this.shovedBy(p, dist);
    this.shoveT = shoved ? this.shoveT + dt : 0;
    if (this.shoveT > SHOVED) this.yieldT = YIELD;
    if (this.yieldT <= 0) return null;
    this.yieldT -= dt;
    const { via } = this.route[0]; // si cambia el tiempo mientras se aparta, se vuelve por donde ha desandado (ver routeBetween)
    const mark = ({ x, z }) => this.route.unshift({ x, z, via: via && [...via, [x, z]] });
    const away = { x: this.pos.x - p.pos.x, z: this.pos.z - p.pos.z };
    this.turnTowards(Math.atan2(away.x, away.z), dt, 8);
    let dx;
    let dz;
    if (cramped(this.pos)) {
      this.aside = 0;
      const back = this.trail.at(-1);
      [dx, dz] = back ? [back.x - this.pos.x, back.z - this.pos.z] : [away.x, away.z];
      if (back && Math.hypot(dx, dz) < 0.25) { mark(this.trail.pop()); return [0, 0]; }
    } else {
      const { mx = 0, mz = 0 } = p.lastCmd ?? {};
      if (!this.aside) {
        this.aside = mx * away.z - mz * away.x > 0 ? 1 : -1;
        mark(this.pos); // luego sigue desde aquí
      }
      if (dist > 1.3) return [0, 0];
      [dx, dz] = mx || mz ? [-mz * this.aside, mx * this.aside] : [away.x, away.z];
    }
    const d = Math.hypot(dx, dz) || 1;
    const speed = (this.def.speed ?? 1.4) * HURRY;
    return [(dx / d) * speed, (dz / d) * speed];
  }

  // Un caminante emprende el camino, o la vuelta
  stroll(dt) {
    this.pause -= dt;
    if (this.pause > 0) return;
    const { path } = this.spot;
    this.route = (this.back ? [...path].reverse() : path).slice(1).map(([x, z]) => ({ x, z }));
    this.back = !this.back;
    this.pause = REST;
    this.trail = [{ x: this.pos.x, z: this.pos.z }];
  }

  // Lo mismo sin que nadie mire: avanza en línea recta, sin chocar con nada
  strollUnseen(dt) {
    let far = (this.def.speed ?? 1.4) * dt;
    while (far > 0 && this.route.length) {
      const [p] = this.route;
      const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      if (d <= far) { Object.assign(this.pos, { x: p.x, z: p.z }); this.route.shift(); } else {
        this.pos.x += ((p.x - this.pos.x) / d) * far;
        this.pos.z += ((p.z - this.pos.z) / d) * far;
      }
      far -= d;
    }
    this.pos.y = this.phys.standAt(this.pos.x, this.pos.z);
  }

  // De donde esté en su camino, de vuelta al principio
  wayBack(path) {
    let near = 0;
    path.forEach(([x, z], i) => { if (Math.hypot(x - this.pos.x, z - this.pos.z) < Math.hypot(path[near][0] - this.pos.x, path[near][1] - this.pos.z)) near = i; });
    return path.slice(0, near + 1).reverse().map(([x, z]) => ({ x, z }));
  }

  // others: los demás vecinos, para no andar unos por dentro de otros
  update(dt, players, hours, rain = false, others = []) {
    let near = null;
    let dist = Infinity;
    this.talking = 0;
    for (const p of players.values()) {
      if (p.away) continue;
      if (p.talkingTo === this.id) this.talking++;
      const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      if (d < dist) { dist = d; near = p; }
    }
    const spot = this.alarm ? refuge(this.def) : this.vigil ?? spotAt(this.def, hours, rain);
    this.hurry = this.alarm || (rain && !spot.from && !this.vigil);
    if (spot !== this.spot) {
      const first = !this.spot;
      const from = this.spot;
      const [next] = this.route;
      if (!first && from.path && !next?.via) this.route = [...this.wayBack(from.path), ...routeBetween(from, spot)];
      else if (!first && next && !next.via) { // un caminante que aún volvía a casa: acaba de llegar al principio de su camino
        const rest = this.route.filter((p) => !p.via);
        const { x, z } = rest.at(-1);
        this.route = [...rest, ...routeBetween({ at: [x, z], via: [] }, spot)];
      } else if (!first) this.route = routeBetween({ at: [this.pos.x, this.pos.z], via: next?.via ?? from.via, midway: !!next }, spot);
      this.spot = spot;
      this.trail = [{ x: this.pos.x, z: this.pos.z }];
      this.yieldT = 0;
      this.home = { x: spot.at[0], z: spot.at[1] };
      this.target = null;
      if (first) this.settle();
    }
    if (dist > SEEN) {
      if (spot.path) { // un caminante sigue su camino aunque nadie lo vea
        if (!this.route.length) this.stroll(dt); else this.strollUnseen(dt);
      } else if (this.route.length) this.settle();
      this.speed = 0;
      return;
    }
    if (spot.path && !this.route.length && !this.talking) this.stroll(dt);
    let vx = 0;
    let vz = 0;

    const way = this.route.length && !this.talking && near ? this.giveWay(dt, near, dist) : null;
    if (!way) this.aside = 0;
    if (way) [vx, vz] = way;
    else if (this.route.length && !this.talking && (dist > 1.3 || this.vigil)) {
      [vx, vz] = this.walkRoute(dt, others);
    } else if (this.talking || (dist < LOOK_AT_DISTANCE && !this.chatting)) {
      this.turnTowards(Math.atan2(-(near.pos.x - this.pos.x), -(near.pos.z - this.pos.z)), dt);
      this.target = null;
    } else if (this.spot.wander > 0) {
      if (!this.target) {
        this.waitT -= dt;
        if (this.waitT <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * this.spot.wander;
          this.target = { x: this.home.x + Math.cos(a) * r, z: this.home.z + Math.sin(a) * r };
        }
      } else {
        const dx = this.target.x - this.pos.x;
        const dz = this.target.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.3) {
          this.target = null;
          this.waitT = 1.5 + Math.random() * 3;
        } else {
          const speed = this.def.speed ?? 1.3;
          vx = (dx / d) * speed;
          vz = (dz / d) * speed;
          this.turnTowards(Math.atan2(-vx, -vz), dt, 8);
        }
      }
    } else if (this.spot.face !== undefined) this.turnTowards(this.spot.face, dt, 3);

    // Quieto y en el suelo no hay nada que calcular; de vez en cuando se comprueba que siga bien puesto
    this.idle = vx || vz ? 0 : this.idle + 1;
    if (this.idle % IDLE_CHECK && this.body.onGround) { this.speed = 0; return; }

    const bx = this.pos.x;
    const bz = this.pos.z;
    moveBody(this.phys, this.body, vx * dt, vz * dt, dt, { avoidWater: true, slides: false });
    const moved = Math.hypot(this.pos.x - bx, this.pos.z - bz);
    if (this.target && moved < Math.hypot(vx, vz) * dt * 0.3) {
      this.target = null; // atascado (con el pozo, una casa...): elige otro sitio
      this.waitT = 0.5;
    }
    this.speed = moved / dt;
    if (this.route.length && (vx || vz) && !way) {
      this.stuckT = moved < dt * 0.3 ? this.stuckT + dt : 0;
      if (this.stuckT > STUCK) { // algo le corta el paso: sigue desde el punto siguiente
        const { x, z } = this.route.shift();
        this.trail.push({ x, z });
        Object.assign(this.pos, { x, y: this.phys.standAt(x, z), z });
        this.stuckT = 0;
      }
    }
  }

  walkRoute(dt, others) {
    const p = this.route[0];
    const dx = p.x - this.pos.x;
    const dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.25) { this.trail.push(this.route.shift()); return [0, 0]; }
    let speed = (this.def.speed ?? 1.4) * (this.hurry ? HURRY : 1);
    this.turnTowards(Math.atan2(-dx, -dz), dt, 8);
    const ux = dx / d;
    const uz = dz / d;
    let aside = 0;
    for (const o of others) {
      if (o === this) continue;
      const ox = o.pos.x - this.pos.x;
      const oz = o.pos.z - this.pos.z;
      if (Math.abs(ox) > ROOM || Math.abs(oz) > ROOM || Math.hypot(ox, oz) > ROOM) continue;
      const ahead = ox * ux + oz * uz;
      if (ahead < 0 || (ahead < 0.02 && o.id < this.id)) continue; // ya lo ha pasado; si van a la par, cede uno
      if (o.route.length && -Math.sin(o.facing) * ux - Math.cos(o.facing) * uz > 0.3) speed = Math.min(speed, 0.45); // va delante, hacia el mismo sitio
      else if (d > ROOM) aside = 0.75; // de frente o parado: cada uno por su derecha
    }
    return [(ux - uz * aside) * speed, (uz + ux * aside) * speed];
  }
}

// Empuja a un jugador fuera de un habitante (para que no lo atraviese)
export function pushOutOfNpc(npcPos, pos, radius) {
  const dx = pos.x - npcPos.x;
  const dz = pos.z - npcPos.z;
  const d = Math.hypot(dx, dz);
  const min = radius + 0.32;
  if (d >= min || Math.abs(pos.y - npcPos.y) > 1.5) return;
  const nx = d > 1e-6 ? dx / d : 1;
  const nz = d > 1e-6 ? dz / d : 0;
  pos.x = npcPos.x + nx * min;
  pos.z = npcPos.z + nz * min;
}
