// Dos horas seguidas con todo hecho: un robot vive en la isla cuando ya no queda nada pendiente, para ver qué crece sin
// parar y qué se repite o se calla. Va a los dos corrillos cada día, habla con todos y el resto del tiempo recorre la isla.
//   node tests/largas/dos-horas.mjs [horas de juego]

import { startedGame } from '../helpers/harness.mjs';
import { Bot } from '../helpers/bot.mjs';
import { MAIN_QUEST, SIDE_QUESTS, CHART, dialogFor, usualTalk } from '../../src/sim/quests-data.js';
import { CHALLENGES, chestFlag } from '../../src/sim/challenges-data.js';
import { ELITES } from '../../src/sim/elites-data.js';
import { PLACES, placeFlag, placeChestFlag } from '../../src/sim/places-data.js';
import { MEETINGS, CHATS, EARSHOT } from '../../src/sim/gossip-data.js';
import { CAMPFIRES, fireFlag, travelBlock } from '../../src/sim/campfires.js';
import { GOODS } from '../../src/sim/shop-data.js';
import { cleanSave } from '../../src/sim/save-data.js';

const realHours = Number(process.argv[2] ?? 2);
const g = startedGame();
const { sim, game } = g;
const { session } = game;
for (const n of sim.npcs) sim.talked.add(n.id);
for (const { done } of MAIN_QUEST.steps) if (done.flag) sim.setFlag(done.flag);
for (const f of [CHART, ...SIDE_QUESTS.map((q) => q.reward), ...CHALLENGES.map(chestFlag), ...Object.values(ELITES).map((e) => e.flag),
  ...PLACES.flatMap((p) => [placeFlag(p), placeChestFlag(p)]), ...CAMPFIRES.map((f) => fireFlag(f.id)), ...GOODS.map((x) => x.flag)]) sim.setFlag(f);
sim.hours = 9.5;
sim.populate(); // sin las criaturas ya vencidas

class Resident extends Bot {
  fight() {
    if (super.fight()) return true;
    this.go = this.target;
    this.allowStill = !this.target;
    return false;
  }
}
const bot = new Resident(session);
const me = session.me;
const near = (o) => Math.hypot(o.x - me.pos.x, o.z - me.pos.z);
// Viaja a una hoguera. El robot no sabe rodear un muro con un enemigo detrás ni salir del agua: si en 40 s no puede, se le lleva
let waiting = 0;
let carried = 0;
function go(id) {
  bot.target = null;
  if (travelBlock(me, sim)) {
    if (++waiting < 40 * 60) return false;
    carried++;
    sim.moveTo(me, 0, 38, 0);
  }
  waiting = 0;
  return session.journey(id);
}
const beside = { camino: { x: 3.6, z: 25.4 }, lumbre: { x: 7.4, z: 31.5 } };

const days = [];
let day = null;
let place = null;
let fire = 0;
let falls = 0;
let ms = 0;
const steps = realHours * 3600 * 60;
for (let i = 0; i < steps; i++) {
  const h = sim.hours;
  const n = Math.floor((9.5 + (i + 1) / 3600) / 24);
  if (!days[n]) days[n] = day = { dia: n + 1, charlas: [], juntos: 0, callados: 0, dicen: new Set(), ms: 0, pasos: 0, enemigos: 0, sueltos: 0 };
  const meet = h > 10.8 && h < 13 ? 'camino' : h > 17.6 && h < 19.4 ? 'lumbre' : null;
  if (meet) {
    place = null;
    if (near(beside[meet]) > 60) go('aldea');
    else bot.target = near(beside[meet]) < 1 ? null : beside[meet];
  } else if (!place || near(place) < 4 || i > place.until) {
    if (go(CAMPFIRES[fire % CAMPFIRES.length].id)) { // de hoguera en hoguera, a un lugar cercano
      fire++;
      const p = PLACES.filter((q) => near(q) > 15).sort((a, b) => near(a) - near(b))[fire % 3];
      place = { x: p.x, z: p.z, until: i + 100 * 60 };
      bot.target = place;
    }
  }
  const t = performance.now();
  session.update(1 / 60, bot.think());
  const d = performance.now() - t;
  ms += d;
  day.ms += d;
  day.pasos++;
  if (me.dead) { falls++; session.respawn(); }
  for (const e of session.takeEvents()) if (e.t === 'gossip' && e.line === 0) day.charlas.push(e.chat);
  if (i % 60 === 0) {
    day.enemigos = Math.max(day.enemigos, sim.enemies.length);
    day.sueltos = Math.max(day.sueltos, sim.shots.length + sim.pickups.length);
    for (const [id, { who }] of Object.entries(MEETINGS)) {
      const all = who.map((w) => sim.npcs.find((q) => q.id === w));
      if (!sim.gossip.together(all, id) || !sim.gossip.listener(sim, all, EARSHOT)) continue;
      day.juntos++;
      if (!sim.gossip.talks.size) day.callados++;
    }
    // lo que oiría quien les hablara ocho veces seguidas
    if (i % 36000 === 0) {
      for (const { def } of sim.npcs) {
        const { lines } = dialogFor(def, sim);
        for (let k = 0, seen; k < 8; k++) {
          const u = usualTalk(def, lines, sim, seen);
          seen = u.seen;
          day.dicen.add(u.lines[0]);
        }
      }
    }
  }
}
for (const d of days) {
  console.log(`día ${d.dia}: ${d.charlas.length} charlas (${d.charlas.join(', ') || 'ninguna'}) · junto a un corrillo ${d.juntos} s, callados ${d.callados} s · los vecinos dicen ${d.dicen.size} cosas`
    + ` · paso ${(d.ms / d.pasos).toFixed(3)} ms · enemigos ${d.enemigos} · cosas sueltas ${d.sueltos}`);
}
const save = { version: 2, ...sim.toSave(me) };
const back = cleanSave(save);
console.log(`charlas escritas ${CHATS.length} · marcas ${sim.flags.size} (al cargar ${back.flags.length}) · objetos ${sim.collected.size} · partida guardada ${JSON.stringify(save).length} letras`);
console.log(`monedas ${sim.coins} · bajas ${Object.values(sim.kills).reduce((a, b) => a + b, 0)} · caídas ${falls} · atascos ${carried} · ${(ms / steps).toFixed(3)} ms por paso`);
process.exit(0);
