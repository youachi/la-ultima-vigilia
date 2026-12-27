// Las peleas de la isla, sin navegador y a toda prisa: un robot entra en cada lugar con enemigos (y con
// cada criatura fuerte) peleando de cuatro maneras, con la isla a medias y con todo conseguido.
//   node tests/largas/peleas.mjs [repeticiones] [avance: principio,mitad,final] [maneras: espada,esquiva,arco,bombas] [grupo: solo ese]
// Hay una quinta, "acecho", que no va por defecto: el arco, disparando solo en el hueco que deja cada criatura fuerte.
//
// Dice, por grupo de enemigos: segundos hasta acabar, vida perdida (medios corazones) y veces que pierde.
// "espada" es lo más tonto: ir derecho y dar espadazos sin esquivar. Si gana igual de bien que las demás,
// no hay razón para usar otra cosa. Con SIN_MANTO=1, sin los mantos de niebla (sim/mantle.js).

import { physics } from '../helpers/robots.mjs';
import { Simulation } from '../../src/sim/simulation.js';
import { BTN, ITEMS, NO_CMD } from '../../src/sim/player.js';
import { ARROW } from '../../src/sim/config.js';
import { PLACES, placeFoes } from '../../src/sim/places-data.js';
import { wearsMantle, wrapMantle } from '../../src/sim/mantle.js';
import { ELITES } from '../../src/sim/elites-data.js';

const reps = Number(process.argv[2] ?? 6);
const levels = (process.argv[3] ?? 'principio,mitad,final').split(',');
const styles = (process.argv[4] ?? 'espada,esquiva,arco,bombas').split(',');
const only = process.argv[5];
const LIMIT = 90; // segundos

const half = ['cripta', 'arco', 'bombas', 'espada-templada', 'faro', 'corazon:cota', 'mejora:aliento'];
export const LEVELS = {
  principio: [],
  mitad: half,
  final: [...half, 'dicho:poniente', 'poniente', 'eco', 'pluma', 'escama', 'corazon:peto', 'corazon:a', 'corazon:b', 'mejora:filo', 'mejora:puntas', 'mejora:carcaj', 'mejora:polvora'],
};

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const WARNING = { crab: ['windup'], lobo: ['charge'], loba: ['charge'], ahogado: ['windup'], capitan: ['windup'], losero: ['windup'], enlosador: ['windup', 'slam'], vilano: ['charge'], rodapiedra: ['charge'], yunque: ['charge'] };
const LATE = { crab: 0.3, ahogado: 0.55, capitan: 0.55, losero: 0.6, enlosador: 0.75 }; // cuándo rodar, desde que empieza el aviso

// cuándo le entran las flechas a cada criatura fuerte (a las demás, siempre)
const OPEN = { loba: ['aim', 'charge', 'dazed', 'roar'], capitan: ['windup', 'pinch'], luzverde: ['dazed'], yunque: ['dazed'], enlosador: ['dazed'] };

function think(sim, p, style, t) {
  const foes = sim.enemies.filter((e) => flat(e.pos, p.pos) < 40);
  if (!foes.length) return null;
  const e = foes.reduce((a, b) => (flat(b.pos, p.pos) < flat(a.pos, p.pos) ? b : a));
  const d = flat(e.pos, p.pos);
  const aim = Math.atan2(-(e.pos.x - p.pos.x), -(e.pos.z - p.pos.z));
  const to = (a, k = 1) => ({ mx: -Math.sin(a) * k, mz: -Math.cos(a) * k });
  const cmd = { ...NO_CMD, aim, b: BTN.lock };
  const near = d < 2.1 + e.radius;
  const swing = () => { if (near && t % 9 === 0) cmd.b |= BTN.attack; };
  if (style !== 'espada') {
    // esquivar lo que esté a punto de golpear
    for (const q of foes) {
      const dq = flat(q.pos, p.pos);
      if (!WARNING[q.type]?.includes(q.mode) || q.modeT < (LATE[q.type] ?? 0) || dq > (q.mode === 'charge' ? 4.5 : 5)) continue;
      const a = Math.atan2(-(q.pos.x - p.pos.x), -(q.pos.z - p.pos.z));
      return { ...cmd, ...to(a + Math.PI / 2), b: cmd.b | (t % 4 === 0 ? BTN.roll : 0) };
    }
    const shot = sim.shots.find((s) => s.kind === 'mist' && flat(s.pos, p.pos) < 2.2);
    if (shot) return { ...cmd, ...to(aim + Math.PI / 2), b: cmd.b | (t % 4 === 0 ? BTN.roll : 0) };
  }
  const pick = (item) => { const i = ITEMS.indexOf(item); if (sim.has(item)) { sim.selectItem(p, i); return true; } return false; };
  const archer = style === 'arco' || style === 'acecho';
  if (archer && !(style === 'acecho' && e.type === 'capitan' && e.mode === 'fallen') && pick('arco') && p.arrows > 0 && d > 2.5) {
    const y = e.pos.y + e.body.height * 0.5;
    cmd.pitch = Math.atan2(y - p.pos.y - 1.35 + 0.5 * ARROW.gravity * (d / ARROW.speed) ** 2, d);
    if (style === 'acecho' && OPEN[e.type]) { // cerca, para que ataque; el botón, en cuanto se abre
      if (OPEN[e.type].includes(e.mode)) { if (t % 4 === 0) cmd.b |= BTN.use; } else if (d > 5) Object.assign(cmd, to(aim));
      return cmd;
    }
    if (t % 28 === 0) cmd.b |= BTN.use;
    if (d < 7) Object.assign(cmd, to(aim + Math.PI * 0.8));
    else if (d > 14) Object.assign(cmd, to(aim));
    return cmd;
  }
  if (style === 'bombas' && pick('bombas') && p.bombs > 0 && !sim.shots.some((s) => s.kind === 'bomb') && d < 5.5 && d > 2.5) { cmd.b |= BTN.use; return cmd; }
  const bomb = style === 'bombas' && sim.shots.find((s) => s.kind === 'bomb' && flat(s.pos, p.pos) < 3.6);
  if (bomb) return { ...cmd, ...to(Math.atan2(-(p.pos.x - bomb.pos.x), -(p.pos.z - bomb.pos.z))) };
  if (style !== 'espada' && (e.type === 'losero' || e.type === 'enlosador') && e.mode !== 'dazed') {
    if (d > 2.2 + e.radius) Object.assign(cmd, to(aim)); // cerca, esperando su golpe
    return cmd;
  }
  if (d > 1.2 + e.radius) Object.assign(cmd, to(aim));
  swing();
  return cmd;
}

function fight(flags, foes, at, style) {
  const sim = new Simulation({ phys: physics(), save: { flags } });
  sim.timeSpeed = 0;
  sim.hours = 18; // sin cabras cercadas ni asaltos
  sim.spawns = [];
  sim.enemies = [];
  const p = sim.addPlayer({ name: 'Robot' });
  const [x, z] = at;
  p.respawn(x, z);
  sim.refill(p);
  const spots = foes.map(([type, ex, ez]) => ({ type, place: 'aqui', enemy: sim.addEnemy(type, ex, ez) }));
  for (const s of wearsMantle(process.env.SIN_MANTO ? [] : spots, (f) => sim.has(f))) wrapMantle(s.enemy);
  let lost = 0;
  const { hurtPlayer } = sim;
  sim.hurtPlayer = function (q, ...a) { const hp = q.hp; const ok = hurtPlayer.call(this, q, ...a); lost += hp - q.hp; return ok; };
  let t = 0;
  for (; t < LIMIT * 60 && sim.enemies.length && !p.dead; t++) {
    sim.stepPlayerInput(p, think(sim, p, style, t) ?? NO_CMD);
    sim.step();
    sim.takeEvents();
  }
  return { s: t / 60, lost, dead: p.dead, won: !sim.enemies.length, maxHp: p.maxHp };
}

const groups = new Map();
for (const s of placeFoes()) {
  const place = PLACES.find((q) => q.id === s.place) ?? PLACES.reduce((a, b) => (flat(a, s) < flat(b, s) ? a : b));
  if (!groups.has(place.id)) groups.set(place.id, { x: place.x, z: place.z, foes: [] });
  groups.get(place.id).foes.push([s.type, s.x, s.z]);
}
const sets = new Map(); // los lugares con los mismos enemigos, juntos
for (const g of groups.values()) {
  const cx = g.foes.reduce((a, f) => a + f[1], 0) / g.foes.length;
  const cz = g.foes.reduce((a, f) => a + f[2], 0) / g.foes.length;
  const len = Math.hypot(cx - g.x, cz - g.z) || 1;
  const key = g.foes.map((f) => f[0]).sort().join('+');
  if (!sets.has(key)) sets.set(key, []);
  sets.get(key).push({ foes: g.foes, at: [cx + ((cx - g.x) / len) * 9, cz + ((cz - g.z) / len) * 9] }); // se llega desde fuera
}
for (const [type, e] of Object.entries(ELITES)) sets.set(type, [{ foes: [[type, e.x, e.z]], at: [e.x + 9, e.z] }]);

for (const level of levels) {
  console.log(`\n== ${level} ==  segundos / vida perdida / derrotas o sin acabar\n${''.padEnd(34)}${styles.map((s) => s.padEnd(20)).join('')}`);
  const total = Object.fromEntries(styles.map((s) => [s, { s: 0, lost: 0, bad: 0, n: 0 }]));
  for (const [key, spots] of sets) {
    if (only && key !== only) continue;
    const cells = styles.map((style) => {
      const rs = Array.from({ length: reps }, (_, i) => fight(LEVELS[level], spots[i % spots.length].foes, spots[i % spots.length].at, style));
      const mean = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
      const bad = rs.filter((r) => !r.won).length;
      const sum = total[style];
      sum.s += mean('s'); sum.lost += mean('lost'); sum.bad += bad; sum.n++;
      return `${mean('s').toFixed(1)} / ${mean('lost').toFixed(1)} / ${bad}`.padEnd(20);
    });
    console.log(key.padEnd(34) + cells.join(''));
  }
  console.log('MEDIA'.padEnd(34) + styles.map((s) => `${(total[s].s / total[s].n).toFixed(1)} / ${(total[s].lost / total[s].n).toFixed(1)} / ${total[s].bad}`.padEnd(20)).join(''));
}
