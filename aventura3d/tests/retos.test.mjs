// Los cuatro retos de la isla: se superan jugando, no se pueden saltar y sus tesoros funcionan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics, text } from './helpers/harness.mjs';
import { RetosBot } from './helpers/retos-bot.mjs';
import { LocalSession } from '../src/local-session.js';
import { cleanSave } from '../src/sim/save-data.js';
import { interactionFor } from '../src/sim/interactions.js';
import { terrainHeight, slopeAt } from '../src/sim/terrain.js';
import { generateTrees, generateRocks } from '../src/sim/world-gen.js';
import { CHALLENGES, challenge, solvedFlag, chestFlag, baseY } from '../src/sim/challenges-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { SIDE_QUESTS, sideState } from '../src/sim/quests-data.js';
import { DUNGEON, dungeonWalls } from '../src/sim/dungeon-data.js';
import { BTN, NO_CMD } from '../src/sim/player.js';
import { PLAYER as P, GRAVITY, STEP_UP, ECHO } from '../src/sim/config.js';

const phys = makePhysics();
const DT = 1 / 60;
const START = { templo: [400, -40], torre: [118, 250], circulo: [-250, 198], lago: [230, 159] };
const roundTrip = (save) => cleanSave(JSON.parse(JSON.stringify({ ...save, version: 2, savedAt: 1 })));

for (const c of CHALLENGES) {
  test(`«${c.name}» se supera jugando, con sus enemigos, y el tesoro se guarda`, (t) => {
    let s = new LocalSession(phys);
    const bot = new RetosBot(s, c.id);
    s.me.respawn(...START[c.id]);
    let deaths = 0;
    let hurt = 0;
    let i = 0;
    for (; i < 6 * 60 * 60 && !bot.done; i++) {
      s.update(DT, bot.think());
      for (const e of s.takeEvents()) if (e.t === 'hurt') hurt++;
      if (s.me.dead) { deaths++; s.respawn(); s.me.respawn(...START[c.id]); }
    }
    assert.ok(bot.done, `sin terminar en ${JSON.stringify(s.me.pos)}`);
    t.diagnostic(`${Math.round(i / 60)} s, ${hurt} golpes recibidos, ${deaths} derrotas`);
    assert.ok(s.flags.has(solvedFlag(c)) && s.flags.has(c.prize.flag));
    s = new LocalSession(phys, roundTrip(s.toSave()));
    assert.ok(s.flags.has(c.prize.flag) && s.flags.has(chestFlag(c)), 'el tesoro se pierde al guardar');
    s.me.respawn(c.chest.x + 0.2, c.chest.z - 1.2);
    assert.equal(interactionFor(s.me, s), null, 'el cofre no se abre dos veces');
  });
}

test('un cofre sellado no se abre y dice qué hay que hacer', () => {
  for (const c of CHALLENGES.filter((q) => !q.chest.open)) {
    const g = startedGame();
    g.clearEnemies();
    g.place(c.chest.x + 0.2, c.chest.z - 1.1);
    assert.equal(interactionFor(g.game.player, g.game.session).kind, 'sealed');
    g.press('interact');
    g.run(0.3);
    assert.ok(!g.sim.has(c.prize.flag));
    assert.equal(text('toast'), `${c.hint}.`);
  }
});

test('las campanas se apagan: tocarlas despacio no abre el cofre', () => {
  const s = new LocalSession(phys);
  const { bells, bellTime } = challenge('templo');
  s.sim.enemies = [];
  s.sim.spawns = [];
  bells.forEach((_, i) => {
    s.challenges.ringBell(s.sim, i);
    for (let k = 0; k < (bellTime / 3 + 0.3) * 60; k++) s.update(DT, NO_CMD);
  });
  assert.ok(!s.flags.has('reto:templo'));
  assert.ok(s.challenges.bells.filter((t) => t > 0).length < 4);
});

test('fallar una nota no quita las canciones acertadas y suelta pocas candelillas', () => {
  const s = new LocalSession(phys);
  const { sim, challenges: st } = s;
  const c = challenge('circulo');
  s.me.respawn(-260, 207);
  sim.hurtPlayer = () => false;
  const wait = (sec, until) => { for (let k = 0; k < sec * 60 && !until?.(); k++) s.update(DT, NO_CMD); };
  const listen = () => { st.sing(); wait(12, () => st.phase === 'repite'); assert.equal(st.phase, 'repite'); return [...st.song]; };
  assert.equal(listen().length, c.rounds[0]);
  for (const i of [...st.song]) st.hitStone(sim, i);
  assert.equal(st.round, 1, 'primera canción acertada');
  wait(12, () => st.phase === 'repite');
  for (let n = 0; n < 6; n++) {
    st.hitStone(sim, c.stones.findIndex((_, i) => i !== st.song[0]));
    assert.equal(st.phase, 'calla');
    assert.equal(st.round, 1);
    listen();
  }
  // (hay más por la isla: aquí cuentan las del Círculo)
  const wisps = () => sim.enemies.filter((e) => e.type === 'candelilla' && Math.hypot(e.pos.x - c.altar.x, e.pos.z - c.altar.z) < 60).length;
  assert.ok(wisps() > 2 && wisps() <= 4, `${wisps()} candelillas`);
  s.me.respawn(0, 34);
  wait(1);
  assert.equal(st.phase, 'calla', 'si te vas, se callan');
  assert.equal(wisps(), 2, 'las de los fallos se van; quedan las dos de siempre');
});

// ---------------- Tesoros ----------------

test('Pluma: un segundo salto, y solo uno, y solo si la tienes', () => {
  const top = (flag) => {
    const s = new LocalSession(phys);
    s.sim.enemies = [];
    s.sim.spawns = [];
    if (flag) s.sim.setFlag(flag);
    s.me.respawn(24, 34);
    const y0 = s.me.pos.y;
    let max = 0;
    for (let i = 0; i < 180; i++) {
      s.update(DT, { ...NO_CMD, b: i % 18 === 0 && i < 80 ? BTN.jump : 0 });
      max = Math.max(max, s.me.pos.y - y0);
    }
    return max;
  };
  assert.ok(top(null) < 1.3);
  const two = top('pluma');
  assert.ok(two > 1.9 && two < 2.4, `${two.toFixed(2)} m`);
});

test('con el doble salto no se puede salir de la cripta por encima de los muros', () => {
  const reach = (2 * P.jumpSpeed ** 2) / (2 * GRAVITY) + STEP_UP;
  for (const w of dungeonWalls()) {
    // de pie sobre un bloque o un cofre, lo más alto a lo que se sube allí
    if (w.y === 0) assert.ok(w.h > 1.7 + reach, `muro de ${w.h} m en ${w.x}, ${w.z}`);
  }
  assert.ok(DUNGEON.doorHeight > reach);
});

test('Escama: nadar más deprisa y cansarse la mitad', () => {
  const swim = (flag) => {
    const s = new LocalSession(phys);
    s.sim.enemies = [];
    s.sim.spawns = [];
    if (flag) s.sim.setFlag(flag);
    s.me.respawn(0, 640);
    for (let i = 0; i < 30; i++) s.update(DT, NO_CMD);
    assert.ok(s.me.swimming);
    const from = s.me.pos.x;
    for (let i = 0; i < 180; i++) s.update(DT, { ...NO_CMD, mx: 1 });
    return { way: s.me.pos.x - from, cost: P.staminaMax - s.me.stamina };
  };
  const a = swim(null);
  const b = swim('escama');
  assert.ok(b.way > a.way * 1.6, `${a.way.toFixed(1)} y ${b.way.toFixed(1)} m`);
  assert.ok(Math.abs(b.cost - a.cost / 2) < 2);
});

test('Anillo del eco: el tercer golpe alcanza también a la espalda, una sola vez', () => {
  const g = startedGame();
  g.clearEnemies();
  g.sim.setFlag('eco');
  g.place(24, 34);
  const behind = g.addEnemy('crab', 24, 36.5);
  const far = g.addEnemy('crab', 24, 34 + ECHO.radius + 2);
  for (const e of [behind, far]) e.update = () => null;
  g.game.player.facing = 0;
  let echoes = 0;
  const emit = g.sim.emit.bind(g.sim);
  g.sim.emit = (e) => { if (e.t === 'echo') echoes++; emit(e); };
  for (let i = 0; i < 100; i++) { if (i < 60 && i % 10 === 0) g.input.pressed.add('attack'); g.step(); }
  assert.equal(echoes, 1);
  assert.equal(behind.hp, behind.maxHp - 1);
  assert.equal(far.hp, far.maxHp);
});

test('desde el agua se puede saltar a un nenúfar', () => {
  const s = new LocalSession(phys);
  s.sim.enemies = [];
  s.sim.spawns = [];
  const pad = challenge('lago').pads[3];
  s.me.respawn(pad.x + 3, pad.z + 1.4);
  for (let i = 0; i < 240 && !(s.me.onGround && s.me.pos.y > 0); i++) {
    const d = Math.hypot(pad.x - s.me.pos.x, pad.z - s.me.pos.z);
    s.update(DT, { ...NO_CMD, mx: (pad.x - s.me.pos.x) / d, mz: (pad.z - s.me.pos.z) / d, b: d < 2.4 && i % 12 === 0 ? BTN.jump : 0 });
  }
  assert.ok(s.me.pos.y > 0.2 && s.me.onGround, `se queda a ${s.me.pos.y.toFixed(2)} m`);
});

// ---------------- Enemigos ----------------

for (const [type, c] of CHALLENGES.map((q) => [q.enemies[0][0], q])) {
  test(`${type}: hace daño a quien se queda quieto y se le vence solo con la espada`, () => {
    const [x, z] = { templo: [400, -56], torre: [111, 257], circulo: [-258, 206], lago: [222.3, 147.3] }[c.id];
    const s = new LocalSession(phys);
    s.sim.enemies = s.sim.enemies.filter((e) => e.type === type);
    s.sim.spawns = [];
    s.me.respawn(x, z);
    // de pie en el suelo (o en su nenúfar), no encima de una losa donde el enemigo no llega
    if (type !== 'carpa') assert.ok(Math.abs(s.me.pos.y - terrainHeight(x, z)) < 0.6, 'mal colocado');
    for (let i = 0; i < 60 * 60 && s.me.hp === s.me.maxHp; i++) {
      s.update(DT, NO_CMD);
      if (s.me.swimming) s.me.respawn(x, z);
    }
    assert.ok(s.me.hp < s.me.maxHp, 'no hace daño');
    // de cara al enemigo y con la espada en cuanto se pone a tiro
    for (let i = 0; i < 4 * 60 * 60 && !s.sim.kills[type]; i++) {
      s.me.hp = s.me.maxHp;
      const e = s.enemies.filter((q) => q.mode !== 'sleep').sort((a, b) => Math.hypot(a.pos.x - s.me.pos.x, a.pos.z - s.me.pos.z) - Math.hypot(b.pos.x - s.me.pos.x, b.pos.z - s.me.pos.z))[0];
      if (!e) { s.update(DT, NO_CMD); continue; }
      const dx = e.pos.x - s.me.pos.x;
      const dz = e.pos.z - s.me.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const go = type !== 'carpa' && d > 1.6 ? 1 : 0;
      s.update(DT, { mx: (dx / d) * go, mz: (dz / d) * go, aim: Math.atan2(-dx, -dz), pitch: 0, b: BTN.lock | (d < 2.8 && i % 6 === 0 ? BTN.attack : 0) });
      if (s.me.swimming) s.me.respawn(x, z);
    }
    assert.ok(s.sim.kills[type], 'no se le puede vencer');
    assert.equal(roundTrip(s.toSave()).kills[type], s.sim.kills[type]);
  });
}

// ---------------- El sitio ----------------

test('ninguna pieza está enterrada, tapada por un árbol o fuera de alcance', () => {
  const bad = [];
  const blockers = [...generateTrees().map((q) => ({ ...q, r: 1 })), ...generateRocks().map((q) => ({ ...q, r: q.size }))];
  const jump = (P.jumpSpeed ** 2) / (2 * GRAVITY);
  for (const c of CHALLENGES) {
    const pieces = [c.chest, ...(c.bells ?? []), ...(c.slabs ?? []), ...(c.pads ?? []), ...(c.lamps ?? []), ...c.enemies.map(([, x, z]) => ({ x, z }))];
    for (const p of pieces) {
      const b = blockers.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.6);
      if (b) bad.push(`${c.id}: algo tapa ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      if (Math.hypot(p.x - c.area.x, p.z - c.area.z) > c.area.r) bad.push(`${c.id}: pieza fuera de su zona`);
    }
    if (c.id !== 'lago') {
      for (const [type, x, z] of c.enemies) if (slopeAt(x, z).mag > 1) bad.push(`${type} en una pared`);
    }
    (c.slabs ?? []).forEach((s, i, all) => {
      if (baseY(s) - s.h < terrainHeight(s.x, s.z) - 1.2 || baseY(s) < terrainHeight(s.x, s.z) + 0.2) bad.push(`losa ${i} enterrada`);
      const from = i ? baseY(all[i - 1]) : terrainHeight(s.x, s.z);
      if (baseY(s) - from > jump) bad.push(`losa ${i} demasiado alta`);
    });
    for (const p of c.pads ?? []) if (terrainHeight(p.x, p.z) > -0.3) bad.push(`nenúfar en tierra: ${p.x}, ${p.z}`);
  }
  assert.deepEqual(bad, []);
});

test('al cambiar los nombres de los lugares, una partida antigua conserva lo visitado', () => {
  const old = ['Templo de los Vientos', 'Torre del Sur', 'Círculo de Piedras', 'Lago del Ciervo', 'Guarida del Tragaluz', 'Colina del Faro'];
  const save = cleanSave({ version: 2, pos: { x: 0, z: 34 }, flags: old.map((n) => `visto:${n}`), talked: ['ilen'], region: 'Aldea de Nimbra' });
  assert.equal(save.region, 'Aldea de Halmar');
  // todo lo guardado existe de verdad con el nombre de ahora
  const now = new Set([...WORLD.regions, ...DUNGEON.rooms].map((r) => `visto:${r.name}`));
  assert.deepEqual(save.flags.filter((f) => !now.has(f)), []);
  const s = new LocalSession(phys, save);
  assert.equal(sideState(SIDE_QUESTS.find((q) => q.id === 'mapa'), s), 'listo');
  for (const q of CHALLENGES) assert.ok(now.has(`visto:${q.place}`), `${q.place} no está en el mapa`);
  for (const q of SIDE_QUESTS) for (const d of q.done) if (d.visited) assert.ok(now.has(`visto:${d.visited}`), `${d.visited} no existe`);
});

test('una partida antigua sigue valiendo y los retos aparecen sin superar', () => {
  const old = cleanSave({ version: 2, pos: { x: 400, z: -62.8 }, hp: 4, coins: 12, flags: ['faro', 'arco'], talked: ['ilen'], collected: ['item1'], kills: { slime: 3 }, hours: 9, savedAt: 1 });
  const s = new LocalSession(phys, old);
  assert.ok(s.flags.has('faro') && s.coins === 12);
  assert.ok(CHALLENGES.every((c) => !s.flags.has(solvedFlag(c))));
  // guardó justo donde ahora hay un cofre: no puede quedarse dentro
  assert.ok(Math.hypot(s.me.pos.x - 400, s.me.pos.z + 62.8) > 0.5);
});
