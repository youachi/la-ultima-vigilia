// Las marcas del mapa: señalar un sitio o un encargo, verlas en grupo, y lo que queda tras la historia.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, startedGame, text } from './helpers/harness.mjs';
import { testServer, party, stopRobots, sleep, Robot } from './helpers/robots.mjs';
import { MAIN_QUEST, SIDE_QUESTS, sideSpots, sideState, leftToDo } from '../src/sim/quests-data.js';
import { CHALLENGES, chestFlag } from '../src/sim/challenges-data.js';
import { ELITES } from '../src/sim/elites-data.js';
import { PLACES, placeFlag } from '../src/sim/places-data.js';
import { loadMark, writeMark } from '../src/save.js';
import { WORLD } from '../src/sim/world-data.js';

const hidden = (id) => document.getElementById(id).hidden;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const quest = (id) => SIDE_QUESTS.find((q) => q.id === id);
const server = await testServer();
after(() => server.close());
afterEach(stopRobots);

test('todo encargo pendiente lleva a algún sitio de la isla', () => {
  const s = { flags: new Set(), talked: new Set(SIDE_QUESTS.map((q) => q.giver)), collected: new Set(), kills: {} };
  for (const q of SIDE_QUESTS) {
    const spots = sideSpots(q, s);
    assert.equal(spots.length, q.done.length, q.name);
    for (const p of spots) assert.ok(Math.hypot(p.x, p.z) < 700, `${q.name}: ${JSON.stringify(p)}`);
    assert.equal(new Set(spots.map((p) => `${p.x} ${p.z}`)).size, spots.length, `${q.name}: dos cosas en el mismo sitio`);
  }
});

test('un sitio marcado se señala en pantalla y se quita al llegar', () => {
  const g = startedGame();
  g.clearEnemies();
  const { marks } = g.game;
  assert.ok(hidden('mark-0'));
  g.place(0, 60);
  marks.put({ x: 0.3, z: 95.2 });
  g.run(1);
  assert.deepEqual(marks.mine, { x: 0, z: 95 });
  assert.equal(hidden('mark-0'), false);
  assert.match(text('mark-0-text'), /^3\d m$/);
  g.place(3, 97);
  g.run(1);
  assert.equal(marks.mine, null);
  assert.ok(hidden('mark-0'));
});

test('seguir un encargo: va a lo más cercano que falta, no baila, pasa a lo siguiente y acaba en quien lo pidió', () => {
  const g = startedGame();
  g.clearEnemies();
  const { game, sim } = g;
  const { marks } = game;
  sim.talked.add('mirta');
  g.place(380, -20); // cerca del Santuario de las Campanas
  marks.follow('tesoros');
  const area = (id) => CHALLENGES.find((c) => c.id === id).area;
  assert.ok(dist(marks.spot, area('templo')) < 1);
  g.run(0.5);
  assert.equal(text('quest-mark'), 'Las reliquias del Vigía · 0/4');
  g.place(120, 235); // ahora la Torre está más cerca, pero la marca no cambia
  g.run(1);
  assert.ok(dist(marks.spot, area('templo')) < 1);
  sim.setFlag('cofre:reto-templo');
  g.run(1);
  assert.ok(dist(marks.spot, area('torre')) < 1);
  g.place(area('torre').x + 4.5, area('torre').z); // llegar no la quita: aún no está hecho
  g.run(1);
  assert.ok(marks.quest);
  for (const c of CHALLENGES) sim.setFlag(chestFlag(c));
  g.run(1);
  const edda = game.npcs.find((n) => n.id === 'mirta');
  assert.equal(marks.spot, edda.pos);
  assert.match(text('quest-mark'), /cumplido/);
  sim.setFlag(quest('tesoros').reward);
  g.run(1);
  assert.equal(marks.quest, null);
  assert.equal(marks.mine, null);
  assert.ok(hidden('quest-mark'));
});

test('señalar otra vez lo quita, y marcar un sitio deja de seguir el encargo', () => {
  const g = startedGame();
  g.clearEnemies();
  const { marks } = g.game;
  g.sim.talked.add('odon');
  marks.follow('pinzas');
  assert.ok(marks.mine);
  marks.follow('pinzas');
  assert.equal(marks.mine, null);
  marks.follow('pinzas');
  marks.put({ x: 200, z: 0 });
  g.run(0.5);
  assert.equal(marks.quest, null);
  assert.deepEqual(marks.mine, { x: 200, z: 0 });
});

test('lo señalado se conserva al volver otro día, y una partida nueva empieza sin marcas', () => {
  const again = () => { const g = makeGame({ keepSave: true }); assert.equal(g.game.marks.mine, null, 'detrás del título no hay marca'); g.game.continueGame(); return g; };
  let g = startedGame();
  g.clearEnemies();
  g.sim.talked.add('odon');
  g.game.marks.put({ x: 200, z: 0 });
  g.game.leave();
  g = again();
  assert.deepEqual(g.game.marks.mine, { x: 200, z: 0 });
  g.game.marks.follow('pinzas');
  g.game.leave();
  g = again();
  assert.equal(g.game.marks.quest?.id, 'pinzas');
  assert.ok(g.game.marks.mine);
  // si el encargo se cumple y se cobra, no vuelve
  g.sim.setFlag(quest('pinzas').reward);
  g.run(0.5);
  g.game.leave();
  g = again();
  assert.equal(g.game.marks.mine, null);
  g.game.marks.put({ x: 200, z: 0 });
  g.game.newGame();
  assert.equal(g.game.marks.mine, null);
  g.game.leave();
  g = again();
  assert.equal(g.game.marks.mine, null, 'la de la partida anterior no reaparece');
});

test('una marca guardada estropeada no se usa, y no se acumulan sin fin', () => {
  let g = startedGame();
  g.game.leave();
  for (const raw of ['{', '5', '[1,null]', '[["solo",{"x":"a","z":1}]]', '[["solo",{"x":1e9,"z":1}]]', '[["solo",{"quest":"no-existe"}]]', '[["solo",{"quest":"pinzas"}]]', '[["solo",null]]']) {
    localStorage.setItem('tavi-nimbra-marcas', raw);
    g = makeGame({ keepSave: true });
    g.game.continueGame();
    g.run(0.3);
    assert.equal(g.game.marks.mine, null, raw);
  }
  localStorage.clear();
  for (let i = 0; i < 40; i++) writeMark(`grupo${i}`, { x: i, z: 0 });
  assert.equal(JSON.parse(localStorage.getItem('tavi-nimbra-marcas')).length, 12);
  assert.deepEqual(loadMark('grupo39'), { x: 39, z: 0 });
});

test('en línea: al reabrir la partida del grupo otro día, cada uno recupera su marca', async () => {
  const { robots: [a, b], room } = await party(server, 2);
  assert.equal(a.session.group, room.group);
  assert.equal(b.session.group, room.group);
  localStorage.clear();
  writeMark(room.group, { x: 120, z: 260 });
  const g = makeGame({ keepSave: true });
  g.game.enterOnline(a.session);
  assert.deepEqual(g.game.marks.mine, { x: 120, z: 260 });
  assert.ok(await b.until(() => b.session.marks.get(a.me.id)?.x === 120), 'y el grupo la ve');
  g.game.marks.put(null);
  assert.equal(loadMark(room.group), null);
});

test('desde la cripta, la marca lleva a la salida', () => {
  const g = startedGame();
  g.game.marks.put({ x: 200, z: 0 });
  g.place(2000, 0);
  g.run(0.5);
  assert.ok(g.game.markList[0].x > 1500);
});

test('terminada la historia, el objetivo dice lo que queda, y cuando no queda nada también', () => {
  const g = startedGame();
  g.clearEnemies();
  const { sim } = g;
  sim.talked.add('ilen');
  for (const { done } of MAIN_QUEST.steps) if (done.flag) sim.setFlag(done.flag);
  g.run(0.5);
  assert.match(text('quest-help'), /^Quedan \d+\sencargos.*en el mapa \(M\)$/);
  assert.match(leftToDo(sim), new RegExp(`^${SIDE_QUESTS.length}\\sencargos, 4\\spruebas, 5\\scriaturas y ${PLACES.length}\\slugares$`));
  for (const q of SIDE_QUESTS) sim.setFlag(q.reward);
  for (const c of CHALLENGES) sim.setFlag(chestFlag(c));
  for (const e of Object.values(ELITES).slice(1)) sim.setFlag(e.flag);
  for (const p of PLACES) sim.setFlag(placeFlag(p));
  assert.match(leftToDo(sim), /^1\scriatura$/);
  sim.setFlag(Object.values(ELITES)[0].flag);
  assert.equal(leftToDo(sim), '');
  g.run(0.5);
  assert.equal(text('quest-help'), 'En la carta de Halmar no queda nada en blanco.');
});

test('en línea: el grupo ve la marca, se avisa una vez, y se conserva al volver de un corte', async () => {
  const { robots: [a, b], room } = await party(server, 2);
  a.session.setMark({ x: 120, z: 260 });
  assert.ok(await b.until(() => b.session.marks.get(a.me.id)));
  assert.deepEqual(b.session.marks.get(a.me.id), { x: 120, z: 260 });
  a.session.setMark({ x: 130, z: 260 });
  assert.ok(await b.until(() => b.session.marks.get(a.me.id).x === 130));
  await b.until(() => b.events.filter((e) => e.t === 'mark').length >= 2);
  assert.deepEqual(b.events.filter((e) => e.t === 'mark').map((e) => e.moved), [false, true]);
  assert.equal(a.events.some((e) => e.t === 'mark'), false, 'la propia no se avisa');

  // b se queda sin red; mientras, a quita la suya y b pone una: al volver, los dos están al día
  b.connection.drop();
  b.session.setMark({ x: -5, z: 7 });
  a.session.setMark(null);
  assert.ok(await a.until(() => a.session.marks.get(b.me.id)?.x === -5), 'la que puso durante el corte llega');
  assert.ok(await b.until(() => !b.session.marks.has(a.me.id)));

  // quien entra más tarde la ve
  const c = new Robot(server, { name: 'Tarde', look: 3 });
  await c.join(a.code);
  assert.ok(await c.until(() => c.session.marks.get(b.me.id)?.x === -5));
  c.stop();

  // lo que no es una marca no se acepta
  const before = room.members.get(a.me.id).mark;
  for (const at of [[1], [1, 'x'], [1e9, 0], [0.5, 1], { x: 1 }, 'hola', undefined]) a.connection.send({ k: 'mark', at });
  await sleep(200);
  assert.equal(room.members.get(a.me.id).mark, before);
});

test('las zonas que piden los encargos existen en la isla', () => {
  for (const q of SIDE_QUESTS) for (const d of q.done) if (d.visited) assert.ok(WORLD.regions.some((r) => r.name === d.visited));
  assert.equal(sideState(quest('mapa'), { flags: new Set(), talked: new Set(), collected: new Set(), kills: {} }), 'oculto');
});
