// Los animales, sin dibujo: pastan, huyen, embisten, se dejan acariciar y se pueden cazar. Los datos: wildlife-data.js
//
//   pasta    quieto, comiendo          anda    va a otro sitio de su terreno       echado   durmiendo o a cubierto
//   alerta   te ha notado y te mira    huye    corre lejos de ti                    viene    se acerca: se ha fiado
//   quieto   le están acariciando      sigue   el perro, detrás de quien lo acarició
//   rasca    el jabalí avisa           embiste ...y va recto                        cae      muerto; al momento desaparece
//
// Acercarse a uno del monte: corriendo te nota de lejos; andando, de más cerca; lloviendo, menos. Si te quedas quieta un
// rato se fía y viene él. Los que no tienen a nadie cerca duermen (no cuestan nada) y a los que faltan se les repone
// cuando no mira nadie. No se guardan en la partida: solo las caricias y cuántos se han cazado.
// En línea lo lleva el servidor; el navegador recibe una copia de los que tiene cerca.

import { ANIMALS, HEADS, petFlag } from './wildlife-data.js';
import { moveBody, safeSpot } from './physics.js';
import { terrainHeight } from './terrain.js';
import { shortestAngle } from './player.js';
import { inDungeon } from './dungeon-data.js';
import { GOATS } from './flock.js';

export const WILDLIFE_VIEW = 95; // más lejos ni se mandan ni se dibujan
const AWAKE = 105;
const LOOK_EVERY = 6;      // pasos entre dos miradas alrededor
const RESPAWN = 240;       // segundos hasta que vuelve uno cazado...
const RESPAWN_CLEAR = 70;  // ...si no hay nadie a esta distancia
const FALLEN = 5;          // segundos que se ve caído
const PET_REACH = 1.5;     // más su radio
const PET_TIME = 2.6;
const TRUST_NEAR = 14;     // metros a los que se fijan en quien está quieto
const FOLLOW = 100;        // segundos que te sigue un perro
const LOST = 45;           // si te alejas más, se vuelve
const FLOAT = 0.1;         // lo que se hunde un pato
export const MODES = ['pasta', 'anda', 'echado', 'alerta', 'huye', 'viene', 'quieto', 'sigue', 'rasca', 'embiste', 'cae'];
const BUSY = new Set(['huye', 'rasca', 'embiste', 'cae']);

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const deep = (x, z) => terrainHeight(x, z) < -0.7;
const angleTo = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

class Animal {
  constructor(head, id) {
    this.id = id;
    this.head = head;
    this.type = head.type;
    this.kind = ANIMALS[head.type];
    this.pos = { x: head.x, y: 0, z: head.z };
    this.facing = (id * 2.4) % (Math.PI * 2);
    this.mode = 'pasta';
    this.speed = 0;
    this.shown = false;  // hay alguien cerca
    this.placed = false; // ya se le ha buscado un sitio libre
    this.reset();
  }

  reset() {
    this.hp = this.kind.hp;
    this.mode = 'pasta';
    this.t = Math.random() * 6; // lo que le queda en este modo
    this.speed = 0;
    this.trust = 0;
    this.goal = null;
    this.after = null;          // a quién sigue, o a quién embiste
    this.goneT = 0;
    this.stuck = 0;
    this.swungAt = null;
    this.alarm = null;          // a quién mira
    this.away = 0;              // hacia dónde huye
    this.sneaking = 0;
  }

  get dead() { return this.mode === 'cae' || this.goneT > 0; }
}

export class WildlifeState {
  // phys: en el navegador, en línea, no hace falta
  constructor(phys = null) {
    this.phys = phys;
    this.list = HEADS.map((h, i) => new Animal(h, i));
    this.tick = 0;
  }

  // ---------------- Cada paso ----------------

  step(dt, sim) {
    this.tick++;
    const look = this.tick % 30 === 1;
    for (const a of this.list) {
      if (look) this.lookAround(a, sim);
      if (a.shown) this.live(dt, sim, a);
    }
  }

  // ¿Hay alguien cerca? Los demás duermen, y los que faltan vuelven
  lookAround(a, sim) {
    let near = Infinity;
    for (const p of sim.players.values()) if (!p.away) near = Math.min(near, flat(p.pos, a.pos));
    if (a.goneT > 0) {
      a.goneT -= 0.5;
      if (a.goneT <= 0) {
        if (sim.playerNear(a.head.x, a.head.z, RESPAWN_CLEAR)) a.goneT = 5;
        else this.settle(a);
      }
      a.shown = false;
      return;
    }
    const awake = near < AWAKE;
    if (awake && !a.placed) this.settle(a);
    if (!awake && a.shown && a.mode !== 'pasta') this.settle(a); // ya no lo ve nadie: vuelve a lo suyo
    a.shown = awake;
  }

  // Aparece en su sitio
  settle(a) {
    a.reset();
    const { x, z } = a.head;
    const at = a.kind.swims || a.head.pen ? { x, z } : safeSpot(this.phys, x, z, 12) ?? { x, z };
    Object.assign(a.pos, at, { y: a.kind.swims ? -FLOAT : this.phys.standAt(at.x, at.z) });
    a.home = { x: at.x, z: at.z };
    a.placed = true;
    a.body = { pos: a.pos, vy: 0, radius: a.kind.radius, height: a.kind.height, onGround: true, swimming: false };
  }

  live(dt, sim, a) {
    a.t -= dt;
    if (a.mode === 'cae') {
      a.speed = 0;
      if (a.t <= 0) { a.goneT = RESPAWN; a.shown = false; }
      return;
    }
    if ((this.tick + a.id) % LOOK_EVERY === 0) this.notice(dt * LOOK_EVERY, sim, a);
    const v = this[a.mode](dt, sim, a) ?? 0; // cada modo dice a qué velocidad va hacia donde mira
    this.move(dt, a, v);
    if (a.sneaking) { a.speed = a.sneaking; a.sneaking = 0; }
    this.giveWay(dt, sim, a);
  }

  // Nadie los atraviesa: se apartan de quien se les echa encima
  giveWay(dt, sim, a) {
    if (a.kind.swims || a.mode === 'embiste') return;
    for (const p of sim.players.values()) {
      const over = a.kind.radius + 0.38 - flat(p.pos, a.pos);
      if (over <= 0 || p.away || Math.abs(p.pos.y - a.pos.y) > 1) continue;
      const to = angleTo(p.pos, a.pos);
      const go = Math.min(over, 5 * dt);
      moveBody(this.phys, a.body, -Math.sin(to) * go, -Math.cos(to) * go, dt, { avoidWater: true });
    }
  }

  // Hacia dónde mira y a qué velocidad: avanza
  move(dt, a, v) {
    const { pos, kind } = a;
    if (v <= 0.01) { a.speed = 0; a.stuck = 0; return; }
    const { x, z } = pos;
    const dx = -Math.sin(a.facing) * v * dt;
    const dz = -Math.cos(a.facing) * v * dt;
    if (kind.swims) {
      if (deep(x + dx, z + dz)) { pos.x += dx; pos.z += dz; }
      const lift = a.mode === 'huye' ? 1.6 : 0; // asustado, vuela a ras del agua
      pos.y += (lift - FLOAT - pos.y) * Math.min(1, dt * 4);
    } else moveBody(this.phys, a.body, dx, dz, dt, { avoidWater: true, slides: false });
    const { pen } = a.head;
    if (pen && x >= pen.x0 && x <= pen.x1 && z >= pen.z0 && z <= pen.z1) { pos.x = Math.max(pen.x0, Math.min(pen.x1, pos.x)); pos.z = Math.max(pen.z0, Math.min(pen.z1, pos.z)); }
    const moved = Math.hypot(pos.x - x, pos.z - z);
    a.speed = moved / dt;
    a.stuck = moved < v * dt * 0.35 ? a.stuck + dt : 0;
  }

  turn(a, to, dt, rate) { a.facing += shortestAngle(a.facing, to) * (1 - Math.exp(-dt * rate)); }

  // Anda hacia un punto. Devuelve la velocidad, o 0 si ha llegado
  walkTo(a, to, v, dt) {
    if (flat(a.pos, to) < 0.35 || a.stuck > 0.8) { a.goal = null; return 0; }
    this.turn(a, angleTo(a.pos, to), dt, 5);
    return v;
  }

  go(a, mode, t) { a.mode = mode; a.t = t; a.stuck = 0; }

  // ---------------- Notar a la gente ----------------

  notice(dt, sim, a) {
    const { kind } = a;
    if (a.mode === 'cae' || a.mode === 'embiste' || a.mode === 'rasca' || (kind.charges && a.mode === 'alerta' && a.t > 0)) return;
    const wild = !kind.price && !kind.pet;
    let calm = null; // quien está quieto y cerca
    for (const p of sim.players.values()) {
      if (p.away || p.dead || p.down > 0 || inDungeon(p.pos.x)) continue;
      const d = flat(p.pos, a.pos);
      if (d > 30) continue;
      const still = p.speed < 0.4 && !p.attacking && !p.rolling && !p.aiming;
      if (kind.charges) {
        if (d < 5.5 || (a.after === p.id && d < 16)) { this.threaten(a, p); return; }
        continue;
      }
      if (a.mode === 'sigue' && a.after === p.id) continue;
      // lo que se le oye y se le ve: a la carrera, todo; andando, algo más de la mitad; quieta, nada
      let sense = still ? 0 : p.speed > 5.5 || p.attacking || p.rolling ? 1 : wild ? 0.55 : kind.trust ? 0.3 : 0;
      if (sim.weather.wet) sense *= 0.65;
      if (Math.abs(shortestAngle(a.facing, angleTo(a.pos, p.pos))) > 2) sense *= 0.75; // le pilla de espaldas
      if (a.trust >= 1 && p.speed < 5.5 && !p.attacking) sense *= 0.12; // ya se fía: se puede dar un paso
      if (a.mode === 'huye') sense *= 1.5;
      if (d < kind.notice * sense) { this.scare(sim, a, p.pos); return; }
      if (kind.trust && still && d < TRUST_NEAR && (!calm || d < calm.d)) calm = { p, d };
      else if (wild && !still && d < kind.notice * sense * 1.5 && a.mode !== 'huye' && a.mode !== 'viene') { a.alarm = p.id; this.go(a, 'alerta', 1.5); }
    }
    if (a.mode === 'huye' || a.mode === 'quieto') return;
    if (!calm) { a.trust = Math.max(0, a.trust - dt / 8); return; }
    a.trust = Math.min(1.2, a.trust + dt / kind.trust);
    if (a.trust >= 1 && a.mode !== 'viene' && calm.d > a.kind.radius + 1.2) { a.after = calm.p.id; this.go(a, 'viene', 12); }
    else if (a.trust < 1 && wild && a.mode !== 'alerta') { a.alarm = calm.p.id; this.go(a, 'alerta', 1.5); }
  }

  // Se asusta, y los de su grupo que estén cerca, también
  scare(sim, a, from, spread = 9) {
    for (const q of this.list) {
      if (q !== a && (q.head.herd !== a.head.herd || !q.shown || q.dead || q.mode === 'huye' || flat(q.pos, a.pos) > spread)) continue;
      if (q.kind.charges || q.mode === 'cae') continue;
      const away = angleTo(from, q.pos);
      if (q.mode !== 'huye') {
        sim.emit({ t: 'startle', kind: q.type, x: q.pos.x, y: q.pos.y, z: q.pos.z });
        q.away = away + (Math.random() - 0.5) * 0.7;
      } else if (!q.kind.swims && Math.abs(shortestAngle(q.away, away)) > 1.3) q.away = away; // le han cortado el paso
      q.trust = 0;
      this.go(q, 'huye', q.kind.price || q.kind.pet ? 1.6 : 3.2);
    }
  }

  threaten(a, p) {
    if (!p.targetable) return;
    a.after = p.id;
    this.go(a, 'rasca', 0.95);
  }

  // ---------------- Lo que hace en cada modo ----------------

  pasta(dt, sim, a) {
    const { head, kind } = a;
    if (sim.weather.wet && head.roof) { // a cubierto
      const roof = { x: head.roof[0], z: head.roof[1] };
      if (flat(a.pos, roof) < 0.4) { this.go(a, 'echado', 4); return 0; }
      this.sneak(dt, a, roof, 1.7);
      return 0;
    }
    if (a.t > 0) return 0;
    const night = sim.hours > 21.5 || sim.hours < 5.5;
    if (night && !kind.pet && a.type !== 'zorro' && a.type !== 'jabali' && !kind.swims) { this.go(a, 'echado', 8 + Math.random() * 10); return 0; }
    // otro sitio de su terreno
    for (let i = 0; i < 6 && !a.goal; i++) {
      const r = Math.sqrt(Math.random()) * head.roam;
      const g = { x: head.center.x + Math.cos(i * 2.1 + a.t * 99) * r, z: head.center.z + Math.sin(i * 2.1 + a.t * 99) * r };
      const { pen } = head;
      if (pen) { g.x = Math.max(pen.x0, Math.min(pen.x1, g.x)); g.z = Math.max(pen.z0, Math.min(pen.z1, g.z)); }
      if (kind.swims ? deep(g.x, g.z) : terrainHeight(g.x, g.z) > 0.5) a.goal = g;
    }
    this.go(a, a.goal ? 'anda' : 'pasta', a.goal ? 14 : 3);
    return 0;
  }

  // Las gallinas van a su techo en línea recta, aunque esté fuera de su corro
  sneak(dt, a, to, v) {
    const d = flat(a.pos, to);
    const go = Math.min(d, v * dt);
    a.facing = angleTo(a.pos, to);
    a.pos.x += ((to.x - a.pos.x) / d) * go;
    a.pos.z += ((to.z - a.pos.z) / d) * go;
    a.pos.y = this.phys.standAt(a.pos.x, a.pos.z);
    a.sneaking = v;
  }

  anda(dt, sim, a) {
    const v = a.goal && a.t > 0 ? this.walkTo(a, a.goal, flat(a.pos, a.head.center) > a.head.roam * 2 ? a.kind.walk * 2.2 : a.kind.walk, dt) : 0;
    if (!v) { a.goal = null; this.go(a, 'pasta', 3 + Math.random() * 9); }
    return v;
  }

  echado(dt, sim, a) {
    if (a.t > 0) return 0;
    const wet = sim.weather.wet && a.head.roof;
    if (wet) { a.t = 4; return 0; }
    if (a.head.roof && flat(a.pos, a.home) > a.head.roam) { // ha escampado: a su corro
      this.sneak(dt, a, a.home, 0.9);
      a.t = 0;
      return 0;
    }
    this.go(a, 'pasta', 1 + Math.random() * 4);
    return 0;
  }

  alerta(dt, sim, a) {
    const p = sim.players.get(a.alarm);
    if (p) this.turn(a, angleTo(a.pos, p.pos), dt, 4);
    if (a.t <= 0) this.go(a, 'pasta', 1 + Math.random() * 3);
    return 0;
  }

  huye(dt, sim, a) {
    if (a.stuck > 0.25) { a.away += (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random()); a.stuck = 0; } // un muro, el agua: por otro lado
    if (a.type === 'conejo' && Math.random() < dt * 2.5) a.away += (Math.random() - 0.5) * 1.8; // en zigzag
    if (a.kind.swims && flat(a.pos, a.head.center) > a.head.roam) a.away = angleTo(a.pos, a.head.center);
    this.turn(a, a.away, dt, 9);
    if (a.t <= 0) this.go(a, 'pasta', 1.5 + Math.random() * 3);
    return a.kind.run;
  }

  // Se fía y se acerca. Se para a un paso
  viene(dt, sim, a) {
    const p = sim.players.get(a.after);
    if (!p || a.t <= 0 || a.stuck > 1 || a.trust <= 0) { this.go(a, 'pasta', 3); return 0; }
    this.turn(a, angleTo(a.pos, p.pos), dt, 4);
    if (flat(a.pos, p.pos) < a.kind.radius + 1.15) { a.t = Math.max(a.t, 3); return 0; }
    return a.kind.walk * 0.9;
  }

  quieto(dt, sim, a) {
    if (a.t <= 0) {
      if (a.type === 'perro') this.go(a, 'sigue', FOLLOW);
      else this.go(a, 'pasta', 2 + Math.random() * 3);
    }
    return 0;
  }

  // El perro, detrás de quien lo acarició. Ladra a lo que ronda cerca
  sigue(dt, sim, a) {
    const p = sim.players.get(a.after);
    const d = p ? flat(a.pos, p.pos) : Infinity;
    if (a.t <= 0 || d > LOST || p.away || p.dead) { a.after = null; a.goal = { ...a.home }; this.go(a, 'anda', 40); return 0; }
    if (this.tick % 90 === 0) {
      const foe = sim.enemies.find((e) => !e.dead && flat(e.pos, a.pos) < 15);
      if (foe) sim.emit({ t: 'bark', x: a.pos.x, y: a.pos.y, z: a.pos.z });
    }
    if (d < 2.3) { this.turn(a, angleTo(a.pos, p.pos), dt, 4); return 0; }
    if (a.stuck > 0.5) { a.dodge = Math.random() < 0.5 ? 1.2 : -1.2; a.dodgeT = 0.6; a.stuck = 0; }
    a.dodgeT = Math.max(0, (a.dodgeT ?? 0) - dt);
    this.turn(a, angleTo(a.pos, p.pos) + (a.dodgeT > 0 ? a.dodge : 0), dt, 9);
    return Math.min(a.kind.run, 1.5 + (d - 2) * 2.2);
  }

  // El jabalí avisa...
  rasca(dt, sim, a) {
    const p = sim.players.get(a.after);
    if (!p) { this.go(a, 'pasta', 2); return 0; }
    if (a.t > 0.25) this.turn(a, angleTo(a.pos, p.pos), dt, 8); // al final ya no corrige: se puede esquivar
    if (a.t <= 0) { a.swungAt = null; this.go(a, 'embiste', 1.25); sim.emit({ t: 'snort', x: a.pos.x, y: a.pos.y, z: a.pos.z }); }
    return 0;
  }

  // ...y va recto
  embiste(dt, sim, a) {
    for (const p of sim.players.values()) {
      if (p === a.swungAt || !p.targetable || flat(p.pos, a.pos) > a.kind.radius + 0.55 || Math.abs(p.pos.y - a.pos.y) > 1.1) continue;
      a.swungAt = p;
      sim.hurtPlayer(p, a.kind.charges, a.pos.x, a.pos.z, { why: a.type });
    }
    if (a.t <= 0 || a.stuck > 0.2) { a.alarm = a.after; this.go(a, 'alerta', 1.7); } // se queda resoplando: es el momento
    return a.kind.run;
  }

  // ---------------- Golpes ----------------

  // Todo lo que esté en ese alcance recibe el golpe. hits(a): ¿le llega?
  strikeAll(sim, hits, dmg, by, done = null) {
    for (const a of this.list) {
      if (!a.shown || a.dead || done?.has(a) || !hits(a)) continue;
      done?.add(a);
      this.strike(sim, a, dmg, by);
    }
  }

  strike(sim, a, dmg, by) {
    const { pos, kind } = a;
    const from = by?.pos ?? pos;
    const at = { x: pos.x, y: pos.y + kind.height * 0.6, z: pos.z };
    if (kind.pet) { // a un perro o a un gato no se le hace daño: se va, y no se fía
      if (a.mode !== 'huye') sim.emit({ t: 'yelp', kind: a.type, p: by?.id, ...at });
      a.after = null;
      this.scare(sim, a, from);
      a.t = 4;
      return;
    }
    a.hp -= dmg;
    sim.emit({ t: 'hit', p: by?.id, id: `a${a.id}`, animal: a.type, heavy: dmg > 1, ...at });
    if (a.hp > 0) {
      if (kind.charges) { if (by && !['rasca', 'embiste'].includes(a.mode)) this.threaten(a, by); } else this.scare(sim, a, from, 25);
      return;
    }
    this.go(a, 'cae', FALLEN);
    if (kind.swims) pos.y = -FLOAT;
    this.scare(sim, a, from, 25); // los suyos salen corriendo
    sim.kills[a.type] = (sim.kills[a.type] ?? 0) + 1;
    sim.progress++;
    const owed = Math.min(sim.coins, kind.price ?? 0);
    sim.coins -= owed;
    sim.emit({ t: 'slain', p: by?.id, kind: a.type, ...(kind.price && { owed }), ...at });
    const y = kind.swims ? -0.4 : pos.y;
    for (let i = 0; i < (kind.meat ?? 0); i++) sim.addPickup('meat', pos.x + Math.cos(i * 2.1) * 0.55, y, pos.z + Math.sin(i * 2.1) * 0.55, { life: 60 });
    for (let i = 0; i < (kind.coins ?? 0); i++) sim.addPickup('coin', pos.x + Math.cos(i * 2.6) * 0.5, y, pos.z + Math.sin(i * 2.6) * 0.5, { life: 60 });
  }

  // La flecha: devuelve true si se clava en alguno
  arrow(sim, pos, dmg, by) {
    const a = this.list.find((q) => q.shown && !q.dead && !q.kind.pet && flat(q.pos, pos) < q.kind.radius + 0.2 && pos.y > q.pos.y - 0.2 && pos.y < q.pos.y + q.kind.height + 0.25);
    if (a) this.strike(sim, a, dmg, by);
    return !!a;
  }

  // ---------------- Cuando salta el tiempo ----------------

  // Todos en su sitio otra vez, menos los que alguien tenga delante
  refresh(sim) {
    for (const a of this.list) if (!sim.playerNear(a.pos.x, a.pos.z, RESPAWN_CLEAR)) { a.reset(); a.placed = false; a.shown = false; }
  }

  // ---------------- Por la red ----------------

  encode(x, z) {
    const r = (v) => Math.round(v * 100) / 100;
    const out = [];
    for (const a of this.list) {
      if (!a.shown || a.goneT > 0 || Math.hypot(a.pos.x - x, a.pos.z - z) > WILDLIFE_VIEW) continue;
      out.push([a.id, r(a.pos.x), r(a.pos.y), r(a.pos.z), r(a.facing), Math.round(a.speed * 10) / 10, MODES.indexOf(a.mode)]);
    }
    return out;
  }

  // Los que no vienen en la lista están lejos
  decode(list) {
    for (const a of this.list) a.shown = false;
    for (const [id, x, y, z, facing, speed, mode] of list) {
      const a = this.list[id];
      if (!a) continue;
      Object.assign(a.pos, { x, y, z });
      Object.assign(a, { facing, speed, mode: MODES[mode], shown: true });
    }
  }
}

// ---------------- Acariciar (E) ----------------

export function petInteraction(p, s) {
  let best = null;
  let bestD = Infinity;
  for (const a of s.wildlife?.list ?? []) {
    if (!a.shown || a.kind.charges || BUSY.has(a.mode) || a.mode === 'quieto' || a.goneT > 0) continue;
    const d = flat(a.pos, p.pos) - a.kind.radius;
    if (d < PET_REACH && d < bestD && Math.abs(a.pos.y - p.pos.y) < 1.4) { best = a; bestD = d; }
  }
  if (best) return { kind: 'pet', id: best.id, label: `Acariciar ${best.kind.a}` };
  const i = GOATS.findIndex((g) => s.flags.has(g.flag) && !(s.ram?.out && g.id === 'abuela') && flat(p.pos, g.home) < 2.1);
  return i < 0 ? null : { kind: 'pet', goat: i, label: `Acariciar a ${GOATS[i].name}` };
}

// Lo hace. Devuelve true si era cosa de los animales
export function doPet(sim, p, it) {
  if (it.kind !== 'pet') return false;
  const a = it.goat === undefined ? sim.wildlife.list[it.id] : null;
  const type = a ? a.type : 'cabra';
  const at = a ? a.pos : GOATS[it.goat].home;
  p.facing = angleTo(p.pos, at);
  if (a) {
    a.after = p.id;
    a.facing = angleTo(a.pos, p.pos) + (a.kind.price ? 1.2 : 0); // los de granja se ponen de lado
    sim.wildlife.go(a, 'quieto', PET_TIME);
  }
  const first = sim.setFlag(petFlag(type));
  sim.emit({ t: 'pet', p: p.id, kind: type, first, ...(a ? { id: a.id } : { goat: it.goat }), x: at.x, y: (a ? a.pos.y : p.pos.y) + (a?.kind.height ?? 0.8), z: at.z });
  return true;
}
