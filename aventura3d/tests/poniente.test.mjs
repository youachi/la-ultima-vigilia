// El segundo faro: el pozo, sus válvulas, sus espejos, la Celadora y las dos mitades de la historia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, text, makePhysics } from './helpers/harness.mjs';
import { PONIENTE as Q } from '../src/sim/poniente-data.js';
import { traceBeam } from '../src/sim/poniente.js';
import { DUNGEON as D, cryptAt, roomAt } from '../src/sim/dungeon-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { NOTES } from '../src/sim/notes-data.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { regionAt, terrainHeight, slopeAt } from '../src/sim/terrain.js';
import { interactionFor } from '../src/sim/interactions.js';
import { mainStep } from '../src/sim/quests-data.js';
import { cleanSave } from '../src/sim/save-data.js';
import { TideState } from '../src/sim/poniente.js';

const inWell = () => {
  const g = startedGame();
  for (const f of ['faro', 'dicho:poniente', 'pozo']) g.sim.setFlag(f);
  g.place(Q.inside.x, Q.inside.z);
  return g;
};
// Pulsa E con el jugador al lado de "o"
const use = (g, o, kind) => {
  g.place(o.x + (o.x > 2000 && o.x < 2010 ? -1.3 : 1.3), o.z);
  g.run(0.1);
  assert.equal(interactionFor(g.game.player, g.game.session)?.kind, kind);
  g.press('interact');
};

test('las dos criptas no se mezclan: cada sala, puerta y cofre es de una sola', () => {
  assert.equal(D.crypts.length, 2);
  for (const r of D.rooms) assert.ok(D.crypts.filter((c) => c.rooms.some((q) => q.id === r.id)).length === 1, r.id);
  for (const c of D.crypts) {
    for (const p of [c.exit, c.inside, c.boss]) assert.equal(cryptAt(p.z), c);
    assert.ok(roomAt(c.inside.x, c.inside.z) && roomAt(c.boss.x, c.boss.z));
  }
  assert.equal(new Set(D.doors.map((d) => d.id)).size, D.doors.length);
  assert.equal(new Set(D.rooms.map((r) => r.name)).size, D.rooms.length);
});

test('el faro de Poniente está en tierra llana, con su zona, y se llega andando por el camino', () => {
  const L = WORLD.lighthouse2;
  assert.equal(regionAt(L.x, L.z), 'Faro de Poniente');
  for (const p of [Q.entrance, Q.outside, { x: L.x, z: L.z + L.r + 1 }]) {
    assert.ok(terrainHeight(p.x, p.z) > 3 && slopeAt(p.x, p.z).mag < 0.3, JSON.stringify(p));
  }
  const phys = makePhysics();
  const out = { x: Q.outside.x, y: terrainHeight(Q.outside.x, Q.outside.z), z: Q.outside.z };
  phys.pushOut(out, 0.4, 1.8);
  assert.ok(Math.hypot(out.x - Q.outside.x, out.z - Q.outside.z) < 0.01, 'se sale del pozo dentro de algo');
  const g = startedGame();
  g.clearEnemies();
  g.sim.enemies = [];
  const road = WORLD.roads.at(-1);
  g.place(...road[0]);
  for (const [x, z] of road.slice(1)) assert.ok(g.walkTo(x, z, { seconds: 40, near: 1.5 }) < 1.6, `no se llega a ${x},${z}: ${JSON.stringify(g.game.player.pos)}`);
});

test('sin el primer faro el pozo está inundado; con él, se baja y se vuelve a subir', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(Q.entrance.x + 2, Q.entrance.z);
  g.run(0.2);
  g.press('interact');
  g.run(0.1);
  assert.ok(g.game.player.pos.x < 0);
  assert.match(text('toast'), /inundado/);
  g.sim.setFlag('faro');
  g.press('interact');
  g.run(0.1);
  assert.equal(cryptAt(g.game.player.pos.z), Q);
  assert.ok(g.game.player.pos.x > 1500 && g.sim.has('pozo'));
  g.place(Q.exit.x, Q.exit.z - 1);
  g.run(0.1);
  g.press('interact');
  g.run(0.1);
  assert.ok(Math.hypot(g.game.player.pos.x - Q.outside.x, g.game.player.pos.z - Q.outside.z) < 1.5);
});

test('válvulas: en su orden abren la cisterna; mal, vuelven a empezar y sale algo del agua', () => {
  const g = inWell();
  const valve = (waves) => Q.valves.find((v) => v.waves === waves);
  const { tide } = g.sim.dungeon;
  use(g, valve(4), 'valve');
  assert.equal(tide.closed, 1);
  use(g, valve(2), 'valve');
  assert.equal(tide.closed, 0);
  assert.equal(g.sim.enemies.filter((e) => e.guest).length, 2);
  use(g, valve(1), 'valve');
  assert.equal(g.sim.enemies.filter((e) => e.guest).length, 2, 'no se amontonan');
  g.sim.enemies = g.sim.enemies.filter((e) => !e.guest);
  for (const n of Q.order) { assert.ok(!g.sim.has(Q.valvesFlag)); use(g, valve(n), 'valve'); }
  assert.ok(g.sim.has(Q.valvesFlag));
  // la nota dice el orden: de la más mansa a la más brava, y al revés para cerrarlas
  assert.match(NOTES.find((n) => n.id === 'sira-mareas').lines.join(' '), /mansa a la más brava.*deshacer/);
});

test('espejos: hay exactamente una manera de llevar la luz al cristal, y no es la del principio', () => {
  let ways = 0;
  const n = Q.mirrors.length;
  for (let k = 0; k < 4 ** n; k++) if (traceBeam(Array.from({ length: n }, (_, i) => Math.floor(k / 4 ** i) % 4)).hit) ways++;
  assert.equal(ways, 1);
  assert.ok(traceBeam(Q.solution).hit);
  assert.ok(!traceBeam(Q.mirrors.map((m) => m.turn)).hit);
  const g = inWell();
  g.sim.enemies = [];
  g.sim.spawns = [];
  Q.mirrors.forEach((m, i) => {
    while (g.sim.dungeon.tide.mirrors[i] !== Q.solution[i]) {
      assert.ok(!g.sim.has(Q.mirrorsFlag));
      g.place(m.x + 1.2, m.z + 0.4);
      g.run(0.1);
      g.press('interact');
    }
  });
  assert.ok(g.sim.has(Q.mirrorsFlag));
});

test('la Celadora solo se deja herir con la luz de la lente encima, y hay que pasar por sus tres fases', () => {
  const g = inWell();
  const { sim } = g;
  const p = g.game.player;
  const boss = sim.enemies.find((e) => e.type === 'sira');
  assert.ok(boss);
  g.place(2000, 117);
  g.run(2.5, () => { p.hp = p.maxHp; });
  assert.notEqual(boss.mode, 'sleep');
  const hit = (n = 1, kind = 'sword') => { boss.flash = 0; return sim.hitEnemy(boss, n, p.pos.x, p.pos.z, kind, p); };
  boss.setMode('hover');
  for (const kind of ['sword', 'arrow', 'bomb']) assert.equal(hit(1, kind), false, kind);
  const shine = () => {
    for (let i = 0; i < 600 && boss.mode !== 'dazed'; i++) {
      p.hp = p.maxHp;
      boss.veil = 0;
      boss.setMode('hover');
      Object.assign(boss.pos, { x: 2000, z: 108 });
      sim.dungeon.tide.strike(sim, 2000, 117);
      g.run(1 / 60);
    }
    assert.equal(boss.mode, 'dazed');
  };
  // la luz hacia el otro lado no le hace nada
  Object.assign(boss.pos, { x: 2000, z: 108 });
  sim.dungeon.tide.strike(sim, 2000, 111);
  assert.ok(!sim.dungeon.tide.shines(boss.pos, boss.radius));
  sim.dungeon.tide.lens.t = 0;
  for (const phase of [1, 2, 3]) {
    assert.equal(boss.phase, phase);
    shine();
    assert.ok(hit(50));
    assert.equal(boss.dead, phase === 3);
  }
  assert.ok(sim.has('jefa-vencida'));
  g.run(0.5);
  const ember = sim.pickups.find((i) => i.kind === 'light');
  assert.equal(ember.flag, 'luz2');
  g.place(ember.pos.x, ember.pos.z);
  g.run(0.3);
  assert.ok(sim.has('luz2') && !sim.has('luz'));
});

test('la lente también funciona a flechazos, y su luz sigue la dirección del golpe', () => {
  const g = inWell();
  g.sim.setFlag('arco');
  g.sim.enemies = [];
  g.sim.spawns = [];
  g.place(2000, 124);
  g.lookAt(Q.lens.x, Q.lens.z);
  const { tide } = g.sim.dungeon;
  g.sim.shootArrow(g.game.player, { aim: 0, pitch: 0 });
  g.run(1, () => tide.lens.t > 0);
  assert.ok(tide.lens.t > 0);
  assert.ok(tide.shines({ x: 2000, z: 104 }, 0.8) && !tide.shines({ x: 2000, z: 122 }, 0.8) && !tide.shines({ x: 2008, z: 108 }, 0.8));
  g.run(3);
  assert.equal(tide.lens.t, 0);
});

test('el estado de los puzles viaja por la red tal cual', () => {
  const a = new TideState();
  a.closed = 2;
  a.mirrors = [1, 2, 3, 0, 1];
  a.lens = { t: 1.5, angle: -2.25 };
  const b = new TideState();
  b.decode(JSON.parse(JSON.stringify(a.encode())));
  assert.deepEqual([b.closed, b.mirrors, b.lens], [a.closed, a.mirrors, a.lens]);
});

test('dos finales: con el primer faro sigue la historia; con el segundo, acaba', () => {
  const g = startedGame();
  g.clearEnemies();
  const lightUp = (L) => {
    g.sim.setFlag(L.ember);
    g.place(L.x, L.z + L.r + 1);
    g.run(0.2);
    g.press('interact');
    g.run(0.1);
    assert.equal(g.game.state, 'ending');
    assert.equal(g.game.endingLight, L);
  };
  g.sim.talked.add('ilen');
  for (const f of ['cripta', 'limpio:nido', 'llave', 'abierta:cerradura', 'abierta:bloques', 'arco', 'abierta:ojo', 'abierta:llamas', 'bombas', 'rota:grieta', 'llave-grande', 'jefe-vencido']) g.sim.setFlag(f);
  lightUp(WORLD.lighthouse);
  assert.ok(!document.getElementById('ending-first').hidden && document.getElementById('ending-last').hidden);
  assert.equal(mainStep(g.sim).done.flag, 'dicho:poniente');
  g.game.setState('play');
  for (const f of ['dicho:poniente', 'visto:Faro de Poniente', 'pozo', 'abierta:mareas', 'limpio:cisterna', 'llave-pozo', 'abierta:galeria', 'abierta:honda', 'jefa-vencida']) g.sim.setFlag(f);
  lightUp(WORLD.lighthouse2);
  assert.ok(document.getElementById('ending-first').hidden && !document.getElementById('ending-last').hidden);
  assert.equal(mainStep(g.sim), null);
});

test('una partida antigua, terminada con un solo faro, sigue con la segunda parte sin perder nada', () => {
  const flags = ['cripta', 'limpio:nido', 'llave', 'abierta:cerradura', 'abierta:bloques', 'arco', 'abierta:ojo', 'abierta:llamas', 'bombas', 'rota:grieta', 'llave-grande', 'abierta:jefe', 'jefe-vencido', 'luz', 'faro', 'corazon:brisa'];
  const old = cleanSave({ version: 2, pos: { x: 0, z: 34 }, hp: 8, coins: 40, flags, talked: NPCS.map((n) => n.id), collected: [], kills: {}, hours: 9, savedAt: 1 });
  assert.deepEqual(old.flags, flags);
  assert.equal(mainStep({ flags: new Set(old.flags), talked: new Set(old.talked), collected: new Set(), kills: {} }).done.flag, 'dicho:poniente');
  const inside = cleanSave({ ...old, pos: { x: 2003, z: 110 } });
  assert.deepEqual(inside.pos, { x: 2003, z: 110 });
});

test('en línea: lo que uno mueve en el pozo lo ve el otro, y la Celadora también', async () => {
  const { testServer, party, stopRobots } = await import('./helpers/robots.mjs');
  const { BTN } = await import('../src/sim/player.js');
  const server = await testServer();
  try {
    const { robots: [a, b], room: { sim } } = await party(server, 2);
    for (const f of ['faro', 'dicho:poniente', 'pozo']) sim.setFlag(f);
    sim.enemies = sim.enemies.filter((e) => e.type === 'sira');
    sim.spawns = [];
    const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
    pb.respawn(2000, 140);
    const press = async (o, kind, bit = BTN.interact) => {
      pa.respawn(o.x + (o.x > 2000 && o.x < 2010 ? -1.3 : 1.3), o.z);
      assert.ok(await a.until(() => interactionFor(a.me, a.session)?.kind === kind), kind);
      let t = 0;
      a.think = () => ({ mx: 0, mz: 0, aim: 0, pitch: 0, b: t++ === 5 ? bit : 0 });
    };
    const valve = (waves) => Q.valves.find((v) => v.waves === waves);
    await press(valve(4), 'valve');
    assert.ok(await b.until(() => b.session.dungeon.tide.closed === 1), 'la válvula');
    await press(Q.mirrors[0], 'mirror');
    const turned = (Q.mirrors[0].turn + 1) % 4;
    assert.ok(await b.until(() => b.session.dungeon.tide.mirrors[0] === turned), 'el espejo');
    // la jefa: despierta, se la ve en su postura, y la luz la deja indefensa para los dos
    a.think = () => ({ mx: 0, mz: 0, aim: 0, pitch: 0, b: 0 });
    pa.respawn(2000, 118);
    pb.respawn(2003, 119);
    const boss = sim.enemies.find((e) => e.type === 'sira');
    const seen = () => b.session.enemies.find((e) => e.type === 'sira');
    assert.ok(await b.until(() => seen() && seen().mode !== 'sleep'), 'no despierta');
    boss.veil = 0;
    boss.setMode('hover');
    sim.dungeon.tide.strike(sim, 2 * Q.lens.x - boss.pos.x, 2 * Q.lens.z - boss.pos.z);
    assert.ok(await b.until(() => b.session.dungeon.tide.lens.t > 0), 'la luz');
    assert.ok(await b.until(() => seen().mode === 'dazed'), 'la jefa');
    for (const phase of [1, 2, 3]) {
      assert.equal(boss.phase, phase);
      boss.setMode('dazed');
      boss.flash = 0;
      sim.hitEnemy(boss, 99, pa.pos.x, pa.pos.z, 'sword', pa);
    }
    assert.ok(await b.until(() => b.session.flags.has('jefa-vencida') && b.session.pickups.some((i) => i.kind === 'light')), 'el ascua');
  } finally {
    stopRobots();
    await server.close();
  }
});

test('la onda de la Celadora golpea cuando llega: de cerca antes que de lejos, y saltando no', () => {
  const g = inWell();
  const { sim } = g;
  const p = g.game.player;
  const boss = sim.enemies.find((e) => e.type === 'sira');
  // golpea con el jugador a esa distancia; devuelve cuánto tarda en doler (o null)
  const wave = (dist, air = false) => {
    p.hp = p.maxHp;
    p.invuln = 0;
    boss.setMode('hover');
    Object.assign(boss.pos, { x: 2000, z: 104 });
    g.place(2000 + dist, 104);
    boss.again = false;
    boss.phase = 1;
    boss.setMode('windup');
    boss.modeT = 0.96;
    for (let i = 0; i < 40; i++) {
      if (air) p.pos.y = D.floor + 1;
      g.run(1 / 60);
      if (p.hp < p.maxHp) return i / 60;
    }
    return null;
  };
  g.place(2000, 117);
  g.run(4.2, () => { p.hp = p.maxHp; }); // se levanta en ENTRANCE segundos y nadie le pega a quien la mira
  const [near, far] = [wave(2), wave(5)];
  assert.ok(near < 0.25 && far > 0.3 && far < 0.45, `${near} ${far}`);
  assert.equal(wave(7), null);
  assert.equal(wave(3, true), null);
});
