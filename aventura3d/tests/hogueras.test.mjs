// Hogueras: encender, descansar, viajar, volver tras caer, guardar... solos y en línea.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makeGame, makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots, sleep } from './helpers/robots.mjs';
import { CAMPFIRES, campfire, fireFlag, fireY, isLit, travelBlock } from '../src/sim/campfires.js';
import { DUNGEON as D } from '../src/sim/dungeon-data.js';
import { cleanSave } from '../src/sim/save-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { BTN, NO_CMD } from '../src/sim/player.js';

const phys = makePhysics();
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// junto al fuego, por el lado de los asientos
const beside = (f) => { const s = f.seats[0]; const d = dist(s, f); return { x: f.x + ((s.x - f.x) / d) * 1.2, z: f.z + ((s.z - f.z) / d) * 1.2 }; };
function goTo(g, f) { const p = beside(f); g.place(p.x, p.z); g.run(0.1); }

test('las once hogueras se pueden usar y al viajar se aparece en un sitio libre', () => {
  assert.equal(CAMPFIRES.length, 11);
  assert.equal(new Set(CAMPFIRES.map((f) => f.name)).size, 11);
  for (const f of CAMPFIRES) {
    assert.ok(f.name, `${f.id} no tiene nombre corto`);
    for (const p of [...f.seats, beside(f)]) {
      const y = phys.standAt(p.x, p.z);
      const q = { ...p, y };
      phys.pushOut(q, 0.4, 1.7);
      assert.ok(dist(q, p) < 0.05, `${f.name}: (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) choca con algo`);
      assert.ok(Math.abs(y - fireY(f)) < 0.7, `${f.name}: aparece a otra altura (${(y - fireY(f)).toFixed(1)} m)`);
    }
  }
});

test('desde casi cualquier punto de la isla hay una hoguera a mano', () => {
  let far = 0;
  for (const [, x, z] of WORLD.items) far = Math.max(far, Math.min(...CAMPFIRES.map((f) => dist(f, { x, z }))));
  assert.ok(far < 330, `hay un objeto a ${far.toFixed(0)} m de la hoguera más cercana`);
});

test('encender: solo sin enemigos cerca, y luego ya no vuelven', () => {
  const g = startedGame();
  const f = campfire('campo-pinar');
  goTo(g, f);
  g.press('interact');
  assert.ok(!isLit(f, g.game.session.flags), 'con lobos al lado no se puede');
  g.sim.hurtPlayer = () => false;
  const wolves = g.sim.enemies.filter((e) => dist(e.pos, f) < 40);
  assert.ok(wolves.length >= 2);
  g.sim.hitEnemy(wolves[0], 99, 0, 0, 'sword', g.game.player);
  for (const e of wolves.slice(1)) e.body.pos.x += 25; // vivos, pero apartados
  g.run(0.2);
  goTo(g, f);
  g.press('interact');
  assert.ok(isLit(f, g.game.session.flags));
  assert.ok(isLit(f, { has: (k) => k === fireFlag('campo-pinar') }));
  assert.ok(!g.sim.enemies.some((e) => dist(e.pos, f) < 45), 'los que quedaban no huyen del fuego');
  g.place(0, 40);
  g.run(200);
  assert.ok(!g.sim.enemies.some((e) => dist(e.pos, f) < 16), 'han vuelto los lobos');
  g.sim.populate();
  assert.ok(!g.sim.enemies.some((e) => dist(e.pos, f) < 16), 'vuelven al reponer la isla');
});

test('descansar cura, repone y deja pasar el tiempo', () => {
  const g = startedGame();
  g.clearEnemies();
  for (const k of ['arco', 'bombas']) g.sim.setFlag(k);
  goTo(g, campfire('aldea'));
  const p = g.game.player;
  Object.assign(p, { hp: 1, arrows: 0, bombs: 0 });
  g.press('interact');
  assert.equal(g.game.state, 'rest');
  g.game.rest('noche');
  g.run(0.1);
  assert.equal(g.game.state, 'play');
  assert.equal(p.hp, p.maxHp);
  assert.ok(p.arrows > 0 && p.bombs > 0);
  assert.ok(Math.abs(g.sim.hours - 20.5) < 0.1, `son las ${g.sim.hours}`);
  for (const n of g.sim.npcs) assert.ok(!n.route.length, `${n.name} sigue de camino`);
  // sin que pase el tiempo
  p.hp = 2;
  g.game.rest(null);
  g.run(0.1);
  assert.equal(p.hp, p.maxHp);
  assert.ok(g.sim.hours < 20.7);
  // lejos del fuego no vale
  g.place(0, 60);
  p.hp = 2;
  assert.equal(g.sim.rest(p, 'amanecer'), false);
  assert.equal(p.hp, 2);
});

test('viajar: a una encendida, desde un sitio tranquilo', () => {
  const g = startedGame();
  g.clearEnemies();
  const f = campfire('campo-costa');
  const p = g.game.player;
  g.place(0, 40);
  assert.equal(g.sim.journey(p, f.id), false, 'está apagada');
  assert.equal(g.sim.journey(p, 'nada'), false);
  g.sim.setFlag(fireFlag(f.id));
  g.press('map');
  assert.equal(g.game.state, 'map');
  g.game.journey(f.id);
  g.run(0.2);
  assert.equal(g.game.state, 'play');
  assert.ok(dist(p.pos, f) < 6, 'no ha llegado');
  // con un enemigo cerca, no
  const e = g.addEnemy('slime', p.pos.x + 9, p.pos.z);
  assert.match(travelBlock(p, g.game.session), /enemigos/);
  assert.equal(g.sim.journey(p, 'aldea'), false);
  g.sim.enemies = g.sim.enemies.filter((q) => q !== e);
  // desde la cripta tampoco
  g.place(D.crypts[0].inside.x, D.crypts[0].inside.z);
  assert.match(travelBlock(p, g.game.session), /superficie/);
  assert.equal(g.sim.journey(p, 'aldea'), false);
  // ni nadando
  g.place(233, 146);
  g.run(1);
  assert.ok(p.swimming);
  assert.equal(g.sim.journey(p, 'aldea'), false);
});

test('al caer se vuelve a la última hoguera usada, y eso se guarda', () => {
  const g = startedGame();
  g.clearEnemies();
  const f = campfire('campo-vado');
  g.sim.setFlag(fireFlag(f.id));
  g.place(0, 40);
  g.sim.journey(g.game.player, f.id);
  g.place(100, 100);
  g.run(1);
  g.sim.hurtPlayer(g.game.player, 99, 0, 0, { force: true });
  g.run(3);
  assert.equal(g.game.state, 'gameover');
  g.press('start');
  assert.ok(dist(g.game.player.pos, f) < 6, 'no vuelve junto al fuego');
  g.run(1);
  const again = makeGame({ keepSave: true });
  again.press('start');
  assert.equal(again.sim.fire, f.id);
  assert.ok(isLit(f, again.game.session.flags));
});

test('una partida guardada no puede apuntar a una hoguera apagada o inventada', () => {
  const save = (fire, flags = []) => cleanSave({ version: 2, fire, flags }).fire;
  assert.equal(save('campo-vado'), 'aldea');
  assert.equal(save('campo-vado', [fireFlag('campo-vado')]), 'campo-vado');
  for (const bad of ['x', 7, null, undefined, {}]) assert.equal(save(bad), 'aldea');
});

// ---------------- En línea ----------------
const server = await testServer();
after(() => server.close());
afterEach(stopRobots);

test('en línea: uno enciende, los dos viajan y el tiempo solo pasa si están juntos', { timeout: 60000 }, async () => {
  const { robots: [a, b], room, stop } = await party(server, 2, { network: { latency: 100, loss: 0.02 } });
  const { sim } = room;
  sim.enemies = [];
  sim.spawns = [];
  const f = campfire('campo-este');
  const at = beside(f);
  sim.players.get(a.me.id).respawn(at.x, at.z);
  await sleep(700);
  let i = 0;
  a.think = () => ({ ...NO_CMD, b: i++ % 30 === 0 ? BTN.interact : 0 });
  assert.ok(await a.until(() => b.session.flags.has(fireFlag(f.id)), 5000), 'el compañero no la ve encendida');
  a.think = () => NO_CMD;
  // lejos uno de otro: cura, pero no pasa el tiempo
  const before = sim.hours;
  sim.players.get(a.me.id).hp = 2;
  a.session.rest('noche');
  assert.ok(await a.until(() => a.events.some((e) => e.t === 'rest'), 4000));
  assert.ok(Math.abs(sim.hours - before) < 0.5, 'el tiempo ha pasado con un compañero lejos');
  assert.equal(sim.players.get(a.me.id).hp, sim.maxHp);
  // el otro viaja hasta allí
  b.session.journey(f.id);
  assert.ok(await b.until(() => dist(b.me.pos, f) < 6, 4000), 'no ha llegado');
  assert.ok(await a.until(() => dist(a.session.players.get(b.me.id).pos, f) < 6, 3000), 'su compañero no lo ve llegar');
  assert.ok(dist(a.me.pos, b.me.pos) > 0.7, 'uno encima de otro');
  a.session.rest('noche');
  assert.ok(await b.until(() => Math.abs(b.session.hours - 20.5) < 0.3, 4000), 'no ha pasado el tiempo para los dos');
  // peticiones raras: no hacen nada ni rompen la sala
  for (const id of ['nada', 7, null, { a: 1 }]) { b.session.journey(id); b.session.rest(id); }
  await sleep(500);
  assert.ok(dist(sim.players.get(b.me.id).pos, f) < 6);
  assert.equal(room.members.size, 2);
  stop();
});
