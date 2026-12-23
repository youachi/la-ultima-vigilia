// Reglas de los retos de la isla (los datos, en challenges-data.js).
//
// ChallengeState guarda lo que cambia y NO se guarda en la partida: cuánto le queda a cada campana
// y por dónde va la canción de las piedras. Lo conseguido de verdad son marcas (flags).
// En línea lo lleva el servidor; el navegador solo recibe una copia para dibujarla.

import {
  CHALLENGES, challenge, solvedFlag, chestFlag, lampFlag, baseY,
} from './challenges-data.js';

const TEMPLE = challenge('templo');
const CIRCLE = challenge('circulo');
const LAKE = challenge('lago');
const BELL_Y = 1.6;           // altura de la campana sobre el suelo
const PHASES = ['calla', 'escucha', 'repite', 'pausa'];
const MAX_WISPS = 4;

const near = (p, o, r, dy = 2) => Math.hypot(p.pos.x - o.x, p.pos.z - o.z) < r && Math.abs(p.pos.y - baseY(o)) < dy;
const solved = (s, c) => s.flags.has(solvedFlag(c));

export class ChallengeState {
  constructor() { this.reset(); }

  reset() {
    this.bells = TEMPLE.bells.map(() => 0); // segundos que le quedan encendida a cada una
    this.round = 0;
    this.quiet();
  }

  // Las piedras se callan (la ronda conseguida no se pierde)
  quiet(phase = 'calla') {
    this.phase = phase;
    this.t = 0;
    this.at = 0;          // cuántas notas van bien
    this.lit = -1;        // piedra que brilla ahora
    this.litT = 0;
    if (phase === 'calla') this.song = [];
  }

  // ---------------- Lo que solo hace quien manda (la simulación) ----------------

  step(dt, sim) {
    if (this.litT > 0 && (this.litT -= dt) <= 0) this.lit = -1;
    this.bells.forEach((t, i) => { if (t > 0) this.bells[i] = Math.max(0, t - dt); });
    if (this.phase === 'calla') return;
    this.t += dt;
    if (!sim.playerNear(CIRCLE.altar.x, CIRCLE.altar.z, 40)) { this.quiet(); return; }
    if (this.phase === 'escucha') {
      // una nota por tiempo; al terminar, le toca al jugador
      const i = Math.floor(this.t / CIRCLE.beat) - 1;
      if (i >= this.song.length) this.quiet('repite');
      else if (i >= 0 && i !== this.shown) { this.shown = i; this.sound(sim, this.song[i]); }
    } else if (this.phase === 'repite' && this.t > CIRCLE.patience) this.fail(sim, false);
    else if (this.phase === 'pausa' && this.t > 1.2) this.sing();
  }

  sound(sim, i, ok = true) {
    const s = CIRCLE.stones[i];
    this.lit = i;
    this.litT = 0.55;
    sim.emit({ t: 'stone', i, ok, x: s.x, y: baseY(s) + 1.4, z: s.z });
  }

  sing() {
    this.song = [];
    while (this.song.length < CIRCLE.rounds[this.round]) {
      const n = Math.floor(Math.random() * CIRCLE.stones.length);
      if (n !== this.song.at(-1)) this.song.push(n); // nunca la misma dos veces seguidas
    }
    this.shown = -1;
    this.quiet('escucha');
  }

  // Tocar una piedra con la espada o una flecha
  hitStone(sim, i) {
    if (solved(sim, CIRCLE) || this.phase === 'calla') { this.sound(sim, i); return; }
    if (this.phase !== 'repite') return; // mientras cantan, no cuenta
    if (this.song[this.at] !== i) { this.sound(sim, i, false); this.fail(sim, true); return; }
    this.sound(sim, i);
    this.t = 0;
    if (++this.at < this.song.length) return;
    if (this.round + 1 >= CIRCLE.rounds.length) {
      this.quiet();
      this.solve(sim, CIRCLE);
    } else {
      this.round++;
      const { lit, litT } = this;
      this.quiet('pausa');
      Object.assign(this, { lit, litT });
      sim.emit({ t: 'verse', x: CIRCLE.altar.x, y: baseY(CIRCLE.altar) + 1, z: CIRCLE.altar.z });
    }
  }

  fail(sim, angry) {
    this.quiet();
    const { x, z } = CIRCLE.altar;
    sim.emit({ t: 'wrong', x, y: baseY(CIRCLE.altar) + 1, z });
    if (!angry) return;
    // al equivocarse, las piedras sueltan candelillas (nunca demasiadas a la vez)
    const wisps = sim.enemies.filter((e) => e.type === 'candelilla' && !e.dead && Math.hypot(e.pos.x - x, e.pos.z - z) < 40).length;
    for (let i = wisps; i < Math.min(MAX_WISPS, wisps + 2); i++) {
      const a = Math.random() * Math.PI * 2;
      const e = sim.addEnemy('candelilla', x + Math.cos(a) * 5, z + Math.sin(a) * 5);
      e.guest = true; // no reaparece: se va cuando no queda nadie cerca
      sim.emit({ t: 'puff', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    }
  }

  ringBell(sim, i) {
    const b = TEMPLE.bells[i];
    this.bells[i] = TEMPLE.bellTime;
    sim.emit({ t: 'bell', i, x: b.x, y: baseY(b) + BELL_Y, z: b.z });
    if (this.bells.every((t) => t > 0)) this.solve(sim, TEMPLE);
  }

  solve(sim, c) {
    if (!sim.setFlag(solvedFlag(c))) return;
    sim.emit({ t: 'solved', id: c.id, x: c.chest.x, y: baseY(c.chest) + 0.8, z: c.chest.z });
  }

  // Campanas y piedras al alcance de la espada. reach(x, z, r) dice si el golpe llega
  sword(sim, p, reach) {
    this.targets(p.pos, 8, (key, o, hit) => {
      if (p.hitThisSwing.has(key) || !reach(o.x, o.z, o.r)) return;
      p.hitThisSwing.add(key);
      hit(sim);
    });
  }

  // ¿Da la flecha en algo? Devuelve true si ha tocado una campana o una piedra
  arrow(sim, pos) {
    let touched = false;
    this.targets(pos, 3, (key, o, hit) => {
      if (touched || Math.hypot(o.x - pos.x, o.z - pos.z) > o.r + 0.15 || pos.y < o.y0 || pos.y > o.y1) return;
      touched = true;
      hit(sim);
    });
    return touched;
  }

  targets(pos, range, fn) {
    const close = (o) => Math.abs(o.x - pos.x) < range && Math.abs(o.z - pos.z) < range;
    TEMPLE.bells.forEach((b, i) => {
      if (close(b)) fn(`campana${i}`, { x: b.x, z: b.z, r: 0.5, y0: baseY(b) + 0.9, y1: baseY(b) + 2.4 }, (sim) => this.ringBell(sim, i));
    });
    CIRCLE.stones.forEach((s, i) => {
      if (close(s)) fn(`piedra${i}`, { x: s.x, z: s.z, r: 0.75, y0: baseY(s), y1: baseY(s) + s.h }, (sim) => this.hitStone(sim, i));
    });
  }

  // ---------------- Por la red ----------------

  encode() {
    return [PHASES.indexOf(this.phase), this.round, this.at, this.lit, ...this.bells.map((t) => Math.round(t * 10))];
  }
  // null = estás lejos: como si no pasara nada
  decode(a) {
    if (!a) { this.reset(); return; }
    this.phase = PHASES[a[0]];
    [, this.round, this.at, this.lit] = a;
    this.bells = a.slice(4).map((t) => t / 10);
  }
}

// ---------------- Pulsar E ----------------

// Qué se puede hacer aquí (lo usa interactions.js). "s" es la partida
export function challengeInteraction(p, s) {
  for (const c of CHALLENGES) {
    if (Math.hypot(p.pos.x - c.area.x, p.pos.z - c.area.z) > c.area.r) continue;
    if (!s.flags.has(chestFlag(c)) && near(p, c.chest, 1.8, 1.2)) {
      if (c.chest.open || solved(s, c)) return { kind: 'prize', id: c.id, label: 'Abrir el cofre' };
      return { kind: 'sealed', id: c.id, label: 'El cofre está sellado' };
    }
    if (solved(s, c)) continue;
    if (c === CIRCLE && s.challenges?.phase === 'calla' && near(p, c.altar, 2.6)) return { kind: 'altar', id: c.id, label: 'Escuchar el canto' };
    if (c === LAKE) {
      const i = c.lamps.findIndex((l, k) => !s.flags.has(lampFlag(k)) && near(p, { ...l, abs: c.pads[l.pad].abs }, 1.9, 1));
      if (i >= 0) return { kind: 'lamp', id: i, label: 'Encender el farol' };
    }
  }
  return null;
}

// Lo hace. Devuelve true si era cosa de un reto
export function doChallenge(sim, p, it) {
  const c = it.kind === 'lamp' ? LAKE : challenge(it.id);
  switch (it.kind) {
    case 'prize':
      sim.setFlag(solvedFlag(c));
      sim.setFlag(chestFlag(c));
      sim.setFlag(c.prize.flag);
      sim.emit({ t: 'prize', p: p.id, id: c.id, x: c.chest.x, y: baseY(c.chest) + 0.8, z: c.chest.z });
      return true;
    case 'sealed':
      sim.emit({ t: 'sealed', p: p.id, id: c.id });
      return true;
    case 'altar':
      sim.challenges.sing();
      return true;
    case 'lamp': {
      const l = LAKE.lamps[it.id];
      if (sim.setFlag(lampFlag(it.id))) sim.emit({ t: 'torch', x: l.x, y: LAKE.pads[l.pad].abs + 1.7, z: l.z });
      if (LAKE.lamps.every((_, i) => sim.has(lampFlag(i)))) sim.challenges.solve(sim, LAKE);
      return true;
    }
  }
  return false;
}

// ---------------- Para el marcador ----------------

// El reto del sitio donde estás y cómo va: { name, text }, o null si no hay ninguno pendiente
export function challengeStatus(pos, s, help = false) {
  const c = CHALLENGES.find((q) => Math.hypot(pos.x - q.area.x, pos.z - q.area.z) < q.area.r);
  if (!c || s.flags.has(chestFlag(c))) return null;
  return { id: c.id, name: c.name, text: statusText(c, s, help ? c.help : c.hint) };
}

function statusText(c, s, idle) {
  if (solved(s, c)) return 'Superado: abre el cofre';
  const st = s.challenges;
  if (c === TEMPLE) {
    const lit = st.bells.filter((t) => t > 0);
    return lit.length ? `${lit.length} de 4 · ${Math.ceil(Math.min(...lit))} s` : idle;
  }
  if (c === CIRCLE) {
    const round = `Canto ${st.round + 1} de ${c.rounds.length}`;
    if (st.phase === 'escucha' || st.phase === 'pausa') return `${round}: escucha`;
    if (st.phase === 'repite') return `${round}: repítela con la espada (${st.at} de ${c.rounds[st.round]})`;
    return idle;
  }
  if (c === LAKE) {
    const n = c.lamps.filter((_, i) => s.flags.has(lampFlag(i))).length;
    return n ? `Faroles: ${n} de ${c.lamps.length}` : idle;
  }
  return idle;
}
