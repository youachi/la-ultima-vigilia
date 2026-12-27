// Las criaturas fuertes y las flechas: cada una se libra a su manera y deja un hueco para acertarle.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics, startedGame } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { ELITES } from '../src/sim/elites-data.js';
import { ARROW } from '../src/sim/config.js';

let server = null;
after(async () => { stopRobots(); await server?.close(); });

// Una criatura en el prado, y Maren a "away" metros al sur
function duel(type, mode, away = 9) {
  const sim = new Simulation({ phys: makePhysics() });
  sim.timeSpeed = 0;
  sim.enemies = [];
  sim.spawns = [];
  const p = sim.addPlayer({ name: 'Ana' });
  p.respawn(-60, 100); // un prado sin nada en medio
  const e = sim.addEnemy(type, -60, 100 - away);
  e.setMode(mode);
  e.facing = Math.PI; // mira a Maren
  const hit = (kind = 'arrow', from = p.pos.z) => { e.flash = 0; return sim.hitEnemy(e, 2, p.pos.x, from, kind, p); };
  const warded = () => sim.takeEvents().filter((q) => q.t === 'warded').map((q) => q.id);
  return { sim, p, e, hit, warded };
}

// Una flecha de verdad, recta, desde Maren hasta la criatura. Devuelve si la ha herido
function shoot({ sim, p, e }) {
  const { hp } = e;
  const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
  const aim = Math.atan2(-(e.pos.x - p.pos.x), -(e.pos.z - p.pos.z));
  const y = e.pos.y + e.body.height * 0.5;
  sim.shootArrow(p, { aim, pitch: Math.atan2(y - p.pos.y - 1.35 + 0.5 * ARROW.gravity * (d / ARROW.speed) ** 2, d) });
  for (let i = 0; i < 40 && sim.shots.some((s) => s.kind === 'arrow'); i++) sim.step();
  return e.hp < hp;
}

test('la Loba esquiva las flechas de un brinco; al agacharse, al saltar o al resbalar, no', () => {
  for (let i = 0; i < 12; i++) {
    const d = duel('loba', 'chase');
    d.e.wait = 9;
    assert.equal(shoot(d), false, 'acechando');
    assert.deepEqual(d.warded(), ['loba']);
  }
  for (const mode of ['aim', 'dazed']) assert.equal(shoot(duel('loba', mode)), true, mode);
  assert.equal(shoot(duel('loba', 'wander', 22)), true, 'desprevenida');
});

test('dos flechas a la vez sí alcanzan a la Loba, y una flecha no la deja parada', () => {
  const { sim, p, e } = duel('loba', 'chase');
  e.wait = 9;
  e.leapT = 0.4; // acaba de esquivar la de otro
  assert.equal(shoot({ sim, p, e }), true);
  assert.equal(e.mode, 'chase');
});

test('el capitán para las flechas con el timón, menos al golpear, por la espalda o desprevenido', () => {
  const { e, hit, warded } = duel('capitan', 'chase');
  assert.equal(hit(), false);
  assert.deepEqual(warded(), ['capitan']);
  assert.equal(hit('arrow', 70), true, 'por la espalda');
  e.setMode('windup');
  assert.equal(hit(), true, 'levantando el brazo');
  e.setMode('chase');
  assert.equal(hit('sword'), true, 'la espada, siempre');
  assert.equal(duel('capitan', 'wander').hit(), true, 'desprevenido');
});

test('rematar al capitán la primera vez solo le quita vida; la segunda, cae', () => {
  const { sim, e, hit } = duel('capitan', 'chase');
  const { maxHp } = e;
  const fall = () => { e.hp = 1; hit('sword'); assert.equal(e.mode, 'fallen'); for (let i = 0; i < 20; i++) sim.step(); };
  fall();
  assert.equal(hit('arrow'), false, 'de lejos no se remata');
  assert.equal(hit('sword'), true);
  sim.step();
  assert.ok(!e.dead && e.mode === 'chase');
  assert.equal(e.hp, Math.ceil(maxHp / 3));
  fall();
  assert.equal(hit('arrow'), false);
  assert.equal(hit('sword'), true);
  assert.ok(e.dead);
  assert.ok(sim.has(ELITES.capitan.flag));
  // si nadie lo remata, se levanta con la mitad
  const alone = duel('capitan', 'chase');
  alone.e.hp = 1;
  alone.hit('sword');
  for (let i = 0; i < 260; i++) alone.sim.step();
  assert.equal(alone.e.hp, Math.ceil(maxHp / 2));
});

test('la Luz Verde quema las flechas mientras está encendida', () => {
  for (const mode of ['idle', 'windup']) {
    const { hit, warded } = duel('luzverde', mode);
    assert.equal(hit(), false, mode);
    assert.deepEqual(warded(), ['luzverde']);
    assert.equal(hit('sword'), true);
  }
  assert.equal(duel('luzverde', 'dazed').hit(), true);
});

test('el Yunque se cierra antes con cada flecha en la barriga', () => {
  const { sim, e, hit, warded } = duel('yunque', 'dazed');
  hit();
  hit();
  assert.equal(e.maxHp - e.hp, 4);
  for (let i = 0; i < 30; i++) sim.step();
  assert.notEqual(e.mode, 'dazed');
  assert.equal(hit(), false);
  assert.deepEqual(warded(), ['yunque']);
});

test('el juego explica una vez cuándo acertarle a cada una', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  for (const [type, el] of Object.entries(ELITES)) {
    g.game.onEvent({ t: 'warded', p: g.game.player.id, id: type, x: 24, y: 1, z: 30 });
    assert.equal(document.getElementById('toast').textContent, el.arrows);
  }
  assert.equal(g.game.taughtArrows.size, 5);
});

test('en línea llega a todos que se ha librado de la flecha', async () => {
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  const p = sim.players.get(a.me.id);
  sim.enemies = [];
  sim.moveTo(p, 24, 34, 0);
  const e = sim.addEnemy('luzverde', 24, 28);
  e.update = () => null;
  const seen = [];
  const { takeEvents } = b.session;
  b.session.takeEvents = function () { const l = takeEvents.call(this); seen.push(...l); return l; };
  assert.ok(await b.until(() => b.session.enemies.some((q) => q.id === e.id), 4000));
  sim.hitEnemy(e, 2, 24, 34, 'arrow', p);
  assert.ok(await b.until(() => { b.session.takeEvents(); return seen.some((q) => q.t === 'warded' && q.id === 'luzverde' && q.p === p.id); }, 4000), 'no llega');
  stop();
});
