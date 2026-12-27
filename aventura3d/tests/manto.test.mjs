// El manto de niebla (sim/mantle.js): quién lo lleva, qué se lo quita y cómo llega en línea.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics, startedGame } from './helpers/harness.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { cleanSave } from '../src/sim/save-data.js';
import { encodeEnemy, decodeEnemy } from '../src/net/protocol.js';
import { NO_CMD } from '../src/sim/player.js';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { SHREDS, TORN_STUN, wrapMantle } from '../src/sim/mantle.js';

let server = null;
after(async () => { stopRobots(); await server?.close(); });

const WEAR = ['crab', 'lobo', 'ahogado'];
const make = (flags = [], extra = {}) => new Simulation({ phys: makePhysics(), save: { flags }, ...extra });
const wrapped = (sim) => sim.enemies.filter((e) => e.mantle);

// Maren en campo abierto con un enemigo envuelto, que no se mueve de donde está
function duel(type, flags = ['faro']) {
  const sim = make(flags);
  sim.timeSpeed = 0;
  sim.enemies = [];
  sim.spawns = [];
  const p = sim.addPlayer({ name: 'Ana' });
  p.respawn(24, 34);
  const e = sim.addEnemy(type, 24, 32.4);
  wrapMantle(e);
  const hit = (kind, o) => { e.flash = 0; return sim.hitEnemy(e, 1, p.pos.x, p.pos.z, kind, p, o); };
  return { sim, p, e, hit, seen: () => sim.takeEvents().map((q) => q.t) };
}

test('sin faro no hay mantos; con uno, a lo sumo uno por lugar; con los dos, todos los que pueden', () => {
  assert.equal(wrapped(make()).length, 0);
  const one = make(['faro']);
  const both = make(['faro', 'poniente']);
  const places = one.spawns.filter((s) => s.enemy?.mantle).map((s) => s.place);
  assert.ok(places.length > 15, `solo ${places.length}`);
  assert.equal(new Set(places).size, places.length, 'dos en el mismo lugar');
  assert.ok(wrapped(both).length > places.length);
  for (const s of both.spawns) if (s.enemy) assert.equal(!!s.enemy.mantle, !!s.place && WEAR.includes(s.type), `${s.type} en ${s.place}`);
});

test('al encender el faro a mitad de partida se envuelven los que nadie mira', () => {
  const sim = make();
  const p = sim.addPlayer({ name: 'Ana' });
  const s = sim.spawns.find((q) => q.place === 'brava');
  p.respawn(s.x, s.z + 20);
  p.calm = 99;
  sim.setFlag('faro');
  for (let i = 0; i < 40; i++) sim.step();
  assert.equal(s.enemy.mantle, 0, 'delante de Maren, no');
  assert.ok(wrapped(sim).length > 15);
  p.respawn(0, 34);
  for (let i = 0; i < 40; i++) sim.step();
  assert.equal(s.enemy.mantle, SHREDS);
});

test('las flechas no lo atraviesan, y tres espadazos lo deshacen sin herir', () => {
  for (const type of WEAR) {
    const { e, hit, seen } = duel(type);
    const { damage, hp } = e;
    for (let i = 0; i < 6; i++) assert.equal(hit('arrow'), false);
    assert.equal(e.mantle, SHREDS);
    assert.equal(e.mode, 'chase', 'pero se da cuenta');
    assert.equal(hit('sword'), false);
    assert.equal(hit('sword'), false);
    assert.equal(e.mantle, 1);
    seen();
    assert.equal(hit('sword'), true);
    assert.deepEqual([e.mantle, e.hp, e.stun, e.damage], [0, hp, TORN_STUN, damage - 1]);
    assert.ok(seen().includes('torn'));
    assert.equal(hit('sword'), true);
    assert.equal(e.hp, hp - 1, 'sin manto se le hiere como siempre');
  }
});

test('la pólvora y devolver una esquiva lo deshacen de una vez y hieren; la onda del Anillo, sin herir', () => {
  for (const [kind, o, hurts] of [['bomb', {}, 1], ['sword', { counter: true }, 1], ['sword', { echo: true }, 0]]) {
    const { e, hit } = duel('crab');
    assert.equal(hit(kind, o), true);
    assert.equal(e.mantle, 0);
    assert.equal(e.hp, e.maxHp - hurts, `${kind} ${JSON.stringify(o)}`);
  }
});

test('envuelto pega más fuerte, y deja siempre una moneda', () => {
  const { sim, p, e, hit } = duel('crab');
  p.invuln = 0;
  const { hp } = p;
  for (let i = 0; i < 240 && p.hp === hp; i++) { sim.stepPlayerInput(p, NO_CMD); sim.step(); }
  assert.equal(hp - p.hp, 3);
  hit('bomb');
  sim.pickups = []; // sin las del mapa
  while (!e.dead) hit('sword');
  assert.deepEqual(sim.pickups.map((i) => i.kind), ['coin']);
});

test('no se guarda: una partida guardada con el faro encendido carga, y los mantos salen solos', () => {
  const back = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 1, pos: { x: 0, z: 34 }, flags: ['cripta', 'luz', 'faro'] }) });
  assert.ok(wrapped(back).length > 15);
  assert.ok(!('mantle' in back.toSave()));
});

test('por la red llegan los jirones que le quedan, sin estropear lo demás', () => {
  const { e } = duel('lobo');
  for (const n of [3, 2, 1, 0]) {
    for (const flash of [0, 0.2]) {
      Object.assign(e, { mantle: n, flash });
      const d = decodeEnemy(JSON.parse(JSON.stringify(encodeEnemy(e))));
      assert.deepEqual([d.mantle, d.flash > 0, d.onGround], [n, flash > 0, e.body.onGround]);
    }
  }
});

test('en el juego, el primer golpe que se traga la niebla explica cómo quitarla', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const e = g.addEnemy('crab', 24, 32.4);
  e.update = () => null;
  wrapMantle(e);
  g.game.player.facing = 0;
  g.press('attack');
  g.run(0.6);
  assert.equal(e.mantle, SHREDS - 1);
  assert.equal(g.game.taughtMantle, true);
  assert.match(document.getElementById('toast').textContent, /pólvora/);
});

test('en línea todos ven el manto, y entre dos se quita igual', async () => {
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  sim.enemies = [];
  sim.moveTo(pa, 24, 34, 0);
  sim.moveTo(pb, 25, 34, 0);
  const e = sim.addEnemy('crab', 24, 30);
  e.update = () => null;
  wrapMantle(e);
  const left = (r) => r.session.enemies.find((q) => q.id === e.id)?.mantle;
  assert.ok(await b.until(() => left(a) === SHREDS && left(b) === SHREDS, 4000), 'no se ve');
  sim.hitEnemy(e, 1, 24, 34, 'sword', pa);
  sim.hitEnemy(e, 1, 25, 34, 'sword', pb);
  assert.ok(await b.until(() => left(a) === 1 && left(b) === 1, 4000), 'los golpes de los dos no se suman');
  sim.hitEnemy(e, 1, 24, 34, 'bomb', pa);
  assert.ok(await b.until(() => left(b) === 0, 4000), 'no se ve que se ha deshecho');
  stop();
});
