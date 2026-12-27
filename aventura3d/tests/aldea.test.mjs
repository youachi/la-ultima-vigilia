// Habitantes, conversaciones y guardado (incluidas partidas antiguas o estropeadas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makeGame, makePhysics, text } from './helpers/harness.mjs';
import { NpcState } from '../src/sim/npc.js';
import { terrainHeight } from '../src/sim/terrain.js';
import { NPCS } from '../src/sim/npcs-data.js';

const KEY = 'tavi-nimbra-partida';

function talkTo(g, npc) {
  g.placeBeside(npc);
  g.press('interact');
  assert.equal(g.game.state, 'dialog', `no se pudo hablar con ${npc.name}`);
  const said = [];
  for (let i = 0; i < 60 && g.game.state === 'dialog'; i++) {
    g.press('interact'); // completa la frase
    if (g.game.state !== 'dialog') break;
    said.push(text('dialog-text'));
    g.press('interact'); // siguiente
  }
  assert.equal(g.game.state, 'play');
  return [...new Set(said)];
}

test('se puede hablar con todos y la segunda vez dicen otra cosa', () => {
  const g = startedGame();
  g.clearEnemies();
  assert.equal(g.game.npcs.length, NPCS.length);
  for (const npc of g.game.npcs) {
    const first = talkTo(g, npc);
    const second = talkTo(g, npc);
    assert.ok(first.length > 0 && second.length > 0);
    assert.notDeepEqual(first, second, `${npc.name} repite lo mismo`);
  }
});

// Metros de un punto a un camino [[x, z], ...]
const offPath = (path, { x, z }) => Math.min(...path.slice(1).map(([bx, bz], i) => {
  const [ax, az] = path[i];
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
}));

test('los habitantes no se alejan de su sitio en 3 minutos', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(60, 60);
  g.run(180);
  for (const n of g.game.npcs) {
    if (n.spot?.path) { // los caminantes van y vienen: lo suyo es no salirse del camino
      assert.ok(offPath(n.spot.path, n.pos) < 1.5, `${n.name} se sale del camino`);
      continue;
    }
    const d = Math.hypot(n.pos.x - n.home.x, n.pos.z - n.home.z);
    assert.ok(d <= n.def.wander + 1.5, `${n.name} a ${d.toFixed(1)} m`);
  }
});

test('la partida se guarda y se recupera igual', () => {
  const a = startedGame();
  a.clearEnemies();
  a.place(4, 26);
  a.run(2);
  assert.ok(a.game.coins >= 1);
  a.game.player.hp = 4;
  a.game.requestSave();
  a.run(0.5);
  const pos = { ...a.game.player.pos };

  const b = makeGame({ keepSave: true });
  b.press('start');
  assert.equal(b.game.coins, a.game.coins);
  assert.equal(b.game.player.hp, 4);
  assert.ok(Math.hypot(b.game.player.pos.x - pos.x, b.game.player.pos.z - pos.z) < 1);
  assert.deepEqual([...b.game.collected], [...a.game.collected]);
});

test('una partida guardada con el mapa antiguo no deja a Maren atrapada', () => {
  // posiciones válidas en la isla pequeña que ahora pueden caer en agua, pared o una casa
  const old = [[0, -150], [150, -50], [-70, -30], [180, 0], [12, 19], [-12, 20], [0, 30], [60, 90], [40, -460]];
  for (const [x, z] of old) {
    localStorage.clear();
    localStorage.setItem(KEY, JSON.stringify({
      version: 1, pos: { x, z }, hp: 4, coins: 9, collected: ['item0', 'item3'], talked: ['ilen'], region: 'x', savedAt: Date.now(),
    }));
    const g = makeGame({ keepSave: true });
    g.press('start');
    g.clearEnemies();
    assert.equal(g.game.coins, 9);
    const p = g.game.player;
    g.run(1);
    // en alguna de las 8 direcciones se puede avanzar 3 m, y no aparece encima de un tejado
    assert.ok(!p.swimming && p.pos.y - terrainHeight(p.pos.x, p.pos.z) < 1.5, `en lo alto de algo en ${x},${z}`);
    let best = 0;
    for (let k = 0; k < 8; k++) {
      const from = { ...p.pos };
      g.input.yaw = (k * Math.PI) / 4;
      g.hold('forward');
      g.run(1.5);
      best = Math.max(best, Math.hypot(p.pos.x - from.x, p.pos.z - from.z));
    }
    assert.ok(best > 3, `atrapada en ${x},${z} (avanza ${best.toFixed(1)} m)`);
  }
});

test('datos guardados corruptos no rompen el juego', () => {
  const bad = [
    '{roto', 'null', '[]', '{"version":1}',
    '{"version":1,"pos":null,"hp":"x","coins":null,"collected":5,"talked":{}}',
    '{"version":1,"pos":{"x":"a","z":null},"hp":-3,"coins":-1,"collected":[1,null],"talked":[]}',
    '{"version":1,"pos":{"x":99999,"z":0},"hp":999,"coins":1e99,"collected":[],"talked":[]}',
  ];
  for (const raw of bad) {
    localStorage.clear();
    localStorage.setItem(KEY, raw);
    const g = makeGame({ keepSave: true });
    g.press('start');
    g.run(1);
    const p = g.game.player;
    assert.ok(Number.isFinite(p.pos.x + p.pos.y + p.pos.z), `posición rota con ${raw}`);
    assert.ok(p.hp > 0 && p.hp <= p.maxHp, `vida ${p.hp} con ${raw}`);
    assert.ok(Number.isSafeInteger(g.game.coins) && g.game.coins >= 0, `monedas ${g.game.coins} con ${raw}`);
  }
});

test('los caminantes recorren su camino entero, se los vea o no, y a la noche están en su casa', () => {
  const phys = makePhysics();
  const DT = 1 / 60;
  const walkers = NPCS.filter((n) => n.day.some((d) => d.path));
  assert.ok(walkers.length >= 4);
  for (const def of walkers) for (const seen of [true, false]) {
    const n = new NpcState(phys, def);
    const { path } = def.day.find((d) => d.path);
    const eye = { pos: { x: 0, y: 5, z: 0 } };
    const players = new Map([['a', eye]]);
    let far = Infinity;
    for (let t = 0; t < 400 && far > 1; t += DT) {
      Object.assign(eye.pos, { x: n.pos.x + (seen ? 30 : 300), z: n.pos.z + 20 });
      n.update(DT, players, 12);
      far = Math.hypot(n.pos.x - path.at(-1)[0], n.pos.z - path.at(-1)[1]);
      assert.ok(offPath(path, n.pos) < 1.5, `${def.name} se sale del camino`);
    }
    assert.ok(far <= 1, `${def.name} no llega al final`);
    for (let t = 0; t < 300; t += DT) n.update(DT, players, 22);
    const [x, z] = def.day.at(-1).at;
    assert.ok(Math.hypot(n.pos.x - x, n.pos.z - z) < 0.6, `${def.name} no vuelve a casa`);
  }
});
