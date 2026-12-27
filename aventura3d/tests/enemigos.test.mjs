// Lobos de ceniza, ahogados, loseros y las cinco criaturas fuertes de la isla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics } from './helpers/harness.mjs';
import { ELITES, BIG_NAMES } from '../src/sim/elites-data.js';
import { ENEMY_TYPES } from '../src/sim/enemies.js';
import { ENEMY_TYPES as VIEWS } from '../src/views/enemy-view.js';
import { encodeEnemy, decodeEnemy } from '../src/net/protocol.js';
import { regionAt, terrainHeight, slopeAt } from '../src/sim/terrain.js';
import { SIDE_QUESTS, sideState } from '../src/sim/quests-data.js';
import { cleanSave } from '../src/sim/save-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { placeFoes } from '../src/sim/places-data.js';

// Un prado llano junto a la aldea, sin nadie más
const field = () => { const g = startedGame(); g.clearEnemies(); g.place(24, 34); return g; };
const face = (g, e) => { const p = g.game.player; p.facing = Math.atan2(-(e.pos.x - p.pos.x), -(e.pos.z - p.pos.z)); };

test('cada tipo de enemigo tiene dibujo, viaja por la red y sale en algún sitio', () => {
  const phys = makePhysics();
  assert.ok(phys);
  const g = field();
  const used = new Set([...WORLD.enemies.map(([t]) => t), ...placeFoes().map((f) => f.type), ...Object.keys(ELITES)]);
  for (const type of ENEMY_TYPES()) {
    assert.ok(VIEWS.includes(type), `${type} sin dibujo`);
    const e = type === 'boss' ? g.sim.enemies.find((q) => q.type === 'boss') : g.addEnemy(type, 24, 20);
    const back = decodeEnemy(JSON.parse(JSON.stringify(encodeEnemy(e))));
    assert.equal(back.type, type);
    for (const mode of ['wander', 'chase', 'aim', 'charge', 'windup', 'pinch', 'slam', 'dazed', 'roar', 'fallen']) {
      const was = e.mode;
      e.mode = mode;
      assert.equal(decodeEnemy(encodeEnemy(e)).mode, mode);
      e.mode = was;
    }
  }
  for (const t of ['lobo', 'ahogado', 'losero', 'loba', 'capitan', 'enlosador', 'yunque', 'luzverde']) assert.ok(used.has(t), `${t} no está en ninguna parte`);
});

test('los lobos avisan antes de saltar y salta uno cada vez', () => {
  const g = field();
  const pack = [[24, 24], [18, 26], [30, 26]].map(([x, z]) => g.addEnemy('lobo', x, z));
  let jumps = 0;
  let most = 0;
  const before = new Map(pack.map((e) => [e, 'wander']));
  g.run(14, () => {
    g.game.player.hp = 6;
    const busy = pack.filter((e) => e.mode === 'aim' || e.mode === 'charge').length;
    most = Math.max(most, busy);
    for (const e of pack) {
      if (e.mode === 'charge' && before.get(e) !== 'charge') { jumps++; assert.equal(before.get(e), 'aim', 'ha saltado sin avisar'); }
      before.set(e, e.mode);
    }
  });
  assert.ok(jumps >= 3, `solo ${jumps} saltos`);
  assert.equal(most, 1);
});

test('el lobo queda vendido al caer y muere de tres golpes', () => {
  const g = field();
  const e = g.addEnemy('lobo', 24, 32.4);
  let n = 0;
  for (; n < 10 && !e.dead; n++) { e.flash = 0; e.pos.x = 24; e.pos.z = 32.4; g.sim.hitEnemy(e, 1, 24, 34, 'sword', g.game.player); }
  assert.equal(n, 3);
});

test('el ahogado se levanta si no se le remata, y no si se le remata', () => {
  for (const finish of [false, true]) {
    const g = field();
    const e = g.addEnemy('ahogado', 24, 30);
    for (let i = 0; i < 4; i++) { e.flash = 0; g.sim.hitEnemy(e, 1, 24, 34, 'sword', g.game.player); }
    assert.equal(e.mode, 'fallen');
    assert.ok(!e.dead);
    assert.ok(!g.sim.kills.ahogado, 'aún no cuenta como derrotado');
    if (finish) {
      g.run(0.6);
      g.sim.hitEnemy(e, 1, 24, 34, 'sword', g.game.player);
      assert.ok(e.dead);
      assert.equal(g.sim.kills.ahogado, 1);
    } else {
      g.run(4.3);
      assert.ok(!e.dead && e.mode !== 'fallen' && e.hp === 2, `${e.mode} ${e.hp}`);
      for (let i = 0; i < 2; i++) { e.flash = 0; g.sim.hitEnemy(e, 1, 24, 34, 'sword', g.game.player); }
      assert.ok(e.dead, 'la segunda vez no se levanta');
    }
  }
});

test('al losero no se le hiere de frente; sí por la espalda, mareado o con una bomba', () => {
  const g = field();
  const e = g.addEnemy('losero', 24, 30);
  const hit = (x, z, kind = 'sword') => { e.flash = 0; const hp = e.hp; g.sim.hitEnemy(e, 1, x, z, kind, g.game.player); return hp - e.hp; };
  e.facing = Math.PI; // mira al sur
  e.setMode('chase');
  assert.equal(hit(24, 34), 0, 'de frente');
  assert.equal(hit(24, 34, 'arrow'), 0, 'flecha de frente');
  assert.equal(hit(24, 26), 1, 'por la espalda');
  e.setMode('dazed');
  assert.equal(hit(24, 34), 1, 'con la losa clavada');
  e.setMode('chase');
  assert.equal(hit(24, 34, 'bomb'), 1, 'bomba');
  assert.equal(e.mode, 'dazed');
});

test('los golpes de los nuevos se pueden esquivar apartándose durante el aviso', () => {
  for (const type of ['ahogado', 'losero', 'capitan', 'enlosador']) {
    const g = field();
    const p = g.game.player;
    p.maxHp = p.hp = 6;
    const e = g.addEnemy(type, 24, 30);
    e.facing = Math.PI;
    let warned = false;
    let swings = 0;
    let last = '';
    g.run(12, () => {
      // al ver el aviso, atrás hasta estar fuera de alcance; si no, quieta a su lado
      if (e.mode === 'windup' && last !== 'windup') { warned = true; swings++; }
      last = e.mode;
      if (e.mode === 'windup') { g.lookAt(p.pos.x * 2 - e.pos.x, p.pos.z * 2 - e.pos.z); g.hold('forward', 'sprint'); } else g.release();
    });
    g.release();
    assert.ok(warned && swings >= 2, `${type}: ${swings} golpes`);
    if (type === 'enlosador') assert.ok(p.hp >= 4, `${type} deja ${p.hp}`); // su onda se salta mejor que se corre
    else assert.equal(p.hp, 6, `${type} acierta aunque te apartes`);
  }
});

test('la onda del Enlosador se salta', () => {
  const g = field();
  const p = g.game.player;
  const e = g.addEnemy('enlosador', 24, 31);
  e.setMode('windup');
  g.run(0.62);
  g.input.pressed.add('jump');
  g.run(0.5);
  assert.equal(p.hp, p.maxHp);
});

test('la onda del Enlosador y la de El Extinto golpean cuando llegan, y no a todos a la vez', () => {
  for (const type of ['enlosador', 'boss']) {
    const g = field();
    const p = g.game.player;
    const [x, z] = type === 'boss' ? [2000, -65] : [24, 30];
    const e = type === 'boss' ? g.sim.enemies.find((q) => q.type === 'boss') : g.addEnemy(type, x, z);
    // golpea con el jugador a esa distancia; devuelve cuánto tarda en doler (o null)
    const wave = (dist) => {
      p.hp = p.maxHp;
      p.invuln = p.calm = 0;
      Object.assign(e.pos, { x, z });
      g.place(x, z + dist);
      e.phase = 1;
      e.setMode('windup');
      e.modeT = 0.81;
      for (let i = 0; i < 40; i++) {
        g.run(1 / 60);
        if (p.hp < p.maxHp) return i / 60;
      }
      return null;
    };
    const [near, far] = [wave(2), wave(4.5)];
    assert.ok(near !== null && near < 0.25 && far > 0.3 && far < 0.45, `${type}: ${near} ${far}`);
    assert.equal(wave(6.5), null, type);
  }
});

test('las cinco criaturas fuertes están en su zona, en sitio llano y despejado, y caen una sola vez', () => {
  const phys = makePhysics();
  for (const [type, el] of Object.entries(ELITES)) {
    assert.equal(regionAt(el.x, el.z), el.zone, type);
    assert.ok(terrainHeight(el.x, el.z) > 0.6 && slopeAt(el.x, el.z).mag < 0.6, `${type}: pendiente ${slopeAt(el.x, el.z).mag.toFixed(2)}`);
    const pos = { x: el.x, y: terrainHeight(el.x, el.z), z: el.z };
    phys.pushOut(pos, 1.1, 2);
    assert.ok(Math.hypot(pos.x - el.x, pos.z - el.z) < 0.1, `${type} choca con algo`);
    assert.ok(BIG_NAMES[type]);
    const g = startedGame();
    const { sim } = g;
    const e = sim.enemies.find((q) => q.type === type);
    assert.ok(e, `${type} no aparece`);
    e.hp = 1;
    if ('lives' in e) e.lives = 0;
    e.setMode('dazed');
    sim.hitEnemy(e, 5, e.pos.x + 1, e.pos.z, 'sword', g.game.player);
    assert.ok(e.dead, `${type} no muere`);
    assert.ok(sim.has(el.flag));
    assert.equal(g.game.coins, el.coins);
    sim.populate();
    assert.ok(!sim.enemies.some((q) => q.type === type), `${type} vuelve`);
  }
});

test('la Loba llama a dos lobos a media vida, una sola vez', () => {
  const g = field();
  const e = g.addEnemy('loba', 24, 24);
  g.run(1);
  e.hp = 7;
  g.run(6, () => { g.game.player.hp = 6; });
  assert.equal(g.sim.enemies.filter((q) => q.type === 'lobo').length, 2);
});

test('el encargo de Osric se cumple con las cinco y se guarda', () => {
  const q = SIDE_QUESTS.find((s) => s.id === 'cinco');
  const flags = Object.values(ELITES).map((e) => e.flag);
  const s = { flags: new Set(flags.slice(0, 4)), talked: new Set(['nilo']), collected: new Set(), kills: {} };
  assert.equal(sideState(q, s), 'activo');
  s.flags.add(flags[4]);
  assert.equal(sideState(q, s), 'listo');
  assert.equal(cleanSave({ version: 2, flags, kills: { lobo: 3 }, savedAt: 1 }).kills.lobo, 3);
});
