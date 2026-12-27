// Las velas de los diecinueve: en qué gastar las monedas cuando ya se ha comprado todo.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots, sleep } from './helpers/robots.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { STAND, CANDLES, EXTRA, HEART, WATCH } from '../src/sim/vigil.js';
import { VIGILS, overheard } from '../src/sim/gossip-data.js';
import { interactionFor } from '../src/sim/interactions.js';
import { SHOP, GOODS } from '../src/sim/shop-data.js';
import { spotAt } from '../src/sim/npc.js';
import { cleanSave } from '../src/sim/save-data.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

function game({ hours = 22, coins = 50, stand = true, save = null } = {}) {
  const sim = new Simulation({ phys: makePhysics(), save });
  const p = sim.addPlayer({ name: 'Maren', pos: { x: STAND.x + 1.2, z: STAND.z } });
  if (!save) sim.hours = hours;
  if (stand) sim.setFlag(STAND.flag);
  sim.coins = coins;
  sim.enemies = [];
  sim.spawns = [];
  sim.step();
  return { sim, p };
}
const run = (sim, seconds, each) => { for (let i = 0; i < seconds * 60; i++) { sim.step(); if (each?.()) return true; } return false; };
const light = (sim, p, n) => { for (let i = 0; i < n; i++) sim.interact(p); };
// Hasta que termina la vela. Devuelve las frases oídas
function watch(sim, seconds = 150) {
  const said = [];
  const done = run(sim, seconds, () => {
    const all = sim.takeEvents();
    for (const e of all) if (e.t === 'gossip' && VIGILS.some((v) => v.id === e.chat)) said.push([e.chat, e.line]);
    return all.some((e) => e.t === 'vigil');
  });
  return { done, said };
}

test('sin candelero no hay nada; se compra en la fragua y se choca con él', () => {
  const { sim, p } = game({ stand: false, coins: 200 });
  assert.equal(interactionFor(p, sim), null);
  p.respawn(SHOP.x, SHOP.z + 1.2);
  const good = GOODS.find((g) => g.flag === STAND.flag);
  assert.equal(sim.buy(p, good.id), true);
  assert.equal(sim.coins, 200 - good.price);
  sim.step();
  p.respawn(STAND.x + 1.2, STAND.z);
  assert.equal(interactionFor(p, sim)?.kind, 'candle');
  const at = { x: STAND.x, y: p.pos.y, z: STAND.z };
  sim.phys.pushOut(at, 0.35, 1.7);
  assert.ok(Math.hypot(at.x - STAND.x, at.z - STAND.z) > 0.3, 'se atraviesa');
});

test('cada vela cuesta una moneda, solo de noche y hasta diecinueve', () => {
  const { sim, p } = game({ hours: 12, coins: 3 });
  light(sim, p, 2);
  assert.equal(sim.candles, 0, 'de día no');
  assert.equal(sim.coins, 3);
  sim.hours = 22;
  light(sim, p, 6);
  assert.equal(sim.candles, 3, 'sin monedas no');
  assert.equal(sim.coins, 0);
  sim.coins = 100;
  light(sim, p, 40);
  assert.equal(sim.candles, CANDLES);
  assert.equal(sim.coins, 100 - CANDLES + 3, 'no se cobra de más');
});

test('con las diecinueve sale toda la aldea, vela y vuelve a casa; la primera vez da un corazón', () => {
  const { sim, p } = game();
  p.hp = 2;
  const max = p.maxHp;
  light(sim, p, CANDLES - 1);
  run(sim, 5);
  assert.ok(sim.npcs.every((n) => !n.vigil), 'con dieciocho no sale nadie');
  light(sim, p, 1);
  let seen = false;
  const { done, said } = (() => {
    const r = watch(sim);
    seen = sim.has(HEART);
    return r;
  })();
  assert.ok(done && seen, 'la vela no termina');
  assert.deepEqual(said, VIGILS[0].lines.map((_, i) => [VIGILS[0].id, i]));
  assert.equal(sim.candles, EXTRA, 'la que no ha encendido nadie');
  assert.equal(p.maxHp, max + 2);
  assert.equal(p.hp, p.maxHp);
  run(sim, 90, () => sim.npcs.every((n) => !n.route.length && n.spot === spotAt(n.def, sim.hours)));
  for (const n of sim.npcs) assert.equal(n.spot, spotAt(n.def, sim.hours), `${n.name} no vuelve`);
  light(sim, p, 3);
  assert.equal(sim.candles, EXTRA);
});

// los de los caseríos quedan lejos: velan los de Halmar
const watchers = (sim) => sim.npcs.filter((n) => !n.def.town);

test('cada vecino llega andando a su sitio, venga de donde venga, y no se amontonan', () => {
  for (const hours of [18.2, 20, 22, 3]) {
    const { sim, p } = game({ hours });
    sim.timeSpeed = 0;
    light(sim, p, CANDLES);
    assert.ok(run(sim, 60, () => watchers(sim).every((n) => n.spot === WATCH[n.id] && !n.route.length)), `no llegan a las ${hours}`);
    for (const n of watchers(sim)) {
      const [x, z] = WATCH[n.id].at;
      assert.ok(Math.hypot(n.pos.x - x, n.pos.z - z) < 0.6, n.name);
      for (const q of sim.npcs) if (q !== n) assert.ok(Math.hypot(n.pos.x - q.pos.x, n.pos.z - q.pos.z) > 0.8, `${n.name} y ${q.name}`);
    }
  }
});

test('si no hay nadie cerca, esperan; y al amanecer se apagan y vuelven a lo suyo', () => {
  const { sim, p } = game({ hours: 5 });
  light(sim, p, CANDLES);
  p.respawn(-7, 60);
  const { done, said } = watch(sim, 60);
  assert.ok(!done && !said.length, 'hablan para nadie');
  run(sim, 70);
  assert.ok(sim.hours > 7 && sim.hours < 8);
  assert.equal(sim.candles, 0);
  assert.ok(sim.npcs.every((n) => !n.vigil && !n.chatting));
  assert.ok(!sim.has(HEART));
});

test('las noches siguientes no se repite la charla de la anterior', () => {
  const { sim, p } = game();
  sim.setFlag(HEART);
  sim.timeSpeed = 0;
  let last = null;
  for (let night = 0; night < 6; night++) {
    sim.coins = CANDLES;
    light(sim, p, CANDLES);
    const { done, said } = watch(sim);
    assert.ok(done);
    assert.notEqual(said[0][0], last);
    assert.notEqual(said[0][0], VIGILS[0].id, 'la primera es solo para la primera noche');
    last = said[0][0];
    sim.vigil.snuff(sim);
    run(sim, 60, () => sim.npcs.every((n) => !n.route.length && n.spot !== WATCH[n.id])); // de vuelta en casa
  }
});

test('un asalto manda sobre la vela, que sigue cuando pasa', () => {
  const { sim, p } = game();
  sim.timeSpeed = 0;
  light(sim, p, CANDLES);
  run(sim, 2);
  sim.raid.start(sim, { id: 'este', from: [46, 38], to: [19, 34] });
  sim.step();
  assert.ok(sim.npcs.every((n) => n.spot !== WATCH[n.id]));
  for (const e of sim.raid.foes) e.dead = true;
  assert.ok(watch(sim).done);
});

test('las velas se guardan: a medias no se pierden, y con las diecinueve la vela sigue al volver', () => {
  const { sim, p } = game();
  assert.ok(!('candles' in sim.toSave(p)), 'sin velas el guardado es el de siempre');
  light(sim, p, 7);
  const load = (data) => cleanSave(JSON.parse(JSON.stringify({ version: 2, ...data })));
  assert.equal(game({ save: load(sim.toSave(p)) }).sim.candles, 7);
  light(sim, p, 12);
  assert.ok(watch(game({ save: load(sim.toSave(p)) }).sim).done);
  assert.equal(new Simulation({ phys: makePhysics(), save: load({ coins: 4 }) }).candles, 0, 'una partida antigua');
  for (const bad of ['7', null, -3, NaN, {}]) assert.equal(load({ candles: bad }).candles, undefined);
  assert.equal(load({ candles: 900 }).candles, EXTRA);
});

test('las frases existen y las dicen vecinos de la aldea', () => {
  for (const v of VIGILS) v.lines.forEach((l, i) => { assert.equal(overheard(v.id, i), l); assert.ok(WATCH[l[0]]); });
});

test('en línea: las encienden entre dos, todos ven cuántas arden y el corazón es para el grupo', async () => {
  server = await testServer();
  const { robots: [a, b], room } = await party(server, 2);
  const { sim } = room;
  sim.enemies = [];
  sim.spawns = [];
  sim.hours = 22;
  sim.timeSpeed = 0;
  sim.coins = 40;
  sim.setFlag(STAND.flag);
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  pa.respawn(STAND.x + 1.2, STAND.z - 0.4);
  pb.respawn(STAND.x + 1.2, STAND.z + 0.6);
  await sleep(400);
  assert.equal(interactionFor(a.me, a.session)?.kind, 'candle', 'el navegador también lo sabe');
  light(sim, pa, 10);
  light(sim, pb, 9);
  await b.until(() => b.session.candles === CANDLES);
  await a.until(() => a.session.coins === 40 - CANDLES);
  for (let i = 0; i < 150 * 60 && !sim.has(HEART); i++) sim.step(); // sin esperar a que se recite entera
  await a.until(() => a.session.candles === EXTRA && a.session.flags.has(HEART));
  await b.until(() => b.me.maxHp === pb.maxHp && pb.maxHp === 8);
  assert.ok(b.session.phys.stand, 'y choca con el candelero');
});
