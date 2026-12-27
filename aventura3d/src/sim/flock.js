// Las cabras de los Arce. Cuando se fueron de su granja soltaron a los animales; tres cabras siguen vivas.
// Algunos días los lobos acorralan a una sobre una peña, y los cuervos que esperan arriba se ven y se oyen
// de lejos. Pasa aunque no haya nadie:
//
//   cercada   está en lo alto de su peña y los lobos, debajo; los cuervos giran encima
//   espera    quieta: ya no hay lobos, o quien la llevaba se ha ido (o ha viajado). Sigue a quien se acerque
//   sigue     va detrás de alguien, justo por donde ha pisado: por eso no se atasca
//   asustada  hay un enemigo cerca y no da un paso
//   fuera     no es su hora, ya están todas en casa o la han dejado sola (vuelve a su peña)
//
// Nadie puede hacerle daño. Al llegar a la aldea se queda ("cabra:" + id) y, una vez al día, su leche
// cura del todo. En línea lo lleva el servidor; el navegador recibe una copia para dibujarla.

import { inDungeon } from './dungeon-data.js';

// En orden. rock: la peña (una de las rocas grandes de world-gen.js: si cambia la isla, hay que buscar otra) ·
// home: su sitio en la aldea · id va en las partidas guardadas: no lo cambies
export const GOATS = [
  { id: 'zarza', name: 'Zarza', rock: { x: -49.58, z: -88.12 }, home: { x: -8.5, z: 36 }, wolves: 2, coins: 5, where: 'la ladera del Pico Velado' },
  { id: 'pizca', name: 'Pizca', rock: { x: 178.79, z: 226.57 }, home: { x: -11, z: 36.8 }, wolves: 3, coins: 6, where: 'las Colinas Pardas' },
  { id: 'abuela', name: 'la Abuela', rock: { x: -0.79, z: 382.38 }, home: { x: -5, z: 39.2 }, wolves: 4, heart: 'corazon:cabras', where: 'el sur, más allá de la granja de los Arce' },
].map((g) => ({ ...g, flag: `cabra:${g.id}` }));

const FROM = 9;          // los lobos la acorralan a esta hora...
const TO = 16.5;         // ...y si no viene nadie, a esta la dejan
export const CROWS_SEEN = 170; // metros a los que se avisa de los cuervos
export const FLOCK_VIEW = 420; // ...y a los que se ven
const NEAR = 60;         // hay alguien por allí
const JOIN = 4.5;        // sigue a quien se acerque a esta distancia
const STEP = 0.8;        // metros entre dos huellas
const GAP = 2.4;         // va estos metros por detrás
const TOP = 8.6;         // m/s como mucho (Maren corre a 7,5)
const TELEPORT = 14;     // si quien la lleva aparece más lejos que esto de su última huella, ha viajado
const BEHIND = 40;       // metros de huellas que aguanta sin perderlo
const FEAR = 7;          // un enemigo a esta distancia la asusta
const PATIENCE = 90;     // segundos que espera sola
const AGAIN = 60;        // segundos hasta que los lobos vuelven a acorralarla
const NEXT = 240;        // ...y hasta la siguiente, si una llega a casa
const PLAZA = { x: -4, z: 35 };
const ARRIVE = 15;       // a esta distancia de la plaza, ya está en casa
export const MILK_REACH = 2.3;
const MODES = ['cercada', 'espera', 'sigue', 'asustada'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class FlockState {
  constructor() {
    this.mode = 'fuera';
    this.i = 0;              // cuál de GOATS
    this.pos = { x: 0, y: 0, z: 0 };
    this.facing = 0;
    this.speed = 0;
    this.milked = 0;         // las que ya han dado leche hoy (un bit cada una)
    this.foes = [];
    this.wait = 0;
    this.clear();
  }

  clear() {
    this.leader = null;
    this.trail = [];         // huellas por pisar; la primera es donde está ella
    this.alone = 0;
    this.scared = false;
    this.told = {};
  }

  get out() { return this.mode !== 'fuera'; }
  get goat() { return GOATS[this.i]; }

  step(dt, sim) {
    if (sim.hours < this.hours) this.milked = 0; // otro día
    this.hours = sim.hours;
    if (!this.out) {
      if (this.wait > 0) { this.wait -= dt; return; }
      if (sim.hours >= FROM && sim.hours < TO && sim.has('cripta')) this.start(sim);
      return;
    }
    const { x, z } = this.pos;
    if (this.mode === 'cercada') {
      if (!this.told.crows && sim.tick % 30 === 0 && sim.playerNear(x, z, CROWS_SEEN)) { this.told.crows = true; this.tell(sim, 'cuervos', CROWS_SEEN + 10); }
      if (this.foes.every((e) => e.dead)) { this.mode = 'espera'; this.tell(sim, 'libre'); }
      else if (sim.hours >= TO && !sim.playerNear(x, z, NEAR)) this.leave(sim);
      return;
    }
    if (sim.tick % 10 === 0) this.scared = sim.enemies.some((e) => !e.dead && e.type !== 'carpa' && flat(e.pos, this.pos) < FEAR);
    if (this.mode === 'espera') { this.rest(dt, sim); return; }
    const p = sim.players.get(this.leader);
    if (!this.track(p)) { this.stay(); this.tell(sim, 'espera', 3000); return; }
    this.mode = this.scared ? 'asustada' : 'sigue';
    if (this.scared) {
      this.speed = 0;
      if (!this.told.fear) { this.told.fear = true; this.tell(sim, 'miedo'); }
      return;
    }
    this.walk(dt);
    if (flat(this.pos, PLAZA) < ARRIVE) this.arrive(sim, p);
  }

  start(sim) {
    this.i = GOATS.findIndex((g) => !sim.has(g.flag));
    if (this.i < 0) { this.i = 0; this.wait = NEXT; return; }
    const { rock, wolves } = this.goat;
    this.clear();
    this.mode = 'cercada';
    this.speed = 0;
    Object.assign(this.pos, { x: rock.x, y: sim.phys.standAt(rock.x, rock.z), z: rock.z });
    this.foes = Array.from({ length: wolves }, (_, i) => {
      const a = (i / wolves) * Math.PI * 2 + 0.6;
      const e = sim.addEnemy('lobo', rock.x + Math.cos(a) * 5, rock.z + Math.sin(a) * 5);
      e.home = { x: rock.x, z: rock.z };
      return e;
    });
  }

  // Quieta: se va con el primero que se acerque
  rest(dt, sim) {
    this.speed = 0;
    if (!this.scared) {
      for (const p of sim.players.values()) {
        if (!p.active || flat(p.pos, this.pos) > JOIN || Math.abs(p.pos.y - this.pos.y) > 4) continue;
        this.mode = 'sigue';
        this.leader = p.id;
        this.trail = [{ ...this.pos }, { ...p.pos }];
        this.alone = 0;
        this.tell(sim, 'sigue');
        return;
      }
    }
    this.alone = sim.playerNear(this.pos.x, this.pos.z, NEAR) ? 0 : this.alone + dt;
    if (this.alone < PATIENCE) return;
    this.leave(sim);
    sim.emit({ t: 'flock', what: 'pierde', i: this.i });
  }

  // Apunta por dónde pisa quien la lleva. Devuelve false si lo ha perdido
  track(p) {
    if (!p || p.away || p.dead || p.down > 0 || inDungeon(p.pos.x)) return false;
    const last = this.trail.at(-1);
    const d = flat(p.pos, last);
    if (d > TELEPORT || this.trail.length * STEP > BEHIND) return false;
    if (d > STEP && (p.onGround || p.swimming)) this.trail.push({ ...p.pos });
    return true;
  }

  walk(dt) {
    const { trail, pos } = this;
    let left = 0; // metros de huellas que tiene por delante
    for (let i = 1; i < trail.length; i++) left += flat(trail[i], i === 1 ? pos : trail[i - 1]);
    this.speed = Math.max(0, Math.min(TOP, (left - GAP) * 2.2));
    let go = this.speed * dt;
    while (go > 0 && trail.length > 1) {
      const [a, b] = trail;
      const d = flat(b, pos);
      if (d > 1e-3) this.facing = Math.atan2(-(b.x - pos.x), -(b.z - pos.z));
      if (d <= go) {
        Object.assign(pos, b);
        trail.shift();
        go -= d;
        continue;
      }
      pos.x += ((b.x - pos.x) / d) * go;
      pos.z += ((b.z - pos.z) / d) * go;
      const long = flat(a, b);
      const t = 1 - (d - go) / long;
      pos.y = a.y + (b.y - a.y) * t + (long > 1.6 ? Math.sin(t * Math.PI) * Math.min(1, long * 0.25) : 0); // un trecho largo es un salto
      go = 0;
    }
  }

  stay() {
    this.mode = 'espera';
    this.speed = 0;
    this.leader = null;
    this.trail = [];
  }

  arrive(sim, p) {
    const { goat } = this;
    this.leave(sim);
    this.wait = NEXT;
    sim.setFlag(goat.flag);
    if (goat.coins) sim.addCoins(goat.coins);
    if (goat.heart) sim.setFlag(goat.heart);
    sim.emit({ t: 'goat', p: p.id, i: GOATS.indexOf(goat) });
  }

  // Se acaba por ahora, y los lobos que queden se van
  leave(sim) {
    for (const e of this.foes) if (!e.dead) sim.emit({ t: 'puff', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    sim.enemies = sim.enemies.filter((e) => !this.foes.includes(e));
    this.foes = [];
    this.mode = 'fuera';
    this.wait = AGAIN;
    this.clear();
  }

  // El tiempo salta: si alguien la llevaba, sigue con él
  passTime(sim) {
    this.milked = 0;
    if (this.mode === 'cercada') { this.leave(sim); this.wait = 0; }
  }

  // La partida vuelve a colocar a los enemigos: también a sus lobos
  repopulate(sim) {
    if (this.mode === 'cercada') { this.leave(sim); this.wait = 0; }
  }

  tell(sim, what, far) { sim.emit({ t: 'flock', what, i: this.i, ...(far && { far }), ...this.pos }); }

  // ---------------- Por la red ----------------

  encode() {
    const r = (v) => Math.round(v * 100) / 100;
    return [MODES.indexOf(this.mode), this.i, r(this.pos.x), r(this.pos.y), r(this.pos.z), r(this.facing), r(this.speed)];
  }
  // sin datos: no hay ninguna fuera, o está muy lejos
  decode(a, milked = 0) {
    this.milked = milked;
    this.mode = a ? MODES[a[0]] : 'fuera';
    if (a) [, this.i, this.pos.x, this.pos.y, this.pos.z, this.facing, this.speed] = a;
  }
}

// ---------------- Ordeñar (E) ----------------

export function flockInteraction(p, s) {
  if (p.hp >= p.maxHp) return null; // no la desperdicies
  const i = GOATS.findIndex((g, n) => s.flags.has(g.flag) && !(s.flock.milked & (1 << n)) && !(s.ram?.out && g.id === 'abuela') && flat(p.pos, g.home) < MILK_REACH);
  return i < 0 ? null : { kind: 'milk', i, label: `Ordeñar a ${GOATS[i].name}` };
}

// Lo hace. Devuelve true si era cosa de las cabras
export function doFlock(sim, p, it) {
  if (it.kind !== 'milk') return false;
  sim.flock.milked |= 1 << it.i;
  p.hp = p.maxHp;
  sim.emit({ t: 'milk', p: p.id, i: it.i, x: p.pos.x, y: p.pos.y, z: p.pos.z });
  return true;
}
