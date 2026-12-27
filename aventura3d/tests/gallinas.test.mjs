// Las gallinas de la aldea: si llueve corren a cubierto y, al escampar, vuelven a lo suyo
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/harness.mjs';

const THREE = await import('three');
const { Hens, HOMES, SHELTERS } = await import('../src/hens.js');
const { buildSolids } = await import('../src/sim/world-gen.js');

const DT = 1 / 30;
const far = (h, [x, z]) => Math.hypot(h.root.position.x - x, h.root.position.z - z);
const make = () => new Hens(new THREE.Scene(), new THREE.MeshStandardMaterial());
const run = (hens, seconds, rain, each, me = { x: 3, z: 36 }) => { for (let t = 0; t < seconds; t += DT) { hens.update(DT, me, rain); each?.(); } };

test('con lluvia, cada gallina llega a su techo sin atravesar nada y se queda; al escampar, vuelve', () => {
  const solids = buildSolids([], []).filter((s) => !s.roof); // paredes, vallas, postes, cajas y barriles
  const boxes = solids.filter((s) => s.kind === 'box');
  const cylinders = solids.filter((s) => s.kind === 'cyl');
  const hens = make();
  run(hens, 5, false);
  const free = () => {
    for (const h of hens.list) {
      const { x, z } = h.root.position;
      assert.ok(!boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ), `dentro de algo en ${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.ok(!cylinders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r), `dentro de algo en ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  };
  run(hens, 12, true, free);
  hens.list.forEach((h, i) => { assert.ok(far(h, SHELTERS[i]) < 0.12, `la ${i} no ha llegado`); assert.ok(h.sit > 0.9, 'no se echa'); });
  run(hens, 60, false, free);
  hens.list.forEach((h, i) => { assert.ok(far(h, HOMES[i]) < 2.5, `la ${i} no ha vuelto`); assert.ok(h.sit < 0.1); });
});

test('si las espantas bajo techo, vuelven; y de lejos ya están donde toca', () => {
  const hens = make();
  run(hens, 12, true);
  const [h] = hens.list;
  run(hens, 1, true, null, { x: 9.4, z: 42.9 });
  assert.ok(far(h, SHELTERS[0]) > 0.5, 'no se espanta');
  run(hens, 6, true);
  assert.ok(far(h, SHELTERS[0]) < 0.12, 'no vuelve');
  run(hens, 1, false, null, { x: 300, z: 0 });
  assert.ok(far(h, HOMES[0]) < 0.01);
});
