// La pelea con cada jefe, sola y muchas veces: grupos de robots con red buena, con red mala (150 ms
// y 2 % de pérdida) y con otra peor, que además tira mensajes. Las de un mismo grupo van a la vez.
//   node tests/largas/jefes.mjs [sira|boss] [grupos: 1,2,4] [repeticiones] [minutos por pelea] [redes: buena,mala,peor]
//
// "duele" es la vida que pierden los robots, según la fase y lo que hacía el jefe en ese momento.
// "luz" es cuántas veces por minuto descubren a la Celadora y "golpe" cuánta vida le quitan cada vez.

import { testServer, party, sleep } from '../helpers/robots.mjs';
import { Bot } from '../helpers/bot.mjs';
import { DUNGEON } from '../../src/sim/dungeon-data.js';
import { MAIN_QUEST } from '../../src/sim/quests-data.js';

const type = process.argv[2] ?? 'sira';
const sizes = (process.argv[3] ?? '1,2,4').split(',').map(Number);
const reps = Number(process.argv[4] ?? 3);
const minutes = Number(process.argv[5] ?? 6);
const nets = (process.argv[6] ?? 'buena,mala,peor').split(',');
const { flag: FLAG, z: bossZ } = DUNGEON.crypts.find((c) => c.boss.type === type).boss;
const WARM_UP = 15000;
const NETS = { buena: {}, mala: { latency: 150, loss: 0.02 }, peor: { latency: 150, loss: 0.02, drop: true } };
const steps = MAIN_QUEST.steps.map((s) => s.done);
const before = steps.slice(0, steps.findIndex((d) => d.flag === FLAG));

async function fight(server, n, net) {
  const { robots, room, stop } = await party(server, n, { network: NETS[net] });
  const { sim } = room;
  if (type === 'boss') sim.setFlag('abierta:jefe');
  for (const d of before) { if (d.flag) sim.setFlag(d.flag); if (d.talked) sim.talked.add(d.talked); }
  // con mala red, el retraso con que se ve a los enemigos tarda unos segundos en subir a lo normal:
  // sin esta espera las peleas cortas salen mucho mejor de lo que son
  await sleep(WARM_UP);
  [...sim.players.values()].forEach((p, i) => { p.calm = 0; p.respawn(1997 + i * 2, bossZ + 13); sim.refill(p); });
  const boss = sim.enemies.find((e) => e.type === type);
  const r = { n, net, time: null, resets: 0, downs: 0, deaths: 0, lens: 0, lit: 0, damage: 0, phase: 1, hurts: {} };
  const { reset, hurt } = boss;
  boss.reset = function () { r.resets++; reset.call(this); };
  boss.hurt = function (...a) { const hp = this.hp; const ok = hurt.apply(this, a); r.damage += hp - this.hp; return ok; };
  const { hurtPlayer } = sim;
  sim.hurtPlayer = function (p, ...a) {
    const hp = p.hp;
    const ok = hurtPlayer.call(this, p, ...a);
    const key = `${boss.phase} ${boss.mode}`;
    if (p.hp < hp) r.hurts[key] = (r.hurts[key] ?? 0) + hp - p.hp;
    return ok;
  };
  const emit = sim.emit.bind(sim);
  sim.emit = (e) => {
    if (e.t === 'down') r.downs++;
    if (e.t === 'dead') r.deaths++;
    if (e.t === 'lens') r.lens++;
    if (e.t === 'revealed') r.lit++;
    emit(e);
  };
  for (const q of robots) { const bot = new Bot(q.session); q.think = () => bot.think(); }
  const tick = sim.tick;
  const end = tick + minutes * 3600;
  while (!sim.flags.has(FLAG) && sim.tick < end) { r.phase = Math.max(r.phase, boss.phase); await sleep(50); }
  r.delay = robots.reduce((a, q) => a + q.session.delay, 0) / n / 0.06;
  if (sim.flags.has(FLAG)) r.time = (sim.tick - tick) / 60;
  r.seconds = (sim.tick - tick) / 60;
  stop();
  return r;
}

const server = await testServer({ maxRooms: 200 });
const all = [];
for (const n of sizes) {
  all.push(...await Promise.all(nets.flatMap((net) => Array.from({ length: reps }, () => fight(server, n, net)))));
  for (const net of nets) {
    const rs = all.filter((r) => r.n === n && r.net === net);
    const sum = (k) => rs.reduce((a, r) => a + r[k], 0);
    const hurts = {};
    for (const r of rs) for (const [k, v] of Object.entries(r.hurts)) hurts[k] = (hurts[k] ?? 0) + v;
    console.log(`${n} jug., red ${net}: ${rs.filter((r) => r.time).length}/${rs.length} vencida · tiempos ${rs.map((r) => (r.time ? `${r.time.toFixed(0)} s` : `no (fase ${r.phase})`)).join(', ')}`
      + (type === 'sira' ? ` · luz ${(sum('lit') / sum('seconds') * 60).toFixed(1)}/min de ${(sum('lens') / sum('seconds') * 60).toFixed(1)} destellos · golpe ${(sum('damage') / Math.max(1, sum('lit'))).toFixed(1)}` : '')
      + ` · retraso ${(sum('delay') / rs.length).toFixed(0)} ms · caídas ${sum('downs')}, muertes ${sum('deaths')}, vuelve a empezar ${sum('resets')}`
      + ` · duele ${Object.entries(hurts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(', ') || 'nada'}`);
  }
}
await server.close();
process.exit(all.every((r) => r.time) ? 0 : 1);
