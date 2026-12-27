// La isla recortada: el mar solo se ha llevado sitio vacío.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terrainHeight, seaCut, slopeAt } from '../src/sim/terrain.js';
import { REACH } from '../src/sim/coast-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { HAMLETS, LANES } from '../src/sim/hamlets-data.js';
import { BRIDGE } from '../src/sim/hamlets-more-data.js';
import { HOUSES } from '../src/sim/village-data.js';
import { PLACES } from '../src/sim/places-data.js';
import { CHALLENGES } from '../src/sim/challenges-data.js';
import { CAMPFIRES } from '../src/sim/campfires.js';
import { ELITES } from '../src/sim/elites-data.js';
import { HEADS } from '../src/sim/wildlife-data.js';
import { ROUNDS } from '../src/sim/sereno.js';
import { GOATS } from '../src/sim/flock.js';
import { VOLCANO } from '../src/sim/volcano.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { generateTrees, generateRocks } from '../src/sim/world-gen.js';
import { moveBody } from '../src/sim/physics.js';
import { makePhysics } from './helpers/harness.mjs';

// Todos los puntos { x, z } que haya dentro de unos datos
function points(data, out = []) {
  if (!data || typeof data !== 'object') return out;
  if (Number.isFinite(data.x) && Number.isFinite(data.z)) out.push([data.x, data.z]);
  for (const v of Object.values(data)) points(v, out);
  return out;
}

test('nada de lo que había en la isla ha perdido el suelo', () => {
  const all = [
    ...WORLD.enemies.map(([, x, z]) => [x, z]), ...WORLD.items.map(([, x, z]) => [x, z]), ...WORLD.roads.flat(), ...LANES.flat(), ...VOLCANO.trail.map(([x, z]) => [x, z]),
    ...points([WORLD.ruins, WORLD.lighthouses, WORLD.props, HOUSES, HAMLETS.map(({ x, z }) => ({ x, z })), HEADS]), ...NPCS.flatMap((n) => n.day.flatMap((d) => [d.at, ...(d.path ?? [])])),
    ...points([PLACES, CHALLENGES, CAMPFIRES, ELITES, ROUNDS, GOATS]).filter(([x, z]) => Math.hypot(x, z) < 700),
  ];
  assert.ok(all.length > 600);
  for (const [x, z] of all) assert.ok(seaCut(x, z) < 0.001, `se lo ha llevado el mar: ${x}, ${z}`);
});

test('la isla es más pequeña y no quedan árboles ni rocas en el agua', () => {
  let now = 0;
  let before = 0;
  for (let x = -690; x <= 690; x += 10) for (let z = -690; z <= 690; z += 10) {
    const dry = terrainHeight(x, z) > 0;
    if (dry) now++;
    if (dry || seaCut(x, z) > 0) before++;
  }
  assert.ok(now < before * 0.86, `solo se ha recortado un ${Math.round((1 - now / before) * 100)} %`);
  assert.ok(REACH.every((r) => r > 300 && r < 640));
  for (const o of [...generateTrees(), ...generateRocks()]) assert.ok(terrainHeight(o.x, o.z) > 0 && Math.abs(terrainHeight(o.x, o.z) - o.y) < 0.6, `flota en ${o.x}, ${o.z}`);
});

test('los caminitos van en seco y se llega andando a todos los caseríos', () => {
  const phys = makePhysics();
  for (const lane of LANES) for (let i = 1; i < lane.length; i++) {
    const [[ax, az], [bx, bz]] = [lane[i - 1], lane[i]];
    const body = { pos: { x: ax, y: phys.standAt(ax, az), z: az }, vy: 0, radius: 0.35, height: 1.7, onGround: true, swimming: false };
    const long = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t < long / 4 + 6 && Math.hypot(bx - body.pos.x, bz - body.pos.z) > 0.3; t += 1 / 60) {
      const [dx, dz] = [bx - body.pos.x, bz - body.pos.z];
      const step = 4 / 60 / Math.hypot(dx, dz);
      moveBody(phys, body, dx * step, dz * step, 1 / 60, {});
      assert.ok(!body.swimming, `hay que nadar en ${body.pos.x.toFixed(0)}, ${body.pos.z.toFixed(0)}`);
    }
    assert.ok(Math.hypot(bx - body.pos.x, bz - body.pos.z) < 1.2, `no se pasa de ${body.pos.x.toFixed(0)}, ${body.pos.z.toFixed(0)}`);
  }
  assert.ok(terrainHeight((BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.z) < -1, 'el puente no cruza nada');
  for (const h of HAMLETS) assert.ok(slopeAt(h.x, h.z).mag < 0.1 && Math.abs(terrainHeight(h.x, h.z) - h.y) < 0.05, h.name);
});
