// La lluvia: se ve venir, dura unos minutos y escampa; los vecinos se ponen a cubierto y hablan de ella.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { WeatherState, DROPS } from '../src/sim/weather.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { spotAt, refuge } from '../src/sim/npc.js';
import { houseAt } from '../src/sim/village.js';
import { createEnemy } from '../src/sim/enemies.js';
import { SHOP } from '../src/sim/shop-data.js';
import { TALK_DISTANCE, interactionFor } from '../src/sim/interactions.js';
import { MEETINGS, CHATS, heardFlag } from '../src/sim/gossip-data.js';
import { nextChat, dailyChat } from '../src/sim/gossip.js';
import { dialogFor, usualTalk } from '../src/sim/quests-data.js';
import { HAMLETS } from '../src/sim/hamlets-data.js';
import { cleanSave } from '../src/sim/save-data.js';
import { flourLeft } from '../src/village.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

const phys = makePhysics();
const DT = 1 / 60;
const wetRows = NPCS.flatMap((def) => def.day.filter((d) => d.wet).map((d) => ({ def, d })));

function game(hours, at = [2, 36]) {
  const sim = new Simulation({ phys: makePhysics() });
  const p = sim.addPlayer({ name: 'Maren', pos: { x: at[0], z: at[1] } });
  sim.hours = hours;
  sim.step();
  return { sim, p };
}
const run = (sim, seconds, each) => { for (let i = 0; i < seconds * 60; i++) { sim.step(); if (each?.()) return true; } return false; };

test('llueve de vez en cuando, se ve venir y escampa; con los dos faros, menos', () => {
  const share = (lit) => {
    const w = new WeatherState();
    const sim = { timeSpeed: 1, has: () => lit };
    let wet = 0;
    let before = 0;
    const hours = 40 * 3600;
    for (let t = 0; t < hours; t++) {
      w.step(1, sim);
      if (t < 240) assert.equal(w.level, 0, 'nada más empezar no llueve');
      assert.ok(Math.abs(w.level - before) < 0.05, 'el cielo cambia de golpe');
      before = w.level;
      if (w.wet) wet++;
    }
    return wet / hours;
  };
  const dark = share(false);
  const lit = share(true);
  assert.ok(dark > 0.14 && dark < 0.32, `llueve el ${Math.round(dark * 100)} % del tiempo`);
  assert.ok(lit < dark, 'con los faros no llueve menos');
});

test('descansar deja atrás la lluvia, y una partida guardada empieza en seco', () => {
  const { sim } = game(11);
  sim.weather.turn(true);
  run(sim, 40);
  assert.ok(sim.weather.wet);
  const saved = cleanSave({ version: 2, ...sim.toSave() });
  assert.equal(new Simulation({ phys, save: saved }).weather.level, 0);
  sim.passTime(12.5);
  assert.equal(sim.weather.level, 0);
});

test('cada sitio a cubierto está libre, se puede hablar allí y no tapa el banco de Bram', () => {
  for (const { def, d } of wetRows) {
    const [x, z] = d.wet.at;
    const p = { x, y: phys.standAt(x, z), z };
    phys.pushOut(p, 0.32, 1.7);
    assert.ok(Math.hypot(p.x - x, p.z - z) < 0.05, `${def.name} choca con algo a las ${d.from}`);
    assert.ok(houseAt(x, z) || def.id === 'mirta' || def.id === 'brisa', `${def.name} se moja a las ${d.from}`);
  }
  const { sim, p } = game(12);
  sim.weather.turn(true);
  sim.weather.level = 1;
  for (const n of sim.npcs) n.spot = null;
  sim.step();
  Object.assign(p.pos, { x: SHOP.x - 0.8, z: SHOP.z + 1.1 });
  assert.equal(interactionFor(p, sim)?.kind, 'shop');
  for (const n of sim.npcs) assert.ok(Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) > TALK_DISTANCE);
});

test('al empezar a llover van andando a cubierto, y al escampar vuelven', () => {
  for (const hours of [9, 12, 14, 16, 18.4]) {
    const { sim } = game(hours);
    sim.timeSpeed = 0;
    for (const h of HAMLETS) sim.addPlayer({ name: h.id, pos: { x: h.x + 30, z: h.z + 30 } }); // alguien los ve andar
    const goTo = (rain) => {
      sim.weather.level = rain ? 1 : 0;
      const before = new Map(sim.npcs.map((n) => [n.id, { ...n.pos }]));
      run(sim, 90, () => {
        for (const n of sim.npcs) {
          const b = before.get(n.id);
          assert.ok(Math.hypot(n.pos.x - b.x, n.pos.z - b.z) < 0.5, `${n.name} se atasca en (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) a las ${hours}${rain ? ', lloviendo' : ''}`);
          before.set(n.id, { ...n.pos });
        }
        return sim.npcs.every((n) => !n.route.length || n.spot.path); // los caminantes no paran, llueva o no
      });
      for (const n of sim.npcs) {
        const spot = spotAt(n.def, hours, rain);
        if (spot.path) continue;
        assert.ok(Math.hypot(n.pos.x - spot.at[0], n.pos.z - spot.at[1]) < 0.6 + (spot.wander ?? 0), `${n.name} no llega a las ${hours}`);
      }
    };
    goTo(true);
    goTo(false);
  }
});

test('con enemigos en la aldea manda el peligro, llueva o no', () => {
  const { sim } = game(18.4);
  sim.weather.level = 1;
  const lena = sim.npcs.find((n) => n.id === 'brisa');
  lena.alarm = true;
  sim.step();
  assert.equal(lena.spot, refuge(lena.def));
});

test('a cubierto siguen los corrillos: primero hablan de la lluvia, y en seco no la nombran', () => {
  for (const [meet, hours, at] of [['camino', 11.6, [12, 21]], ['lumbre', 18.6, [20, 25.6]]]) {
    const { sim } = game(hours, at);
    sim.timeSpeed = 0;
    assert.ok(!nextChat(meet, sim).id.startsWith('lluvia'));
    sim.weather.level = 1;
    for (const n of sim.npcs) n.spot = null;
    const said = [];
    run(sim, 30, () => { for (const e of sim.takeEvents()) if (e.t === 'gossip') said.push(e.chat); });
    assert.match(said[0] ?? 'nada', /^lluvia-/, meet);
    assert.ok(MEETINGS[meet].who.every((id) => sim.npcs.find((n) => n.id === id).spot.meet === meet));
    for (const c of CHATS) sim.setFlag(heardFlag(c));
    sim.weather.level = 0;
    for (let i = 0; i < 40; i++) assert.ok(!dailyChat(meet, sim)?.id.startsWith('d-lluvia'), 'hablan de la lluvia en seco');
  }
});

test('cada vecino comenta la lluvia una vez por chubasco, sin tapar lo que tiene que decir', () => {
  const { sim } = game(9);
  for (const { def } of sim.npcs) {
    sim.talked.add(def.id);
    sim.weather.level = 1;
    let seen;
    const ask = () => { const u = usualTalk(def, dialogFor(def, sim).lines, sim, seen); seen = u.seen; return u.lines[0]; };
    const main = ask();
    assert.equal(main, def.again[0], `${def.name}: la indicación va primero`);
    assert.equal(ask(), def.rainy);
    for (let i = 0; i < 12; i++) assert.notEqual(ask(), def.rainy, `${def.name} se repite`);
    sim.weather.level = 0;
    ask();
    sim.weather.level = DROPS + 0.1;
    assert.equal(ask(), def.rainy, 'otro chubasco, otra vez');
  }
});

test('el granero enseña lo que queda: un saco menos si lo robaron, lleno cuando vuelve el barco', () => {
  assert.equal(flourLeft(new Set()), 'poco');
  assert.equal(flourLeft(new Set(['aldea:defendida'])), 'poco');
  assert.equal(flourLeft(new Set(['aldea:saqueada'])), 'falta');
  assert.equal(flourLeft(new Set(['aldea:saqueada', 'barco:hablado'])), 'lleno');
});

// A qué distancia nota a Maren un enemigo del tipo "type", acercándola de medio en medio metro
function noticedAt(type, level, { hurt = false, at = [-60, 100] } = {}) {
  const { sim, p } = game(12, at);
  sim.timeSpeed = 0;
  sim.weather.level = level;
  sim.hurtPlayer = () => false;
  sim.enemies = [];
  for (let d = 20; d > 1; d -= 0.5) {
    const e = createEnemy(type, sim.phys, at[0], at[1]);
    if (hurt) e.hp -= 1;
    e.modeT = 5;                 // la escupebruma tarda en volver a disparar
    e.wait = 0;                  // y la candelilla
    const calm = e.mode;
    p.pos.x = at[0] + d;
    p.pos.z = at[1];
    p.pos.y = e.pos.y;
    e.facing = e.angleTo(p.pos) + 2;
    const { facing } = e;
    e.update(DT, sim);
    if (type === 'vilano' ? e.facing !== facing : e.mode !== calm) return d; // el vilano no cambia de modo: se vuelve hacia ti
  }
  return 0;
}

test('lloviendo, los enemigos notan a Maren a la mitad de distancia; heridos o bajo tierra, como siempre', () => {
  for (const type of ['crab', 'spitter', 'lobo', 'ahogado', 'losero', 'rodapiedra', 'candelilla', 'vilano', 'loba']) {
    const dry = noticedAt(type, 0);
    const wet = noticedAt(type, 1);
    assert.ok(dry >= 6, `${type} no nota a nadie en seco`);
    assert.ok(Math.abs(wet - dry / 2) <= 0.76, `${type}: ${dry} m en seco y ${wet} lloviendo`);
    assert.equal(noticedAt(type, DROPS), dry, `${type}: aún no caen gotas`);
    assert.equal(noticedAt(type, 1, { hurt: true }), dry, `${type}, herido`);
  }
  assert.equal(noticedAt('crab', 1, { at: [2000, 3] }), noticedAt('crab', 0, { at: [2000, 3] }), 'en la cripta no llueve');
});

test('quien ya te persigue no te pierde porque se ponga a llover', () => {
  const { sim, p } = game(12, [-60, 100]);
  sim.weather.level = 0;
  sim.hurtPlayer = () => false;
  const e = createEnemy('lobo', sim.phys, -46, 100);
  sim.enemies = [e];
  e.update(DT, sim);
  assert.equal(e.mode, 'chase');
  sim.weather.level = 1;
  e.update(DT, sim);
  assert.equal(e.mode, 'chase', `a ${e.distanceTo(p.pos)} m`);
});

test('en línea llueve a la vez para todos', async () => {
  server ??= await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  assert.equal(a.session.rain, 0);
  room.sim.weather.turn(true);
  room.sim.weather.level = 0.9;
  assert.ok(await a.until(() => a.session.rain > 0.85 && b.session.rain > 0.85, 3000), 'no les llega la lluvia');
  room.sim.weather.turn(false);
  room.sim.weather.level = 0;
  assert.ok(await a.until(() => a.session.rain === 0 && b.session.rain === 0, 3000), 'no escampa');
  stop?.();
});
