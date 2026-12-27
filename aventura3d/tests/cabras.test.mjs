// Las cabras de los Arce: de día, los lobos acorralan a una sobre su peña; si los vences, te sigue a la aldea.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { GOATS } from '../src/sim/flock.js';
import { Simulation } from '../src/sim/simulation.js';
import { interactionFor } from '../src/sim/interactions.js';
import { cleanSave } from '../src/sim/save-data.js';
import { generateRocks } from '../src/sim/world-gen.js';
import { PROTOCOL } from '../src/net/protocol.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// De día, con la cripta ya pisada, las "done" primeras en casa y Maren a "back" metros al sur de la peña
function morning(done = 0, back = 12) {
  const g = startedGame();
  g.clearEnemies();
  const { sim } = g;
  sim.setFlag('cripta');
  for (const c of GOATS.slice(0, done)) sim.setFlag(c.flag);
  sim.hours = 11;
  sim.timeSpeed = 0;
  const { rock } = GOATS[done];
  g.place(rock.x, rock.z + back);
  sim.step();
  return g;
}
const slay = (sim) => { for (const e of sim.flock.foes) e.dead = true; };
// Vence a los lobos y se acerca a la peña hasta que la cabra la sigue
function fetch(g) {
  slay(g.sim);
  const { rock } = g.sim.flock.goat;
  g.run(12, () => { g.hold('forward'); g.lookAt(rock.x, rock.z); return g.sim.flock.mode === 'sigue'; });
  g.release();
}
// Camina en línea recta hacia un punto, saltando y rodeando si algo se cruza
function head(g, x, z, seconds, stop) {
  const p = g.game.player;
  let from = { ...p.pos };
  let side = 0;
  g.hold('forward', 'sprint');
  g.run(seconds, (i) => {
    p.stamina = 100;
    if (i % 30 === 29) { side = flat(p.pos, from) < 1.2 ? (side || 1.2) * -1.3 : side * 0.6; from = { ...p.pos }; }
    g.input.yaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z)) + Math.max(-2, Math.min(2, side));
    if (i % 50 === 0) g.input.pressed.add('jump');
    return stop() || flat(p.pos, { x, z }) < 1;
  });
  g.release();
}

test('cada peña existe, la cabra está en lo alto y los lobos, debajo', () => {
  const rocks = generateRocks();
  GOATS.forEach((c, i) => {
    const rock = rocks.find((r) => flat(r, c.rock) < 0.05);
    assert.ok(rock, `${c.id}: no hay ninguna roca ahí`);
    const { sim } = morning(i, 40);
    assert.equal(sim.flock.mode, 'cercada');
    assert.equal(sim.flock.goat.id, c.id);
    assert.ok(sim.flock.pos.y > rock.y + 1, `${c.id}: no está en lo alto`);
    assert.equal(sim.flock.foes.length, c.wolves);
    for (const e of sim.flock.foes) assert.ok(e.pos.y < sim.flock.pos.y + 1.5, `${c.id}: un lobo está por encima de ella`);
  });
});

test('las tres se pueden llevar andando hasta la aldea, y allí se quedan', () => {
  GOATS.forEach((c, i) => {
    const g = morning(i);
    const { sim } = g;
    fetch(g);
    assert.equal(sim.flock.mode, 'sigue', c.id);
    const [coins, hp] = [sim.coins, sim.maxHp];
    let far = 0;
    const stop = () => { far = Math.max(far, sim.flock.out ? flat(sim.flock.pos, g.game.player.pos) : 0); return sim.has(c.flag); };
    if (c.id === 'abuela') head(g, -45, 255, 60, stop); // rodea la granja de los Arce: el robot no sabe salir de sus muros
    head(g, 0, 36, 120, stop);
    assert.ok(sim.has(c.flag), `${c.id}: no llega (${sim.flock.mode}, a ${flat(sim.flock.pos, c.home).toFixed(0)} m)`);
    assert.ok(far < 12, `${c.id}: se queda a ${far.toFixed(1)} m`);
    assert.equal(sim.maxHp - hp, c.heart ? 2 : 0);
    assert.ok(sim.coins - coins >= (c.coins ?? 0));
    assert.ok(!sim.flock.out);
  });
});

test('solo pasa de día y después de pisar la cripta; si no va nadie, los lobos la dejan y vuelven otro día', () => {
  const sim = new Simulation({ phys: makePhysics() });
  sim.addPlayer({ name: 'Maren' });
  const go = (h, s = 1) => { sim.hours = h; for (let i = 0; i < s * 60; i++) sim.step(); };
  go(11);
  assert.ok(!sim.flock.out, 'sale antes de pisar la cripta');
  sim.setFlag('cripta');
  const before = sim.enemies.length;
  go(11);
  assert.equal(sim.flock.mode, 'cercada');
  assert.equal(sim.enemies.length, before + GOATS[0].wolves);
  go(17);
  assert.ok(!sim.flock.out);
  assert.equal(sim.enemies.length, before, 'quedan lobos sueltos');
  go(23, 70);
  assert.ok(!sim.flock.out, 'sale de noche');
  go(10);
  assert.equal(sim.flock.mode, 'cercada');
  for (const c of GOATS) sim.setFlag(c.flag);
  go(17); go(10, 70);
  assert.ok(!sim.flock.out, 'con las tres en casa ya no pasa');
});

test('con un enemigo cerca no da un paso; al vencerlo, sigue', () => {
  const g = morning();
  const { sim } = g;
  fetch(g);
  const slime = g.addEnemy('slime', sim.flock.pos.x + 4, sim.flock.pos.z + 3);
  g.run(0.4);
  assert.equal(sim.flock.mode, 'asustada');
  const at = { ...sim.flock.pos };
  g.game.player.invuln = 99;
  g.walkTo(at.x, at.z + 16, { seconds: 8 });
  assert.ok(flat(at, sim.flock.pos) < 0.01, 'anda con el enemigo al lado');
  slime.dead = true;
  g.run(4);
  assert.equal(sim.flock.mode, 'sigue');
  assert.ok(flat(sim.flock.pos, g.game.player.pos) < 4);
});

test('si quien la lleva viaja o se va, espera donde está; vuelve a seguirlo, y sola regresa a su peña', () => {
  const g = morning();
  const { sim } = g;
  fetch(g);
  g.walkTo(-49, -70, { seconds: 8 });
  g.run(2);
  const at = { ...sim.flock.pos };
  g.place(0, 34);
  g.run(1);
  assert.equal(sim.flock.mode, 'espera');
  assert.ok(!sim.has(GOATS[0].flag), 'llega sola a la aldea');
  sim.passTime(20);
  g.run(1);
  assert.equal(sim.flock.mode, 'espera', 'descansar la hace desaparecer');
  g.place(at.x + 2, at.z);
  g.run(0.3);
  assert.equal(sim.flock.mode, 'sigue');
  g.place(0, 34);
  g.run(95);
  assert.ok(!sim.flock.out);
  sim.hours = 11;
  g.run(62);
  assert.equal(sim.flock.mode, 'cercada');
  assert.equal(sim.flock.goat.id, GOATS[0].id);
});

test('al caer y volver a empezar, los lobos siguen ahí y no se doblan', () => {
  const g = morning();
  const { sim } = g;
  sim.populate();
  const wolves = () => sim.enemies.filter((e) => e.type === 'lobo' && flat(e.pos, GOATS[0].rock) < 25).length;
  g.run(0.2);
  assert.equal(sim.flock.mode, 'cercada');
  assert.equal(wolves(), GOATS[0].wolves);
});

test('la leche cura una vez al día, solo a quien le hace falta', () => {
  const g = startedGame();
  const { sim } = g;
  const p = g.game.player;
  const { home, flag, id } = GOATS[0];
  g.place(home.x + 1.2, home.z);
  assert.notEqual(interactionFor(p, sim)?.kind, 'milk', 'aún no ha vuelto');
  sim.setFlag(flag);
  sim.npcs.forEach((n) => { n.pos.x += 500; }); // que nadie se ponga delante
  assert.equal(interactionFor(p, sim)?.kind, 'pet', 'con toda la vida no hace falta leche: solo se la acaricia');
  p.hp = 1;
  assert.equal(interactionFor(p, sim)?.kind, 'milk');
  sim.interact(p);
  assert.equal(p.hp, p.maxHp);
  p.hp = 1;
  assert.equal(interactionFor(p, sim)?.kind, 'pet', `${id} da leche dos veces`);
  sim.hours = 23.999;
  g.run(0.5);
  assert.equal(interactionFor(p, sim)?.kind, 'milk', 'otro día no da');
});

test('las que han vuelto se guardan, y una partida antigua empieza por la primera', () => {
  const g = morning(1);
  const back = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 2, ...g.sim.toSave() }) });
  back.addPlayer({ name: 'Maren' });
  back.step();
  assert.equal(back.flock.goat.id, GOATS[1].id);
  const old = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 1, pos: { x: 0, z: 34 }, hours: 11, flags: ['cripta'] }) });
  old.addPlayer({ name: 'Maren' });
  old.step();
  assert.equal(old.flock.goat.id, GOATS[0].id);
});

test('en línea se ve de lejos, sigue a uno del grupo y llega para todos', async () => {
  assert.ok(PROTOCOL >= 14);
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  sim.setFlag('cripta');
  sim.hours = 11;
  const { rock, home, flag } = GOATS[0];
  sim.moveTo(pa, rock.x + 60, rock.z + 60, 0);
  sim.moveTo(pb, 480, 175, 0);
  assert.ok(await a.until(() => a.session.flock.mode === 'cercada', 4000), 'no se ve a 85 m');
  assert.ok(!b.session.flock.out, 'se envía a quien no puede verla');
  slay(sim);
  sim.enemies = sim.enemies.filter((e) => flat(e.pos, rock) > 30);
  sim.moveTo(pa, rock.x, rock.z + 3.5, 0);
  assert.ok(await a.until(() => a.session.flock.mode === 'sigue', 5000), 'no la sigue');
  // el último tramo: los dos, ya en la aldea
  Object.assign(sim.flock.pos, { x: home.x, y: 4.5, z: home.z + 15 });
  sim.moveTo(pa, home.x, home.z + 14, 0);
  sim.moveTo(pb, home.x + 1, home.z, 0);
  sim.flock.trail = [{ ...sim.flock.pos }, { ...pa.pos }, { x: home.x, y: 4.5, z: home.z + 11 }];
  assert.ok(await b.until(() => b.session.flags.has(flag), 5000), 'el resto del grupo no lo recibe');
  for (const n of sim.npcs) n.pos.x += 500;
  pb.hp = 1;
  assert.ok(await b.until(() => b.session.me.hp === 1 && interactionFor(b.session.me, b.session)?.kind === 'milk', 4000), 'no sale el aviso de la leche');
  sim.interact(pb);
  assert.ok(await b.until(() => b.session.flock.milked === 1, 4000), 'no se entera de que ya la ha dado');
  stop();
});
