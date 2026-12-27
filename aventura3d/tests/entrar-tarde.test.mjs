// Entrar en una partida que ya ha empezado: dónde aparece quien llega y qué se le cuenta (campfires.js joinPoint, recap.js).
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots, Robot } from './helpers/robots.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { CAMPFIRES, DANGER, fireFlag } from '../src/sim/campfires.js';
import { DUNGEON as D, inDungeon } from '../src/sim/dungeon-data.js';
import { PONIENTE } from '../src/sim/poniente-data.js';
import { PLACES } from '../src/sim/places-data.js';
import { terrainHeight } from '../src/sim/terrain.js';
import { WORLD } from '../src/sim/world-data.js';
import { recap } from '../src/recap.js';

const server = await testServer();
after(() => server.close());
afterEach(stopRobots);

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function island() {
  const sim = new Simulation({ phys: makePhysics(), solo: false });
  sim.enemies = [];
  sim.spawns = [];
  const ada = sim.addPlayer({ name: 'Ada' });
  const arrive = () => sim.addPlayer({ name: 'Bea', late: true });
  return { sim, ada, arrive };
}

test('aparece en el suelo al lado de un compañero, mirándolo y a salvo un momento', () => {
  const { sim, ada } = island();
  for (const at of [{ x: 120, z: 256 }, { x: -60, z: 100 }, { x: 0, z: 60 }, WORLD.start, ...PLACES.slice(0, 12)]) {
    ada.respawn(at.x, at.z);
    const others = [1, 2, 3].map(() => sim.addPlayer({ name: 'Bea', late: true }));
    for (const p of others) {
      assert.ok(dist(p.pos, ada.pos) < 15, `a ${dist(p.pos, ada.pos).toFixed(1)} m en ${at.x}, ${at.z}`);
      const to = Math.atan2(-(ada.pos.x - p.pos.x), -(ada.pos.z - p.pos.z));
      assert.ok(Math.cos(p.facing - to) > 0.99);
      assert.ok(p.pos.y - terrainHeight(p.pos.x, p.pos.z) < 0.6, 'ni en un tejado ni en una losa de la Torre');
      assert.ok(p.invuln > 2 && !p.swimming);
    }
    for (const p of others) sim.removePlayer(p.id);
  }
});

test('si el grupo está en una cripta, aparece a la entrada de la suya', () => {
  for (const c of D.crypts) {
    const { ada, arrive } = island();
    ada.respawn(c.boss.x, c.boss.z);
    const p = arrive();
    assert.ok(inDungeon(p.pos.x) && dist(p.pos, c.inside) < 3, c.id);
  }
});

test('si están peleando, en la hoguera encendida más cercana; con uno tranquilo, junto a él', () => {
  const { sim, ada, arrive } = island();
  const f = CAMPFIRES[3];
  sim.setFlag(fireFlag(f.id));
  ada.respawn(f.x + 45, f.z);
  sim.addEnemy('lobo', ada.pos.x + 6, ada.pos.z);
  const p = arrive();
  assert.ok(dist(p.pos, f) < 8, 'junto al fuego');
  assert.equal(sim.fire, 'aldea', 'no cambia dónde se vuelve al caer');
  sim.removePlayer(p.id);
  const cloe = sim.addPlayer({ name: 'Cloe' });
  cloe.respawn(0, 60);
  assert.ok(dist(arrive().pos, cloe.pos) < DANGER);
});

test('un desconectado no cuenta, y sin nadie más se sale de donde siempre', () => {
  const { ada, arrive } = island();
  ada.respawn(120, 256);
  ada.away = true;
  assert.ok(dist(arrive().pos, WORLD.start) < 5);
});

test('lo que se le cuenta sigue la historia, y a quien vuelve de un corte no se le cuenta nada', () => {
  const s = { id: 2, arrival: 'tarde', flags: new Set(), talked: new Set(), members: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bea' }, { id: 3, name: 'Cloe' }] };
  const seen = new Set([recap(s).text]);
  assert.equal(recap(s).title, 'Te unes a Ada y Cloe');
  for (const f of ['cripta', 'luz', 'faro', PONIENTE.enter, PONIENTE.ember, 'poniente']) { s.flags.add(f); seen.add(recap(s).text); }
  assert.equal(seen.size, 7, 'una frase distinta en cada momento');
  s.flags.add('arco');
  assert.match(recap(s).text, /Llevas el arco: se usa con/);
  s.flags.add('bombas');
  assert.match(recap(s).text, /el arco y la pólvora: se usan con .+ y se eligen con/);
  s.arrival = 'inicio';
  assert.match(recap(s).title, /^La partida sigue/);
  s.flags.clear();
  assert.equal(recap(s), null, 'una partida nueva no tiene nada que contar');
  s.arrival = null;
  s.flags.add('faro');
  assert.equal(recap(s), null);
});

test('en línea: quien entra tarde aparece con el grupo; quien vuelve de un corte sigue donde estaba', async () => {
  const { robots: [a], room } = await party(server, 1);
  room.sim.enemies = [];
  room.sim.spawns = [];
  room.sim.setFlag('faro');
  const ada = [...room.sim.players.values()][0];
  assert.equal(a.session.arrival, 'inicio');
  ada.respawn(120, 256);
  const b = new Robot(server, { name: 'Bea', look: 1 });
  try {
    await b.join(a.code);
    assert.ok(await b.until(() => b.session.buffer.length > 3));
    assert.equal(b.session.arrival, 'tarde');
    assert.ok(dist(b.me.pos, ada.pos) < 8);
    assert.equal(recap(b.session).title, 'Te unes a R1');
    // un corte: el mismo sitio, aunque el grupo se haya ido lejos
    const bea = room.sim.players.get(b.me.id);
    ada.respawn(0, 60);
    const before = { ...bea.pos };
    b.connection.drop();
    assert.ok(await b.until(() => b.connection.state === 'reconectando'));
    assert.ok(await b.until(() => b.connection.state === 'dentro'));
    assert.ok(dist(bea.pos, before) < 1);
  } finally { b.stop(); }
});
