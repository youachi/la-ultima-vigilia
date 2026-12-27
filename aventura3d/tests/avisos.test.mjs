// Los avisos del grupo (V): señalar un enemigo, un cofre o un sitio, saludar, pedir ayuda y contestar.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, startedGame, makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots, sleep } from './helpers/robots.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { CHALLENGES, chestFlag } from '../src/sim/challenges-data.js';
import { PLACES, placeChestFlag } from '../src/sim/places-data.js';
import { chestSpot, placesFound } from '../src/sim/places.js';
import { ENEMY_TYPES } from '../src/sim/enemies.js';
import { LESSONS } from '../src/lessons.js';
import { settings, changeSettings } from '../src/settings.js';

const server = await testServer();
after(() => server.close());
afterEach(() => { stopRobots(); changeSettings({ keys: {} }); });

// Dos personas en la isla, sin enemigos
function pair() {
  const sim = new Simulation({ phys: makePhysics(), solo: false });
  sim.enemies = [];
  sim.spawns = [];
  const a = sim.addPlayer({ name: 'Ada', look: 0 });
  const b = sim.addPlayer({ name: 'Bea', look: 1 });
  a.respawn(0, 60);
  b.respawn(6, 60);
  const said = (p, aim) => {
    for (let i = 0; i < 60; i++) sim.step();
    sim.takeEvents();
    sim.call(p, aim);
    return sim.takeEvents().find((e) => e.t === 'call');
  };
  return { sim, a, b, said };
}

test('se señala un enemigo, un sitio o un cofre cerrado; el abierto ya no', () => {
  const { sim, a, said } = pair();
  const wolf = sim.addEnemy('lobo', 0, 100);
  const c = said(a, { foe: wolf.id });
  assert.deepEqual([c.what, c.foe, c.id, c.p], ['foe', 'lobo', wolf.id, a.id]);
  const to = Math.atan2(-(wolf.pos.x - a.pos.x), -(wolf.pos.z - a.pos.z));
  assert.ok(Math.cos(a.facing - to) > 0.999, 'se vuelve hacia él');
  assert.equal(said(a, { at: [10, 1, 70] }).what, 'here');
  for (const [spot, flag] of [[chestSpot(PLACES[0]), placeChestFlag(PLACES[0])], [CHALLENGES[0].chest, chestFlag(CHALLENGES[0])]]) {
    a.respawn(spot.x + 8, spot.z);
    const at = [spot.x + 1, 2, spot.z];
    assert.equal(said(a, { at }).what, 'chest');
    sim.setFlag(flag);
    assert.equal(said(a, { at }).what, 'here');
  }
});

test('a un compañero en pie se le saluda; si avisa o cae, se le contesta', () => {
  const { a, b, said } = pair();
  assert.equal(said(b, { mate: a.id }).what, 'hey');
  assert.equal(said(b, { to: a.id }), undefined, 'no ha avisado de nada');
  said(a, { at: [10, 1, 70] });
  const c = said(b, { to: a.id });
  assert.deepEqual([c.what, c.id], ['coming', a.id]);
  assert.equal(said(a, { to: b.id }), undefined, 'a un «voy» no se le contesta');
  a.down = 30;
  assert.equal(said(a, { at: [10, 1, 70] }).what, 'help', 'en el suelo, siempre se pide ayuda');
  assert.equal(said(b, { mate: a.id }).what, 'coming');
});

test('no se puede avisar sin parar, ni de lo que no existe o queda lejos', () => {
  const { sim, a, said } = pair();
  assert.ok(said(a, { at: [10, 1, 70] }));
  sim.call(a, { at: [10, 1, 70] });
  assert.equal(sim.takeEvents().filter((e) => e.t === 'call').length, 0);
  for (const bad of [null, undefined, 3, 'x', {}, [], { at: null }, { at: [1, 2] }, { at: [1, 'x', 2] }, { at: [NaN, 0, 0] }, { at: [900, 0, 0] }, { foe: 9999 }, { foe: null }, { mate: 77 }, { to: a.id }, { mate: a.id }]) {
    assert.equal(said(a, bad), undefined, JSON.stringify(bad));
  }
  a.dead = true;
  assert.equal(said(a, { at: [10, 1, 70] }), undefined);
});

test('todo enemigo tiene nombre para avisar de él', () => {
  for (const type of ENEMY_TYPES()) assert.ok(LESSONS[type]?.by, type);
});

test('en solitario la tecla no hace nada', () => {
  const g = startedGame();
  g.press('call');
  g.run(0.5);
  assert.equal(g.game.calls.live.size, 0);
});

test('en línea: el otro lo ve con el nombre, la señal sigue al enemigo y se va con él, y apuntar a ella contesta', async () => {
  const { robots: [ada, bea], room } = await party(server, 2);
  const { sim } = room;
  sim.enemies = [];
  sim.spawns = [];
  const [pa, pb] = [...sim.players.values()];
  pa.respawn(0, 60);
  pb.respawn(3, 60);
  const crab = sim.addEnemy('crab', 0, 80);
  await ada.until(() => ada.session.enemies.length && bea.session.enemies.length);
  // la partida de Bea, con sus pantallas
  const g = makeGame();
  const { game } = g;
  clearInterval(bea.timer); // desde ahora la mueve el juego, no el robot
  game.enterOnline(bea.session);
  const play = async (seconds, done) => {
    for (let t = 0; t < seconds; t += 1 / 60) { g.step(); await sleep(8); if (done?.()) return true; }
    return !done;
  };
  ada.session.call({ foe: crab.id });
  assert.ok(await play(4, () => game.calls.live.size === 1), 'llega');
  const [c] = game.calls.list();
  assert.equal(c.text, 'R1: ¡Cuidado, un cangrejo acorazado!');
  assert.ok(Math.hypot(c.x - crab.pos.x, c.z - crab.pos.z) < 2);
  // Bea mira hacia la señal y pulsa
  game.camera.position.set(3, 3, 55);
  game.draw = () => {};
  game.input.yaw = Math.atan2(-(c.x - 3), -(c.z - 55));
  game.input.pitch = Math.atan2(c.y - 3, Math.hypot(c.x - 3, c.z - 55));
  assert.deepEqual(game.calls.aim(), { to: ada.session.id });
  g.press('call');
  await ada.until(() => ada.events.some((e) => e.t === 'call' && e.what === 'coming'));
  const back = ada.events.find((e) => e.t === 'call' && e.what === 'coming');
  assert.deepEqual([back.p, back.id], [bea.session.id, ada.session.id]);
  // el enemigo desaparece: su señal, también
  sim.enemies = [];
  assert.ok(await play(4, () => !game.calls.list().some((q) => q.what === 'foe')), 'se va con el enemigo');
});

test('una tecla que ya se había elegido para otra cosa manda sobre la de fábrica de avisar', async () => {
  const { Input } = await import('../src/input.js');
  const input = new Input(document.createElement('canvas'));
  assert.equal(input.bindings.KeyV, 'call');
  changeSettings({ keys: { jump: 'KeyV' } }); // guardada antes de que existieran los avisos
  assert.equal(settings.keys.jump, 'KeyV');
  assert.equal(input.bindings.KeyV, 'jump');
});

test('en línea: cuando llega el aviso de un lugar descubierto, ya está contado', async () => {
  const { robots: [ada], room } = await party(server, 1);
  const { session } = ada;
  let counted = null;
  const receive = session.receive.bind(session);
  session.receive = (msg) => {
    receive(msg);
    if (msg.k === 'ev' && msg.e.some((e) => e.t === 'place')) counted = placesFound(session);
  };
  const [p] = [...room.sim.players.values()];
  for (const [i, q] of PLACES.slice(0, 3).entries()) {
    counted = null;
    const c = chestSpot(q);
    p.respawn(c.x + 1.5, c.z);
    assert.ok(await ada.until(() => counted !== null), q.name);
    assert.equal(counted, i + 1);
  }
});
