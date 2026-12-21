// El mapa: nada enterrado, flotando ni inalcanzable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics } from './helpers/harness.mjs';
import { WORLD } from '../src/sim/world-data.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { terrainHeight, slopeAt, regionAt } from '../src/sim/terrain.js';
import { MAX_SLOPE, WATER_LEVEL } from '../src/sim/config.js';

const phys = makePhysics();
const at = (...n) => n.map((v) => v.toFixed(1)).join(', ');

test('los enemigos están en tierra firme y libres de obstáculos', () => {
  const bad = [];
  for (const [type, x, z] of WORLD.enemies) {
    const y = terrainHeight(x, z);
    const pos = { x, y: phys.groundAt(x, z, y), z };
    phys.pushOut(pos, 0.6, 0.8);
    if (y < WATER_LEVEL + 0.3) bad.push(`${type} en el agua: ${at(x, z, y)}`);
    if (slopeAt(x, z).mag > MAX_SLOPE) bad.push(`${type} en pared: ${at(x, z)}`);
    if (Math.hypot(pos.x - x, pos.z - z) > 0.7) bad.push(`${type} dentro de algo: ${at(x, z)}`);
  }
  assert.deepEqual(bad, []);
});

test('los objetos no están en agua profunda ni a una altura imposible', () => {
  const bad = [];
  for (const [kind, x, z] of WORLD.items) {
    const y = phys.groundAt(x, z, 1000);
    if (y < WATER_LEVEL - 0.6) bad.push(`${kind} sumergido: ${at(x, z, y)}`);
    if (y - terrainHeight(x, z) > 3) bad.push(`${kind} demasiado alto: ${at(x, z, y)}`);
  }
  assert.deepEqual(bad, []);
});

test('los habitantes y la salida tienen sitio libre', () => {
  for (const p of [...NPCS, WORLD.start]) {
    const pos = { x: p.x, y: terrainHeight(p.x, p.z), z: p.z };
    phys.pushOut(pos, 0.35, 1.8);
    assert.ok(Math.hypot(pos.x - p.x, pos.z - p.z) < 0.05, `${p.name ?? 'salida'} choca con algo`);
  }
});

test('todas las zonas con nombre se pueden pisar', () => {
  // unas zonas están dentro de otras (la aldea en la pradera): basta con que quede sitio a la vista
  const missing = [];
  for (const r of WORLD.regions) {
    let visible = 0;
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4;
      const d = r.r * Math.sqrt(i / 400);
      if (regionAt(r.x + Math.cos(a) * d, r.z + Math.sin(a) * d) === r.name) visible++;
    }
    if (visible < 80) missing.push(`${r.name}: ${visible}/400`);
  }
  assert.deepEqual(missing, []);
});
// Recorre a pie los caminos completos, con las teclas, como lo haría una persona
WORLD.roads.forEach((road, i) => {
  test(`se puede recorrer a pie el camino ${i + 1}`, () => {
    const g = startedGame();
    g.clearEnemies();
    // los que salen de la plaza empiezan junto al pozo, no dentro de él
    const [sx, sz] = road[0];
    g.place(sx === 0 && sz === 30 ? 2.5 : sx, sz);
    for (const [x, z] of road.slice(1)) {
      // saltar de vez en cuando ayuda a pasar piedras, como haría un jugador
      const d = g.walkTo(x, z, { seconds: 90, near: 2.5, jump: true });
      assert.ok(d < 2.6, `atascada a ${d.toFixed(1)} m de ${at(x, z)}`);
    }
  });
});
