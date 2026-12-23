// Los lugares pequeños de la isla: se llega a todos, sus cofres se abren y sus notas se leen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics } from './helpers/harness.mjs';
import { WORLD } from '../src/sim/world-data.js';
import { PLACES, KINDS, placePoint, placeFlag, placeChestFlag, placeFoes } from '../src/sim/places-data.js';
import { chestSpot, noteSpot, placesFound, cachesOpen } from '../src/sim/places.js';
import { ISLAND_NOTES, noteFlag, findNote, NOTES } from '../src/sim/notes-data.js';
import { GOODS } from '../src/sim/shop-data.js';
import { interactionFor } from '../src/sim/interactions.js';
import { cleanSave } from '../src/sim/save-data.js';
import { terrainHeight, slopeAt } from '../src/sim/terrain.js';
import { WATER_LEVEL, MAX_SLOPE } from '../src/sim/config.js';

const phys = makePhysics();

// Adónde se puede ir andando desde la aldea: se extiende por una cuadrícula de 4 m
const STEP = 4;
const walkable = (() => {
  const seen = new Set();
  const free = (i, j) => {
    const x = i * STEP;
    const z = j * STEP;
    const y = terrainHeight(x, z);
    if (y < WATER_LEVEL - 0.3 || slopeAt(x, z).mag > MAX_SLOPE * 0.85) return false;
    const pos = { x, y, z };
    phys.pushOut(pos, 0.4, 1.8);
    return Math.hypot(pos.x - x, pos.z - z) < 1.6;
  };
  const queue = [[0, 9]];
  seen.add('0,9');
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${i + a},${j + b}`;
      if (seen.has(k) || Math.hypot(i + a, j + b) * STEP > 640 || !free(i + a, j + b)) continue;
      seen.add(k);
      queue.push([i + a, j + b]);
    }
  }
  return seen;
})();

test('se llega andando a todos los lugares desde la aldea', () => {
  const bad = PLACES.filter((p) => {
    const e = placePoint(p, { x: 0, z: 7 });
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (walkable.has(`${Math.round(e.x / STEP) + a},${Math.round(e.z / STEP) + b}`)) return false;
    return true;
  });
  assert.deepEqual(bad.map((p) => p.id), []);
});

test('no se pisan entre sí ni con caminos, ruinas, casas u objetos', () => {
  for (const p of PLACES) {
    for (const q of PLACES) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 40, `${p.id} y ${q.id}`);
    for (const [, x, z] of WORLD.items) assert.ok(Math.hypot(p.x - x, p.z - z) > 9, `${p.id} tapa un objeto`);
    for (const r of [...WORLD.ruins, ...WORLD.houses]) assert.ok(Math.hypot(p.x - r.x, p.z - r.z) > 16, `${p.id} tapa una ruina`);
  }
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length);
  for (const p of PLACES) assert.ok(placeChestFlag(p).length < 40 && KINDS[p.kind], p.id);
});

test('los enemigos de los lugares están en tierra y con sitio', () => {
  const bad = [];
  for (const f of placeFoes()) {
    const y = terrainHeight(f.x, f.z);
    const pos = { x: f.x, y: phys.standAt(f.x, f.z), z: f.z };
    if (y < WATER_LEVEL + 0.3 || pos.y - y > 0.1) bad.push(`${f.type} ${f.x},${f.z} (${y.toFixed(1)})`);
    phys.pushOut(pos, 0.6, 0.8);
    if (Math.hypot(pos.x - f.x, pos.z - f.z) > 0.7) bad.push(`${f.type} dentro de algo ${f.x},${f.z}`);
  }
  assert.deepEqual(bad, []);
});

for (const p of PLACES) {
  test(`${p.name}: se entra, se abre el cofre y se lee la nota`, () => {
    const g = startedGame();
    g.clearEnemies();
    const go = (at) => { const q = placePoint(p, at); return g.walkTo(q.x, q.z, { seconds: 10, near: 0.7 }); };
    const from = placePoint(p, { x: 0, z: 6.5 });
    g.place(from.x, from.z);
    g.run(0.5);
    assert.ok(g.sim.flags.has(placeFlag(p)), 'no se ha descubierto');
    // camino de entrada de cada tipo de lugar
    const ways = {
      campamento: [{ x: 1.3, z: 2.2 }, { x: 0.9, z: -0.6 }], cueva: [{ x: 0.3, z: 3 }, { x: 0, z: -1.8 }], naufragio: [{ x: 0.9, z: 4 }],
      tumbas: [{ x: 0.2, z: 4 }], granja: [{ x: 0.2, z: 4 }, { x: 0, z: 0 }], atalaya: [{ x: 6, z: 4.6 }],
    }[p.kind];
    for (const w of ways) assert.ok(go(w) < 0.8, `atascada camino de ${JSON.stringify(w)}`);
    if (p.kind === 'atalaya') {
      // subir saltando por las cajas
      for (const w of [{ x: 3.9, z: 2.9 }, { x: 2.7, z: 1.5 }, { x: 0.8, z: -0.4 }]) {
        const q = placePoint(p, w);
        g.walkTo(q.x, q.z, { seconds: 5, near: 0.45, jump: true });
        g.run(0.6);
      }
    }
    const c = chestSpot(p);
    g.walkTo(c.x, c.z, { seconds: 8, near: 1.3 });
    const it = interactionFor(g.game.player, g.game.session);
    assert.deepEqual([it?.kind, it?.id], ['cache', p.id], `desde ${JSON.stringify(g.game.player.pos)} · cofre en ${JSON.stringify(c)}`);
    // con un enemigo cerca no se abre
    const e = g.addEnemy('slime', from.x, from.z);
    g.press('interact');
    assert.equal(g.game.coins, 0);
    e.dead = true;
    g.run(0.1);
    g.press('interact');
    assert.equal(g.game.coins, p.coins);
    g.press('interact');
    assert.equal(g.game.coins, p.coins, 'solo se cobra una vez');

    const n = ISLAND_NOTES.find((q) => q.place === p.id);
    if (!n) return;
    const s = noteSpot(n);
    if (p.kind === 'atalaya') g.place(placePoint(p, { x: 4.6, z: 0 }).x, placePoint(p, { x: 4.6, z: 0 }).z);
    g.walkTo(s.x, s.z, { seconds: 10, near: 1.2 });
    g.press('interact');
    g.run(0.1);
    assert.equal(g.game.state, 'dialog', `la nota no se lee desde ${JSON.stringify(g.game.player.pos)}; está en ${JSON.stringify(s)}`);
    for (let i = 0; i < 40 && g.game.state === 'dialog'; i++) { g.press('interact'); g.run(0.1); }
    assert.ok(g.sim.flags.has(noteFlag(n.id)));
  });
}

test('las monedas de la isla alcanzan para todo lo que vende Bram', () => {
  const fixed = WORLD.items.filter(([k]) => k === 'coin').length + PLACES.reduce((n, p) => n + p.coins, 0);
  const cost = GOODS.reduce((n, g) => n + g.price, 0);
  assert.ok(fixed >= cost, `${fixed} monedas para ${cost}`);
});

test('todo descubierto cabe en la partida guardada, y las notas se encuentran por su id', () => {
  const flags = [...PLACES.flatMap((p) => [placeFlag(p), placeChestFlag(p)]), ...[...NOTES, ...ISLAND_NOTES].map((n) => noteFlag(n.id))];
  const s = cleanSave({ version: 2, flags, savedAt: 1 });
  assert.equal(s.flags.length, flags.length);
  const has = { flags: new Set(s.flags) };
  assert.equal(placesFound(has), PLACES.length);
  assert.equal(cachesOpen(has), PLACES.length);
  for (const n of ISLAND_NOTES) {
    assert.equal(findNote(n.id), n);
    for (const line of n.lines) assert.ok(line.length <= 170, `${n.id}: ${line.length}`);
  }
});
