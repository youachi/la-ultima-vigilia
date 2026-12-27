// La aventura completa, de principio a fin, jugada por robots que solo usan órdenes de jugador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bot } from './helpers/bot.mjs';
import { LocalSession } from '../src/local-session.js';
import { Simulation } from '../src/sim/simulation.js';
import { cleanSave } from '../src/sim/save-data.js';
import { Physics } from '../src/sim/physics.js';
import { generateTrees, generateRocks, buildSolids } from '../src/sim/world-gen.js';
import { MAIN_QUEST, mainStep } from '../src/sim/quests-data.js';
import { DUNGEON as D } from '../src/sim/dungeon-data.js';
import { BTN, NO_CMD } from '../src/sim/player.js';

const phys = new Physics(buildSolids(generateTrees(), generateRocks()));
const DT = 1 / 60;
const LIMIT = 40 * 60 * 60; // 40 minutos de juego

const stepName = (s) => mainStep(s)?.text ?? 'terminada';
const where = (p) => `(${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)}) vida ${p.hp}`;

// guardar -> texto -> leer, como hace el navegador
const roundTrip = (save) => cleanSave(JSON.parse(JSON.stringify({ ...save, version: 2, savedAt: 1 })));

test('la historia se completa en solitario, guardando y cargando en cada paso', (t) => {
  let s = new LocalSession(phys);
  let bot = new Bot(s);
  let deaths = 0;
  let last = stepName(s);
  let since = 0;
  const times = [];
  let i = 0;
  for (; i < LIMIT && mainStep(s); i++) {
    s.update(DT, bot.think());
    s.takeEvents();
    if (s.me.dead) { deaths++; s.respawn(); bot = new Bot(s); }
    if (stepName(s) !== last) {
      times.push(`${last}: ${Math.round((i - since) / 60)} s`);
      last = stepName(s);
      since = i;
      // cerrar el juego justo aquí y volver a abrirlo
      const save = roundTrip(s.toSave());
      const before = [...s.flags].sort();
      s = new LocalSession(phys, save);
      bot = new Bot(s);
      assert.deepEqual([...s.flags].sort(), before, 'se pierden marcas al guardar');
      assert.equal(s.coins, save.coins);
    }
    assert.ok(i - since < 8 * 60 * 60, `atascado en «${last}» en ${where(s.me)}`);
  }
  assert.equal(mainStep(s), null, `sin terminar: «${stepName(s)}» en ${where(s.me)}`);
  assert.ok(s.flags.has('faro') && s.flags.has('poniente'));
  t.diagnostic(`terminada en ${(i / 3600).toFixed(1)} min de juego, ${deaths} derrotas`);
  t.diagnostic(times.join(' · '));
});

// Una simulación compartida vista por cada jugador, con la misma forma que una sesión
const seat = (sim, me) => ({
  me, phys: sim.phys, dungeon: sim.dungeon,
  get players() { return sim.players; }, get enemies() { return sim.enemies; }, get flags() { return sim.flags; }, get talked() { return sim.talked; },
  get collected() { return sim.collected; }, get kills() { return sim.kills; }, get memory() { return sim.memory; }, get npcs() { return sim.npcs; }, get shots() { return sim.shots; },
  selectItem: (i) => sim.selectItem(me, i), endTalk: () => sim.endTalk(me),
});

test('la historia se completa con 2 jugadores, y una partida a medias se recupera', (t) => {
  const open = (save) => {
    const sim = new Simulation({ phys: new Physics(phys), save, solo: false });
    const bots = [0, 1].map((k) => new Bot(seat(sim, sim.addPlayer({ name: `R${k}`, look: k }))));
    return { sim, bots };
  };
  let g = open(null);
  let last = '';
  let since = 0;
  let saved = false;
  let revived = 0;
  let i = 0;
  for (; i < LIMIT && mainStep(g.sim); i++) {
    for (const b of g.bots) g.sim.stepPlayerInput(b.s.me, b.think());
    g.sim.step();
    for (const e of g.sim.takeEvents()) if (e.t === 'revived') revived++;
    if (stepName(g.sim) !== last) { last = stepName(g.sim); since = i; }
    if (!saved && g.sim.flags.has('bombas')) {
      saved = true;
      const before = [...g.sim.flags].sort();
      g = open(roundTrip(g.sim.toSave()));
      assert.deepEqual([...g.sim.flags].sort(), before);
    }
    assert.ok(i - since < 8 * 60 * 60, `atascados en «${last}»: ${g.bots.map((b) => where(b.s.me)).join(' y ')}`);
  }
  assert.equal(mainStep(g.sim), null, `sin terminar: «${last}»`);
  assert.ok(saved);
  t.diagnostic(`terminada en ${(i / 3600).toFixed(1)} min de juego, ${revived} reanimaciones`);
});

test('cada paso de la historia tiene sitio en el mapa y condición alcanzable', () => {
  for (const st of MAIN_QUEST.steps) {
    assert.ok(Number.isFinite(st.at.x) && Number.isFinite(st.at.z), st.text);
    assert.ok(st.done.flag || st.done.talked, st.text);
  }
});

test('los bloques nunca se pueden quedar mal: la palanca y salir de la sala los devuelven', () => {
  const sim = new Simulation({ phys: new Physics(phys) });
  const p = sim.addPlayer({ name: 'A' });
  sim.setFlag('abierta:cerradura');
  const b = sim.dungeon.blocks[0];
  const push = () => { // arrincona el bloque contra la pared oeste
    p.respawn(b.x + 1.5, b.z);
    for (let i = 0; i < 300; i++) { sim.stepPlayerInput(p, { ...NO_CMD, mx: -1 }); sim.step(); }
  };
  push();
  assert.equal(b.x, D.blockArea.x0, 'el bloque llega al borde de su zona y no más');
  p.respawn(D.lever.x - 1, D.lever.z);
  for (let i = 0; i < 5; i++) { sim.stepPlayerInput(p, { ...NO_CMD, b: BTN.interact }); sim.step(); }
  assert.deepEqual([b.x, b.z], [D.blocks[0].x, D.blocks[0].z], 'la palanca lo devuelve');
  push();
  p.respawn(2000, -20);
  for (let i = 0; i < 60; i++) { sim.stepPlayerInput(p, NO_CMD); sim.step(); }
  assert.deepEqual([b.x, b.z], [D.blocks[0].x, D.blocks[0].z], 'salir de la sala lo devuelve');
});

test('sin flechas ni bombas no te quedas atascado: se recuperan', () => {
  const sim = new Simulation({ phys: new Physics(phys) });
  const p = sim.addPlayer({ name: 'A' });
  p.arrows = 0;
  p.bombs = 0;
  for (let i = 0; i < 60 * 60; i++) { sim.stepPlayerInput(p, NO_CMD); sim.step(); }
  assert.ok(p.arrows > 0 && p.bombs > 0);
});

test('la dificultad sube con el número de jugadores', () => {
  const hp = (n) => {
    const sim = new Simulation({ phys: new Physics(phys), solo: false });
    for (let i = 0; i < n; i++) sim.addPlayer({ name: `J${i}` });
    return sim.addEnemy('crab', 0, 0).maxHp;
  };
  assert.deepEqual([hp(1), hp(2), hp(4)], [4, 6, 10]);
});
