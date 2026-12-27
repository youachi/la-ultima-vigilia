// Los recuerdos de los jefes (sim/memory.js), sin navegador y a toda prisa: un robot los repite muchas veces con la
// isla recién terminada y con todo conseguido. Dice segundos, vida perdida (medios corazones) y veces que cae.
//   node tests/largas/recuerdos.mjs [repeticiones]
//   node tests/largas/recuerdos.mjs red     en línea, uno solo y entre cuatro, con 150 ms y 2 % de pérdida: un minuto
//
// "historia" es la pelea de siempre, con lo que se suele llevar la primera vez; sirve para comparar.

import { physics, testServer, party, sleep } from '../helpers/robots.mjs';
import { Bot } from '../helpers/bot.mjs';
import { LocalSession } from '../../src/local-session.js';
import { MAIN_QUEST } from '../../src/sim/quests-data.js';
import { DUNGEON } from '../../src/sim/dungeon-data.js';
import { MEMORIES, MEMORY_IDS } from '../../src/sim/memory.js';

const reps = Number(process.argv[2] ?? 10);
const LIMIT = 300; // segundos
const DUNGEON_FLAGS = ['cripta', 'limpio:nido', 'llave', 'abierta:cerradura', 'abierta:bloques', 'arco', 'abierta:ojo', 'abierta:llamas', 'bombas', 'rota:grieta', 'llave-grande', 'abierta:jefe'];
const ENDED = [...DUNGEON_FLAGS, ...MAIN_QUEST.steps.map((s) => s.done.flag).filter(Boolean)];
const ALL = [...ENDED, 'espada-templada', 'eco', 'pluma', 'escama', 'mejora:aliento', 'mejora:filo', 'mejora:puntas', 'mejora:carcaj', 'mejora:polvora',
  ...['cota', 'peto', 'brisa', 'ilen', 'mirta', 'nilo', 'cabras', 'sereno', 'vigilia'].map((h) => `corazon:${h}`)];

function fight(id, how) {
  const { flag, z } = DUNGEON.crypts.find((c) => c.boss.type === id).boss;
  const flags = how === 'todo' ? ALL : how === 'recién' ? ENDED : id === 'boss' ? DUNGEON_FLAGS : ENDED.slice(0, ENDED.indexOf(flag));
  const s = new LocalSession(physics(), { flags: [...new Set(flags)] });
  const { sim, me } = s;
  me.respawn(1999, z + 13);
  sim.refill(me);
  if (how !== 'historia') sim.memory.start(sim, me, id);
  let lost = 0;
  const { hurtPlayer } = sim;
  sim.hurtPlayer = function (p, ...a) { const { hp } = p; const ok = hurtPlayer.call(this, p, ...a); lost += hp - p.hp; return ok; };
  const bot = new Bot(s);
  const won = () => (how === 'historia' ? sim.has(flag) : sim.has(MEMORIES[id].flag));
  let t = 0;
  for (; t < LIMIT * 60 && !won() && !me.dead; t++) { s.update(1 / 60, bot.think()); s.takeEvents(); }
  return { s: t / 60, lost, won: won(), hp: me.maxHp };
}

async function online(server, id, n) {
  const { robots, room, stop } = await party(server, n, { network: { latency: 150, loss: 0.02 } });
  const { sim } = room;
  for (const f of ALL) sim.setFlag(f);
  await sleep(12000); // el retraso con que se ve a los enemigos tarda en subir a lo normal
  const { z } = DUNGEON.crypts.find((c) => c.boss.type === id).boss;
  const all = [...sim.players.values()];
  all.forEach((p, i) => { p.respawn(1997 + i * 2, z + 13); sim.refill(p); });
  let lost = 0;
  const hurts = {}; // cuánto duele cada cosa: fase, lo que hacía el jefe y si era el segundo golpe seguido
  const { hurtPlayer } = sim;
  sim.hurtPlayer = function (p, ...a) {
    const { hp } = p;
    const ok = hurtPlayer.call(this, p, ...a);
    lost += hp - p.hp;
    const e = sim.memory.foe;
    const key = `${e?.phase} ${e?.mode}${e?.again ? ' (segundo)' : ''}${a.at(-1)?.why ? ` ${a.at(-1).why}` : ''}`;
    if (p.hp < hp) hurts[key] = (hurts[key] ?? 0) + hp - p.hp;
    return ok;
  };
  sim.memory.start(sim, all[0], id);
  for (const q of robots) { const bot = new Bot(q.session); q.think = () => bot.think(); }
  for (let i = 0; i < 800 && sim.memory.now; i++) await sleep(50);
  const best = sim.memory.best[id];
  stop();
  return `${MEMORIES[id].name.padEnd(12)} ${n} jug. · ${best ? `vencido en ${best / 10} s` : 'sin vencer'} · pierden ${lost} de ${n * sim.maxHp} · duele ${Object.entries(hurts).map(([k, v]) => `${k}: ${v}`).join(', ') || 'nada'}`;
}
if (process.argv[2] === 'red') {
  const server = await testServer({ maxRooms: 20 });
  console.log((await Promise.all(MEMORY_IDS.flatMap((id) => [1, 1, 1, 1, 4].map((n) => online(server, id, n))))).join('\n'));
  await server.close();
  process.exit(0);
}

for (const id of MEMORY_IDS) {
  for (const how of ['historia', 'recién', 'todo']) {
    const rs = Array.from({ length: reps }, () => fight(id, how));
    const won = rs.filter((r) => r.won);
    const mean = (list, k) => (list.length ? (list.reduce((a, r) => a + r[k], 0) / list.length).toFixed(1) : '-');
    console.log(`${MEMORIES[id].name.padEnd(12)} ${how.padEnd(9)} vence ${won.length}/${reps} · ${mean(won, 's')} s (de ${Math.min(...won.map((r) => r.s)).toFixed(0)} a ${Math.max(...won.map((r) => r.s)).toFixed(0)}) · pierde ${mean(rs, 'lost')} de ${rs[0].hp}`);
  }
}
