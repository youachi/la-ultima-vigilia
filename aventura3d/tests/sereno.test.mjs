// El sereno: el farol que recorre los caminos de noche y guía a quien lo sigue sin alcanzarlo.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { ROUNDS, isLate } from '../src/sim/sereno.js';
import { Simulation } from '../src/sim/simulation.js';
import { interactionFor } from '../src/sim/interactions.js';
import { cleanSave } from '../src/sim/save-data.js';
import { terrainHeight } from '../src/sim/terrain.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

// De noche, con Maren detrás del farol y los caminos ya hechos que se pidan
function night(done = 0) {
  const g = startedGame();
  g.clearEnemies();
  for (const r of ROUNDS.slice(0, done)) g.sim.setFlag(r.flag);
  g.sim.hours = 22;
  g.sim.timeSpeed = 0;
  const [x, z] = ROUNDS[done].path[0];
  // al sur de estos dos hay un lago y casas
  g.place(...({ norte: [0, -34], lago: [4, 26] }[ROUNDS[done].id] ?? [x, z + 20]));
  g.run(0.2);
  return g;
}
// Va detrás a unos metros, como haría una persona
const follow = (g, seconds, gap = 7) => g.run(seconds, () => {
  const { sereno } = g.sim;
  const p = g.game.player.pos;
  g.lookAt(sereno.pos.x, sereno.pos.z);
  if (Math.hypot(sereno.pos.x - p.x, sereno.pos.z - p.z) > gap) g.hold('forward');
  else g.release();
  return sereno.mode === 'posado' || !sereno.out;
});

test('los cuatro caminos se pueden seguir a pie, y al final hay algo que mirar', () => {
  ROUNDS.forEach((r, i) => {
    const g = night(i);
    const { sim } = g;
    assert.equal(sim.sereno.round.id, r.id);
    assert.equal(sim.sereno.mode, 'ronda');
    const [coins, hp] = [sim.coins, sim.maxHp];
    follow(g, 150);
    assert.equal(sim.sereno.mode, 'posado', `${r.id}: no llega (${sim.sereno.s.toFixed(0)} de ${r.length.toFixed(0)} m)`);
    assert.ok(terrainHeight(r.end.x, r.end.z) > 0.3, `${r.id}: acaba en el agua`);
    g.walkTo(r.end.x, r.end.z, { seconds: 15 });
    assert.equal(interactionFor(g.game.player, sim)?.kind, 'lantern', r.id);
    g.press('interact');
    g.run(0.1);
    assert.ok(sim.has(r.flag));
    assert.equal(sim.coins - coins, r.coins ?? 0);
    assert.equal(sim.maxHp - hp, r.heart ? 2 : 0);
    assert.ok(!sim.sereno.out, 'esa noche ya no sale más');
  });
});

test('de día no está; sale de noche aunque no haya nadie cerca, y al acabar los cuatro no vuelve', () => {
  assert.deepEqual([20.9, 21, 0, 4.9, 5].map(isLate), [false, true, true, true, false]);
  const sim = new Simulation({ phys: makePhysics() });
  sim.addPlayer({ name: 'Maren', pos: { x: 300, z: 300 } });
  const go = (h) => { sim.hours = h; for (let i = 0; i < 300; i++) sim.step(); };
  go(12);
  assert.ok(!sim.sereno.out);
  go(22);
  assert.equal(sim.sereno.mode, 'ronda');
  assert.ok(sim.sereno.s > 5, 'está parado');
  go(6);
  assert.ok(!sim.sereno.out);
  for (const r of ROUNDS) sim.setFlag(r.flag);
  go(22);
  assert.ok(!sim.sereno.out);
});

test('si lo alcanzan se apaga hasta la noche siguiente, y no se pierde nada', () => {
  const g = night();
  const { sim } = g;
  g.run(40, () => { // corriendo derecha hacia él
    g.hold('forward', 'sprint');
    g.game.player.stamina = 100;
    g.lookAt(sim.sereno.pos.x, sim.sereno.pos.z);
    return !sim.sereno.out;
  });
  g.release();
  assert.ok(!sim.sereno.out && !sim.has(ROUNDS[0].flag));
  g.run(5);
  assert.ok(!sim.sereno.out, 'vuelve la misma noche');
  g.place(0, 34); // de vuelta en la aldea
  sim.passTime(12.5);
  g.run(0.2);
  sim.passTime(22);
  g.run(0.2);
  assert.equal(sim.sereno.mode, 'ronda');
  assert.equal(sim.sereno.round.id, ROUNDS[0].id);
});

test('espera a quien se queda atrás, rodea a quien se le pone delante y, si lo dejan solo, vuelve', () => {
  const g = night(3); // el camino más largo
  const { sim } = g;
  const p = g.game.player;
  follow(g, 10);
  assert.ok(sim.sereno.s > 10);
  g.release();
  g.run(8);
  assert.equal(sim.sereno.mode, 'espera');
  const { s, pos, facing } = sim.sereno;
  g.run(3);
  assert.equal(sim.sereno.s, s);
  const at = { x: pos.x - Math.sin(facing) * 6, z: pos.z - Math.cos(facing) * 6 };
  g.place(at.x, at.z);
  let closest = Infinity;
  g.run(5, () => { closest = Math.min(closest, Math.hypot(pos.x - at.x, pos.z - at.z)); });
  assert.ok(sim.sereno.out && sim.sereno.s > s + 9, `se queda parado o se apaga: ${sim.sereno.mode} ${s.toFixed(1)} -> ${sim.sereno.s.toFixed(1)}, a ${closest.toFixed(2)} m`);
  assert.ok(closest > 1.5, `la atraviesa (${closest.toFixed(1)} m)`);
  const reached = sim.sereno.s;
  g.place(200, 200);
  g.run(24);
  assert.equal(sim.sereno.mode, 'ronda');
  assert.ok(sim.sereno.s < reached);
  assert.ok(p.active);
});

test('a su luz los enemigos no atacan, salvo a quien saca la espada', () => {
  const g = night();
  const { sim } = g;
  const p = g.game.player;
  follow(g, 25);
  g.release();
  assert.equal(sim.nearestTarget(p.pos).player, null);
  p.attackT = 0.1;
  assert.equal(sim.nearestTarget(p.pos).player, p);
  p.attackT = -1;
  sim.sereno.leave();
  assert.equal(sim.nearestTarget(p.pos).player, p);
});

test('lo encontrado se guarda, y una partida antigua empieza por el primer camino', () => {
  const g = night(1);
  const back = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 2, ...g.sim.toSave() }) });
  back.addPlayer({ name: 'Maren' });
  back.hours = 23;
  back.step();
  assert.equal(back.sereno.round.id, ROUNDS[1].id);
  const old = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 1, pos: { x: 0, z: 34 }, hours: 23 }) });
  old.addPlayer({ name: 'Maren' });
  old.step();
  assert.equal(old.sereno.round.id, ROUNDS[0].id);
});

test('en línea se ve de lejos, y quien está al lado puede mirar qué alumbra', async () => {
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  const { end, path, flag, length } = ROUNDS[0];
  sim.moveTo(pa, path[0][0], path[0][1] + 120, 0);
  sim.moveTo(pb, 400, 175, 0);
  sim.hours = 23;
  assert.ok(await a.until(() => a.session.sereno.out, 4000), 'no se ve a 120 m');
  assert.ok(!b.session.sereno.out, 'se envía a quien no puede verlo');
  sim.sereno.s = length - 1;
  sim.sereno.place();
  sim.moveTo(pa, end.x - 5, end.z, 0);
  assert.ok(await a.until(() => a.session.sereno.mode === 'posado', 5000), 'no llega');
  sim.moveTo(pa, end.x - 1, end.z, 0);
  assert.ok(await a.until(() => interactionFor(a.session.me, a.session)?.kind === 'lantern', 4000), 'no sale el aviso');
  const it = interactionFor(pa, sim);
  assert.equal(it?.kind, 'lantern');
  sim.interact(pa);
  assert.ok(await b.until(() => b.session.flags.has(flag), 4000), 'el resto del grupo no lo recibe');
  assert.ok(await a.until(() => !a.session.sereno.out, 4000));
  stop();
});
