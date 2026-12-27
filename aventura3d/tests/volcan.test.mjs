// El Fogón: se sube andando, la lava quema sin dejarte atrapado y lo de dentro se puede recoger.

import test from 'node:test';
import assert from 'node:assert/strict';
import { startedGame } from './helpers/harness.mjs';
import { VOLCANO as V, inLava, craterDistance } from '../src/sim/volcano.js';
import { terrainHeight, reliefHeight, seaCut } from '../src/sim/terrain.js';
import { hamletHeight } from '../src/sim/hamlets-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { LESSONS } from '../src/lessons.js';
import { cleanSave } from '../src/sim/save-data.js';

const order = (mx = 0, mz = 0) => ({ mx, mz, aim: Math.PI, pitch: 0, b: 0 });
const calm = () => { const g = startedGame(); g.clearEnemies(); g.sim.spawns = []; return g.sim; };
const walk = (sim, p, [x, z], near, seconds = 40) => {
  for (let i = 0; i < seconds * 60; i++) {
    const d = Math.hypot(x - p.pos.x, z - p.pos.z);
    if (d < near) return true;
    sim.stepPlayerInput(p, order((x - p.pos.x) / d, (z - p.pos.z) / d));
    sim.step();
  }
  return false;
};

test('se sube andando desde el pie hasta la lava, y se vuelve, también cortando las curvas', () => {
  for (const cut of [0.8, 2]) { // a cuántos metros de cada curva se tuerce
    const sim = calm();
    const [p] = sim.players.values();
    p.respawn(V.trail[0][0], V.trail[0][1]);
    const { hp } = p;
    for (const t of [...V.trail, ...[...V.trail].reverse()]) assert.ok(walk(sim, p, t, cut), `no llega a ${t}: se queda en ${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)}`);
    assert.equal(p.hp, hp, 'el camino no hiere');
  }
});

test('la lava quema y te devuelve a la orilla', () => {
  const sim = calm();
  const [p] = sim.players.values();
  p.respawn(V.x, V.z + V.lavaR + 4);
  const { hp } = p;
  let hurt = null;
  for (let i = 0; i < 240 && !hurt; i++) {
    sim.stepPlayerInput(p, order(0, -1));
    hurt = sim.takeEvents().find((e) => e.t === 'hurt');
  }
  assert.equal(hurt?.why, 'lava');
  assert.equal(p.hp, hp - V.hurts);
  assert.ok(!inLava(p.pos) && craterDistance(p.pos.x, p.pos.z) > V.lavaR, 'sale de la lava');
  assert.ok(LESSONS.lava.tip && LESSONS.lava.by);
  for (let i = 0; i < 120; i++) sim.stepPlayerInput(p, order());
  assert.equal(p.hp, hp - V.hurts, 'quieto en la orilla no sigue quemándose');
});

test('lo que hay dentro está en la repisa, fuera de la lava, y las partidas antiguas lo encuentran', () => {
  const inside = WORLD.items.map(([, x, z], i) => ({ x, z, i })).filter((o) => craterDistance(o.x, o.z) < V.rim);
  assert.equal(inside.length, 5);
  // van al final de la lista: las partidas guardadas los cuentan por orden
  assert.deepEqual(inside.map((o) => o.i), [5, 4, 3, 2, 1].map((n) => WORLD.items.length - n));
  for (const o of inside) {
    assert.ok(craterDistance(o.x, o.z) > V.lavaR + 2);
    assert.ok(Math.abs(terrainHeight(o.x, o.z) - V.floor) < 1);
  }
  const save = cleanSave({ version: 2, pos: { x: 71, z: -409 }, flags: [], talked: [], region: 'Cordillera Blanca' });
  assert.ok(save, 'una partida guardada en la antigua hondonada carga');
});

test('el volcán solo cambia el relieve de su sitio', () => {
  for (let x = -600; x <= 600; x += 23) for (let z = -600; z <= 600; z += 23) {
    if (craterDistance(x, z) > 165 && seaCut(x, z) === 0) assert.equal(terrainHeight(x, z), hamletHeight(x, z, reliefHeight(x, z))); // los caseríos aplanan el suyo
  }
});
