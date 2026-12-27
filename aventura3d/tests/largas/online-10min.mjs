// Prueba larga: 4 jugadores automáticos juegan la historia en línea con 150 ms de latencia y 2 %
// de pérdida. Dos sufren reenvíos (como en internet de verdad) y a los otros dos se les tiran
// mensajes enteros. Cada segundo se compara lo que VE cada uno con lo que tenía el servidor en
// ese mismo instante.
//   node tests/largas/online-10min.mjs [minutos]   (con 14 o más, la historia tiene que acabar)

import { testServer, party, sleep } from '../helpers/robots.mjs';
import { Bot } from '../helpers/bot.mjs';
import { mainStep } from '../../src/sim/quests-data.js';

const minutes = Number(process.argv[2] ?? 10);
const server = await testServer();
const { robots, room, stop } = await party(server, 4, { network: { latency: 150, loss: 0.02 } });
// party() crea a todos iguales; a los dos últimos se les cambia a la red que tira mensajes
for (const r of robots.slice(2)) {
  const { ws } = r.connection;
  const pass = ws.pass.bind(ws);
  ws.pass = (way, data, deliver) => { if (Math.random() < 0.02 && /^\{"k":"(s|in)"/.test(data)) return; pass(way, data, deliver); };
}
const bots = robots.map((r) => new Bot(r.session));
let story = true;
robots.forEach((r, i) => {
  r.think = () => {
    if (story) return bots[i].think();
    const yaw = performance.now() / (700 + i * 130); // historia terminada: seguir corriendo por ahí
    return { mx: -Math.sin(yaw), mz: -Math.cos(yaw), aim: yaw, pitch: 0, b: Math.random() < 0.02 ? 2 : 1 };
  };
});

// historial oficial: dónde estaba cada jugador y cada enemigo en cada paso
const history = new Map();
const step = room.sim.step.bind(room.sim);
room.sim.step = () => {
  step();
  const { sim } = room;
  const at = new Map();
  for (const p of sim.players.values()) at.set(`p${p.id}`, { ...p.pos });
  for (const e of sim.enemies) at.set(`e${e.id}`, { ...e.pos });
  history.set(sim.tick, at);
  history.delete(sim.tick - 400);
};

const worst = { jugadores: 0, enemigos: 0, monedas: 0 };
const raw = { jugadores: [], enemigos: [] };
const errors = { jugadores: [], enemigos: [] };
const problems = [];
const causes = { 'salto oficial': 0, 'foto que no llega': 0, otra: 0 };
const t0 = Date.now();
const end = t0 + minutes * 60000;
const tick0 = room.sim.tick;
let last = '';
let behindProgress = 0;
while (Date.now() < end) {
  await sleep(1000);
  for (const r of robots) {
    const { session: s } = r;
    if (r.connection.state !== 'dentro') problems.push(`${r.profile.name} fuera: ${r.connection.state}`);
    const a = history.get(Math.floor(s.view));
    const b = history.get(Math.floor(s.view) + 1);
    if (!a || !b) { problems.push(`${r.profile.name} ve un instante que no existe (${s.view})`); continue; }
    const t = s.view - Math.floor(s.view);
    const compare = (kind, key, pos) => {
      const p = a.get(key);
      const q = b.get(key);
      if (!p || !q) return;
      if (Math.hypot(q.x - p.x, q.z - p.z) > 3) return; // justo en un viaje
      const d = Math.hypot(p.x + (q.x - p.x) * t - pos.x, p.y + (q.y - p.y) * t - pos.y, p.z + (q.z - p.z) * t - pos.z);
      // El cliente recibe 20 fotos por segundo: entre dos fotos no puede saber más. Por eso se mide
      // la distancia al recorrido oficial entre las fotos que rodean ese instante, no a un punto.
      const from = s.buffer.filter((f) => f.t <= s.view).at(-1)?.t ?? Math.floor(s.view);
      const next = s.buffer.find((f) => f.t > s.view)?.t;
      let near = d;
      let jump = 0;
      for (let k = from; k < (next ?? from + 6); k++) {
        const u = history.get(k)?.get(key);
        const v = history.get(k + 1)?.get(key);
        if (!u || !v) continue;
        const len = Math.hypot(v.x - u.x, v.y - u.y, v.z - u.z);
        jump = Math.max(jump, len);
        const q2 = len ? Math.max(0, Math.min(1, ((pos.x - u.x) * (v.x - u.x) + (pos.y - u.y) * (v.y - u.y) + (pos.z - u.z) * (v.z - u.z)) / len ** 2)) : 0;
        near = Math.min(near, Math.hypot(u.x + (v.x - u.x) * q2 - pos.x, u.y + (v.y - u.y) * q2 - pos.y, u.z + (v.z - u.z) * q2 - pos.z));
      }
      if (d > 0.3) causes[next === undefined ? 'foto que no llega' : jump > 0.2 ? 'salto oficial' : 'otra']++;
      raw[kind].push(d);
      errors[kind].push(near);
      worst[kind] = Math.max(worst[kind], near);
    };
    for (const p of s.players.values()) if (p.id !== s.id) compare('jugadores', `p${p.id}`, p.pos);
    for (const e of s.enemies) compare('enemigos', `e${e.id}`, e.pos);
  }
  // el progreso del grupo tiene que llegar a todos (se da un segundo de margen)
  const official = [...room.sim.flags].sort().join();
  const same = robots.every((r) => [...r.session.flags].sort().join() === official);
  behindProgress = same ? 0 : behindProgress + 1;
  if (behindProgress > 3) {
    const missing = robots.map((r) => [...room.sim.flags].filter((x) => !r.session.flags.has(x)).join(", ") || "-");
    const extra = robots.map((r) => [...r.session.flags].filter((x) => !room.sim.flags.has(x)).join(", ") || "-");
    problems.push(`progreso distinto durante más de 3 s: faltan ${missing.join(" / ")}, sobran ${extra.join(" / ")}`);
  }
  const now = mainStep(room.sim)?.text ?? 'terminada';
  if (now !== last) { last = now; console.log(`${((Date.now() - t0) / 60000).toFixed(1)} min · ${now}`); }
  if (now === 'terminada') story = false;
}

// parada final: todos quietos, y las cuatro partidas tienen que ser idénticas a la oficial
robots.forEach((r) => { r.think = () => ({ mx: 0, mz: 0, aim: 0, pitch: 0, b: 0 }); });
await sleep(2500);
// (si un enemigo está empujando a alguien, se espera a que quede quieto)
const still = () => { const a = history.get(room.sim.tick); const b = history.get(room.sim.tick - 60); return [...room.sim.players.keys()].every((id) => Math.hypot(a.get(`p${id}`).x - b.get(`p${id}`).x, a.get(`p${id}`).z - b.get(`p${id}`).z) < 0.001); };
for (let i = 0; i < 200 && !still(); i++) await sleep(50);
let finalGap = 0;
for (const r of robots) {
  for (const p of room.sim.players.values()) {
    const q = r.session.players.get(p.id);
    finalGap = Math.max(finalGap, Math.hypot(p.pos.x - q.pos.x, p.pos.y - q.pos.y, p.pos.z - q.pos.z));
  }
  if (r.session.coins !== room.sim.coins) problems.push(`monedas distintas: ${r.session.coins} y ${room.sim.coins}`);
}
const pct = (a, q) => (a.length ? a.sort((x, y) => x - y)[Math.floor(a.length * q)] : 0);
const seconds = (Date.now() - t0) / 1000;
const speed = (room.sim.tick - tick0) / 60 / seconds;
console.log(`\n${(seconds / 60).toFixed(1)} min, 4 jugadores, 150 ms y 2 % de pérdida`);
console.log(`velocidad del servidor: ${(speed * 100).toFixed(1)} % del tiempo real`);
for (const k of ['jugadores', 'enemigos']) console.log(`diferencia al ver ${k}: mediana ${pct(errors[k], 0.5).toFixed(3)} m · p99 ${pct(errors[k], 0.99).toFixed(3)} m · peor ${worst[k].toFixed(3)} m (${errors[k].length} comparaciones; respecto al punto exacto, p99 ${pct(raw[k], 0.99).toFixed(3)} m)`);
console.log('diferencias de más de 0,3 m con el punto exacto:', JSON.stringify(causes));
robots.forEach((r) => console.log(`${r.profile.name}: ${r.log.join(' > ')} · ${r.session.stats.snapshots} fotos · correcciones de tu personaje ${r.session.stats.corrections}, la mayor ${r.session.stats.maxError.toFixed(2)} m · retraso ${(r.session.delay / 60 * 1000).toFixed(0)} ms`));
console.log(`al parar, diferencia máxima ${finalGap.toFixed(3)} m`);
const uniq = [...new Set(problems)];
if (finalGap > 0.05) uniq.push('posiciones finales distintas');
if (pct(errors.jugadores, 0.99) > 0.25) uniq.push('los compañeros se ven fuera de sitio');
if (speed < 0.98) uniq.push('el servidor va lento');
// en 14 minutos da tiempo de sobra a terminarla: si no, algo la atasca
if (story) console.log(`la historia se quedó en: ${last}`);
if (story && minutes >= 14) uniq.push('la historia no se ha terminado');
console.log(uniq.length ? `PROBLEMAS (${problems.length}): ${uniq.slice(0, 10).join(' · ')}` : 'SIN PROBLEMAS');
stop();
await server.close();
process.exit(uniq.length ? 1 : 0);
