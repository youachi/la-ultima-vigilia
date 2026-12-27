// El barco: con un faro ronda de noche y se va; con los dos, entra cada día por el río y amarra.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { shipAt, hornBetween, isMoored, SKIPPER, BERTH, SHIP } from '../src/sim/ship.js';
import { interactionFor } from '../src/sim/interactions.js';
import { Simulation } from '../src/sim/simulation.js';
import { cleanSave } from '../src/sim/save-data.js';
import { terrainHeight } from '../src/sim/terrain.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

const having = (...flags) => (f) => flags.includes(f);
const ONE = having('faro');
const BOTH = having('faro', 'poniente');
const STEP = 1 / 240; // un cuarto de segundo real
function* day(has) { for (let h = 0; h < 24; h += STEP) yield [h, shipAt(h, has)]; }

test('sin faros no hay barco; con uno, solo de noche y sin acercarse; con los dos, amarra de 12 a 17', () => {
  for (const [, s] of day(having())) assert.equal(s, null);
  let seen = 0;
  for (const [h, s] of day(ONE)) {
    if (!s) continue;
    seen++;
    assert.ok(h > 21 || h < 5, `con un faro se le ve a las ${h.toFixed(1)}`);
    assert.ok(Math.hypot(s.x, s.z) > 700, 'con un solo faro no se atreve a acercarse');
  }
  assert.ok(seen * STEP > 3, 'pasa muy poco tiempo a la vista');
  for (const [h, s] of day(BOTH)) assert.equal(!!s?.moored, isMoored(h, BOTH), `a las ${h.toFixed(3)}`);
  assert.ok(shipAt(15, BOTH).moored);
});

test('navega siempre por agua honda, sin saltos y sin tocar nada', () => {
  const phys = makePhysics();
  for (const has of [ONE, BOTH]) {
    let last = null;
    for (const [h, s] of day(has)) {
      if (s) {
        for (const [along, side] of [[-0.45, 0], [0, -0.45], [0, 0], [0, 0.45], [0.45, 0]]) {
          const x = s.x + Math.cos(s.turn) * along * SHIP.long + Math.sin(s.turn) * side * SHIP.wide;
          const z = s.z - Math.sin(s.turn) * along * SHIP.long + Math.cos(s.turn) * side * SHIP.wide;
          assert.ok(terrainHeight(x, z) < -0.9, `encalla en ${x.toFixed(0)}, ${z.toFixed(0)}`);
          assert.ok(!phys.blocked(x, 0.3, z), `choca en ${x.toFixed(1)}, ${z.toFixed(1)} a las ${h.toFixed(2)}`);
        }
        if (last) {
          assert.ok(Math.hypot(s.x - last.x, s.z - last.z) < 1.7, `salta a las ${h.toFixed(2)}`);
          const turn = Math.abs(Math.atan2(Math.sin(s.turn - last.turn), Math.cos(s.turn - last.turn)));
          assert.ok(turn < 0.2, `gira de golpe a las ${h.toFixed(2)}: ${turn.toFixed(2)}`);
        }
      }
      last = s;
    }
  }
});

test('toca la bocina dos veces en cada viaje', () => {
  for (const has of [ONE, BOTH]) {
    let n = 0;
    for (let i = 0; i < 24 * 240; i++) if (hornBetween(i * STEP, ((i + 1) * STEP) % 24, has)) n++;
    assert.equal(n, 2);
  }
  assert.ok(!hornBetween(3, 9, having()));
});

// Partida con los dos faros encendidos y Maren en la pasarela
function atPier(hours, ...flags) {
  const g = startedGame();
  g.clearEnemies();
  for (const f of ['faro', 'poniente', ...flags]) g.sim.setFlag(f);
  g.sim.hours = hours;
  g.sim.timeSpeed = 0;
  g.run(0.1);
  g.place(SKIPPER.x + 1.8, SKIPPER.z);
  g.run(0.2);
  return g;
}
const read = (g) => { for (let i = 0; i < 60 && g.game.state === 'dialog'; i++) { g.press('interact'); g.run(0.1); } };

test('amarrado se habla con la patrona, paga una sola vez y se guarda', () => {
  const g = atPier(14);
  const { sim } = g;
  assert.equal(interactionFor(g.game.player, sim)?.kind, 'skipper');
  const { coins } = sim;
  g.press('interact');
  assert.equal(g.game.state, 'dialog');
  read(g);
  assert.equal(g.game.state, 'play');
  assert.ok(sim.has(SKIPPER.flag));
  assert.equal(sim.coins, coins + SKIPPER.pay);
  g.press('interact');
  read(g);
  assert.equal(sim.coins, coins + SKIPPER.pay);
  const back = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 2, ...sim.toSave() }) });
  assert.ok(back.has(SKIPPER.flag));
});

test('si se corta la charla no cuenta, y cuando el barco zarpa ya no hay con quién hablar', () => {
  const g = atPier(14);
  const { sim } = g;
  const { coins } = sim;
  sim.interact(g.game.player);
  sim.endTalk(g.game.player, true);
  assert.ok(!sim.has(SKIPPER.flag) && sim.coins === coins);
  sim.hours = 17.5;
  sim.step();
  assert.equal(interactionFor(g.game.player, sim), null);
  assert.equal(sim.phys.docked, null);
});

test('al barco amarrado se puede subir, y al zarpar se nada', () => {
  const g = atPier(14);
  const p = g.game.player;
  const { phys } = g.game.session;
  assert.ok(phys.groundAt(BERTH.x, BERTH.z, 2) > 0.5);
  g.place(BERTH.x, BERTH.z);
  g.run(0.5);
  assert.ok(!p.body.swimming && p.pos.y > 0.5);
  g.sim.hours = 17.2;
  g.run(2);
  assert.ok(p.body.swimming);
});

test('una partida antigua con los dos faros encendidos también tiene barco', () => {
  const sim = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 1, pos: { x: -45, z: -16 }, hours: 13, flags: ['faro', 'poniente'] }) });
  const p = sim.addPlayer({ name: 'Maren' });
  sim.step();
  sim.moveTo(p, SKIPPER.x + 1.5, SKIPPER.z, 0);
  assert.equal(interactionFor(p, sim)?.kind, 'skipper');
});

test('en línea, todos lo ven en el mismo sitio, y la paga es del grupo', async () => {
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  for (const f of ['faro', 'poniente']) sim.setFlag(f);
  sim.hours = 14;
  const pa = sim.players.get(a.me.id);
  sim.moveTo(pa, SKIPPER.x + 1.8, SKIPPER.z, 0);
  assert.ok(await a.until(() => interactionFor(a.session.me, a.session)?.kind === 'skipper', 4000), 'no sale el aviso');
  assert.ok(a.session.phys.docked && b.session.phys.docked, 'el navegador no choca con el barco');
  const coins = sim.coins;
  sim.interact(pa);
  assert.equal(pa.talkingTo, 'patrona');
  sim.endTalk(pa);
  assert.ok(await b.until(() => b.session.flags.has(SKIPPER.flag) && b.session.coins === coins + SKIPPER.pay, 4000));
  sim.hours = 10.5;
  assert.ok(await b.until(() => !b.session.phys.docked, 4000));
  const [s, c] = [sim, b.session].map((q) => shipAt(q.hours, (f) => q.flags.has(f)));
  assert.ok(Math.hypot(s.x - c.x, s.z - c.z) < 3, 'cada uno lo ve en un sitio');
  stop();
});
