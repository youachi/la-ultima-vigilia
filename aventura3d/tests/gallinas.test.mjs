// Las gallinas de la aldea: si llueve corren a cubierto y, al escampar, vuelven a lo suyo. Desde que se pueden acariciar las mueve
// la partida (sim/wildlife.js), como a los demás animales
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics } from './helpers/harness.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { buildSolids } from '../src/sim/world-gen.js';
import { NO_CMD } from '../src/sim/player.js';

const DT = 1 / 60;
const far = (h, { x, z }) => Math.hypot(h.pos.x - x, h.pos.z - z);
const roofOf = (h) => ({ x: h.head.roof[0], z: h.head.roof[1] });
function make() {
  const sim = new Simulation({ phys: makePhysics() });
  const p = sim.addPlayer({ name: 'Maren' });
  sim.enemies = [];
  sim.hours = 11;
  sim.timeSpeed = 0;
  sim.weather.step = () => {};
  sim.moveTo(p, 9, 36, 0);
  return { sim, p, list: sim.wildlife.list.filter((a) => a.head.roof) };
}
function run({ sim, p }, seconds, rain, each) {
  sim.weather.on = rain;
  sim.weather.level = rain ? 1 : 0;
  for (let t = 0; t < seconds; t += DT) { sim.stepPlayerInput(p, NO_CMD); sim.step(DT); each?.(); }
}

test('con lluvia, cada gallina llega a su techo sin atravesar nada y se queda; al escampar, vuelve', () => {
  const solids = buildSolids([], []).filter((s) => !s.roof); // paredes, vallas, postes, cajas y barriles
  const boxes = solids.filter((s) => s.kind === 'box');
  const cylinders = solids.filter((s) => s.kind === 'cyl');
  const g = make();
  assert.equal(g.list.length, 5);
  run(g, 5, false);
  const free = () => {
    for (const { pos: { x, z } } of g.list) {
      assert.ok(!boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ), `dentro de algo en ${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.ok(!cylinders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r), `dentro de algo en ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  };
  run(g, 20, true, free);
  g.list.forEach((h, i) => { assert.ok(far(h, roofOf(h)) < 0.45, `la ${i} no ha llegado`); assert.equal(h.mode, 'echado', 'no se echa'); });
  run(g, 60, false, free);
  g.list.forEach((h, i) => { assert.ok(far(h, h.head.center) < h.head.roam * 1.6 + 0.5, `la ${i} no ha vuelto`); });
});

test('si las espantas bajo techo, vuelven', () => {
  const g = make();
  run(g, 20, true);
  const [h] = g.list;
  g.sim.wildlife.scare(g.sim, h, { x: h.pos.x + 0.5, z: h.pos.z - 1 });
  run(g, 1, true);
  assert.ok(far(h, roofOf(h)) > 0.5, 'no se espanta');
  run(g, 9, true);
  assert.ok(far(h, roofOf(h)) < 0.45, 'no vuelve');
});
