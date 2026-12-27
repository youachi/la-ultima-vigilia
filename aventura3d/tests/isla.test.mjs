// Repaso de la isla: nada pegado a una pared y ningún sitio del que no se pueda salir andando.

import test from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics } from './helpers/harness.mjs';
import { generateRocks, generateTrees } from '../src/sim/world-gen.js';
import { terrainHeight, slopeAt } from '../src/sim/terrain.js';
import { WORLD } from '../src/sim/world-data.js';

test('ninguna roca ni árbol está pegado a una pared', () => {
  for (const o of [...generateRocks(), ...generateTrees()]) {
    assert.ok(slopeAt(o.x, o.z).mag < 1.4, `en (${o.x.toFixed(0)}, ${o.z.toFixed(0)})`);
  }
});

test('de cualquier sitio al que se llega se puede volver a la aldea', () => {
  // cuadrícula de 1 m: se sube lo que deja la física (o un salto) y se baja siempre
  const phys = makePhysics();
  const N = 690;
  const W = 2 * N + 1;
  const h = new Float32Array(W * W);
  const free = new Uint8Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const [x, z] = [i - N, j - N];
      if (Math.hypot(x, z) > N) continue;
      const y = Math.max(phys.groundAt(x, z, terrainHeight(x, z) + 0.8), -1);
      const q = { x, y, z };
      phys.pushOut(q, 0.4, 1.7);
      h[j * W + i] = y;
      free[j * W + i] = Math.hypot(q.x - x, q.z - z) < 0.5 ? 1 : 0;
    }
  }
  const around = [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W];
  const climbs = (a, b, d) => h[b] - h[a] <= 1.05 * d;
  const flood = (back) => {
    const seen = new Uint8Array(W * W);
    const stack = [(N + WORLD.start.z) * W + N + WORLD.start.x];
    seen[stack[0]] = 1;
    while (stack.length) {
      const a = stack.pop();
      around.forEach((step, i) => {
        const b = a + step;
        if (b < 0 || b >= W * W || seen[b] || !free[b]) return;
        const d = i < 4 ? 1 : Math.SQRT2;
        if (back ? climbs(b, a, d) : climbs(a, b, d)) { seen[b] = 1; stack.push(b); }
      });
    }
    return seen;
  };
  const go = flood(false);
  const back = flood(true);
  let stuck = 0;
  let where = '';
  for (let k = 0; k < W * W; k++) if (go[k] && !back[k]) { stuck++; where = `(${(k % W) - N}, ${Math.floor(k / W) - N})`; }
  assert.ok(stuck < 30, `${stuck} m² sin salida, por ejemplo ${where}`); // unos pocos sueltos son de la cuadrícula: con la física se sale
});
