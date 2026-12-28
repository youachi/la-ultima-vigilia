// Los recuerdos: volver a pelear con los jefes ante su vela, con cronómetro y mejor marca del grupo.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics, text } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { Bot } from './helpers/bot.mjs';
import { LocalSession } from '../src/local-session.js';
import { Simulation } from '../src/sim/simulation.js';
import { MEMORIES, MEMORY_IDS, MEMORY_COINS, MEMORY_HEART, SLOWEST, clock } from '../src/sim/memory.js';
import { interactionFor } from '../src/sim/interactions.js';
import { MAIN_QUEST } from '../src/sim/quests-data.js';
import { DUNGEON } from '../src/sim/dungeon-data.js';
import { cleanSave } from '../src/sim/save-data.js';
import { deeds } from '../src/chart.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

const ENDED = ['cripta', 'arco', 'bombas', 'abierta:jefe', ...MAIN_QUEST.steps.map((s) => s.done.flag).filter(Boolean)];
const HEARTS = ['cota', 'peto', 'brisa', 'ilen'].map((h) => `corazon:${h}`);
const boss = (id) => DUNGEON.crypts.find((c) => c.boss.type === id).boss;
const beside = (p, id) => p.respawn(MEMORIES[id].x - 1, MEMORIES[id].z);
const load = (data) => cleanSave(JSON.parse(JSON.stringify({ version: 2, ...data })));

function game({ flags = ENDED, solo = true } = {}) {
  const sim = new Simulation({ phys: makePhysics(), save: { flags }, solo });
  return { sim, p: sim.addPlayer({ name: 'Ana' }) };
}
const run = (sim, seconds) => { for (let i = 0; i < seconds * 60; i++) sim.step(); };
const finish = (sim) => { const e = sim.memory.foe; Object.assign(e, { phase: 3, mode: 'dazed', hp: 1, flash: 0 }); sim.hitEnemy(e, 5, e.pos.x, e.pos.z + 1, 'sword', [...sim.players.values()][0]); };

test('las velas solo se pueden usar con los dos faros encendidos, y de una en una', () => {
  for (const id of MEMORY_IDS) {
    const before = game({ flags: ENDED.filter((f) => f !== 'poniente') });
    beside(before.p, id);
    assert.notEqual(interactionFor(before.p, before.sim)?.kind, 'recall');
    const { sim, p } = game();
    beside(p, id);
    assert.equal(interactionFor(p, sim).id, id);
    sim.interact(p);
    assert.equal(sim.enemies.filter((e) => e.type === id).length, 1);
    assert.equal(interactionFor(p, sim), null, 'ya está en pie');
    // el centro de la cámara es la salida: en plena pelea no puede sacarte de allí
    p.respawn(boss(id).x, boss(id).z);
    assert.equal(interactionFor(p, sim), null);
    const other = MEMORY_IDS.find((k) => k !== id);
    beside(p, other);
    assert.ok(interactionFor(p, sim).no);
    sim.interact(p);
    assert.equal(sim.enemies.filter((e) => e.type === other).length, 0);
  }
});

test('vencer apunta la marca, solo la mejor, y da monedas; a los dos, un corazón una vez', () => {
  const { sim, p } = game();
  const flags = sim.flags.size;
  const win = (id, seconds) => {
    beside(p, id);
    sim.interact(p);
    sim.memory.now.t = seconds;
    sim.takeEvents();
    finish(sim);
    assert.equal(sim.memory.now, null);
    return sim.takeEvents().find((e) => e.t === 'remembered');
  };
  assert.deepEqual({ ...win('boss', 84.31) }, { t: 'remembered', id: 'boss', time: 843, party: 1, old: undefined, oldParty: undefined, record: true, heart: false });
  assert.equal(sim.coins, MEMORY_COINS);
  assert.equal(win('boss', 90).record, false);
  assert.equal(sim.memory.best.boss, 843);
  assert.equal(win('boss', 60).old, 843);
  assert.equal(sim.memory.best.boss, 600);
  const { maxHp } = sim;
  assert.equal(win('sira', 100).heart, true);
  assert.equal(sim.maxHp, maxHp + 2);
  assert.equal(win('sira', 99).heart, false);
  assert.equal(sim.flags.size, flags + 3, 'no toca la historia');
  assert.ok(sim.has(MEMORY_HEART));
  run(sim, 1);
  assert.ok(!sim.pickups.some((i) => i.kind === 'light'), 'no deja otra ascua');
});

test('si la cámara se queda vacía o cae quien juega, el recuerdo se deshace', () => {
  const { sim, p } = game();
  beside(p, 'boss');
  sim.interact(p);
  run(sim, 2);
  assert.ok(sim.memory.now.t > 1.9);
  p.respawn(2000, 4);
  run(sim, 6);
  assert.equal(sim.memory.now, null);
  assert.ok(!sim.enemies.some((e) => e.type === 'boss' || e.summoned));
  assert.ok(sim.takeEvents().some((e) => e.t === 'forgotten'));

  const s = new LocalSession(makePhysics(), { flags: ENDED });
  beside(s.me, 'sira');
  s.sim.interact(s.me);
  s.me.dead = true;
  s.respawn();
  s.sim.step();
  assert.equal(s.memory.now, null);
  assert.ok(!s.enemies.some((e) => e.type === 'sira'));
});

test('se mide con lo fuerte que esté el grupo, y golpea dos veces seguidas', () => {
  const weak = game();
  const strong = game({ flags: [...ENDED, ...HEARTS, 'espada-templada', 'mejora:filo'] });
  for (const { sim, p } of [weak, strong]) {
    beside(p, 'boss');
    sim.interact(p);
    assert.ok(sim.memory.foe.damage * 7 >= sim.maxHp && sim.memory.foe.damage * 2 < sim.maxHp, 'ni un golpe ni veinte');
  }
  assert.ok(strong.sim.memory.foe.maxHp > weak.sim.memory.foe.maxHp && weak.sim.memory.foe.maxHp > 24);
  const e = weak.sim.memory.foe;
  weak.p.calm = 99;
  const modes = [];
  for (let i = 0; i < 60 * 12; i++) {
    weak.p.respawn(e.pos.x + 2, e.pos.z);
    weak.sim.step();
    if (modes.at(-1) !== e.mode) modes.push(e.mode);
  }
  assert.match(modes.join(' '), /windup slam windup slam dazed/);
});

test('un robot vence a los dos recuerdos con órdenes de jugador', () => {
  for (const id of MEMORY_IDS) {
    const s = new LocalSession(makePhysics(), { flags: [...ENDED, ...HEARTS, 'espada-templada'] });
    beside(s.me, id);
    s.sim.interact(s.me);
    const bot = new Bot(s);
    for (let i = 0; i < 60 * 180 && s.memory.now; i++) s.update(1 / 60, bot.think());
    assert.ok(s.memory.best[id] > 50, `${id}: no lo vence`);
  }
});

test('las marcas se guardan; las partidas antiguas y las estropeadas cargan sin ellas', () => {
  const { sim, p } = game();
  assert.ok(!('best' in sim.toSave(p)), 'sin marcas el guardado es el de siempre');
  sim.memory.best = { boss: 843 };
  assert.deepEqual(load(sim.toSave(p)).best, { boss: 843 });
  assert.deepEqual(new Simulation({ phys: makePhysics(), save: load(sim.toSave(p)) }).memory.best, { boss: 843 });
  assert.equal(load({ coins: 4 }).best, undefined);
  for (const best of [null, 7, 'x', [], { boss: -4 }, { boss: NaN }, { boss: '9' }, { otro: 50 }]) assert.equal(load({ best }).best, undefined);
  assert.deepEqual(load({ best: { sira: 1e9 } }).best, { sira: SLOWEST });
});

test('la marca dice cuántos erais: los que llegaron a estar a la vez, y solo cambia al mejorarla', () => {
  const { sim, p } = game({ solo: false });
  const others = ['Bea', 'Carlos', 'Dani'].map((name) => sim.addPlayer({ name }));
  const fight = (inside, seconds, during = () => {}) => {
    for (const o of others) o.respawn(2000, 4);
    for (const o of [p, ...inside]) { beside(o, 'boss'); o.calm = 99; }
    sim.interact(p);
    run(sim, 0.5);
    during();
    run(sim, 0.5);
    sim.memory.now.t = seconds;
    sim.takeEvents();
    finish(sim);
    return sim.takeEvents().find((e) => e.t === 'remembered');
  };
  const label = () => { beside(p, 'boss'); return interactionFor(p, sim).label; };
  // conectados son cuatro, pero en la cámara hay dos; uno cae y sigue contando
  assert.equal(fight(others.slice(0, 1), 90, () => { others[0].down = 20; }).party, 2);
  others[0].down = 0;
  assert.match(label(), /mejor marca 1:30,0 entre dos$/);
  // peor marca entre cuatro: se queda la de dos
  const worse = fight(others, 95);
  assert.deepEqual([worse.party, worse.record, worse.oldParty], [4, false, 2]);
  assert.deepEqual(sim.memory.party, { boss: 2 });
  // uno se va a mitad: también jugó
  assert.equal(fight(others.slice(0, 2), 80, () => others[1].respawn(2000, 4)).party, 3);
  assert.match(label(), /1:20,0 entre tres$/);
  assert.equal(fight([], 70).party, 1);
  assert.match(label(), /1:10,0 a solas$/);
});

test('cuántos erais se guarda; las marcas antiguas cargan sin decirlo y se siguen batiendo', () => {
  const { sim, p } = game();
  sim.memory.best = { boss: 843, sira: 900 };
  sim.memory.party = { boss: 3 };
  const saved = load(sim.toSave(p));
  assert.deepEqual([saved.best, saved.party], [{ boss: 843, sira: 900 }, { boss: 3 }]);
  assert.deepEqual(load(saved).party, { boss: 3 });

  const old = load({ flags: ENDED, best: { boss: 843 } });
  assert.ok(!('party' in old));
  const s = new LocalSession(makePhysics(), old);
  beside(s.me, 'boss');
  assert.match(interactionFor(s.me, s).label, /mejor marca 1:24,3$/);
  assert.ok(deeds(s).includes('Recordados: El Extinto, en 1:24,3'));
  s.sim.interact(s.me);
  finish(s.sim);
  assert.deepEqual(s.memory.party, { boss: 1 });
  for (const party of [null, 7, 'x', [], { boss: 0 }, { boss: -2 }, { boss: NaN }, { boss: '2' }, { sira: 2 }]) assert.equal(load({ best: { boss: 5 }, party }).party, undefined);
  assert.deepEqual(load({ best: { boss: 5 }, party: { boss: 99 } }).party, { boss: 4 });
});

test('en el juego: el cronómetro junto al nombre, la tarjeta al vencer y la marca en la carta', () => {
  assert.equal(clock(843), '1:24,3');
  assert.equal(clock(5), '0:00,5');
  const g = startedGame();
  for (const f of ENDED) g.sim.setFlag(f);
  g.run(0.1);
  beside(g.game.player, 'boss');
  g.press('interact');
  g.sim.memory.now.t = 83;
  g.game.player.calm = 99;
  g.run(0.5);
  assert.equal(text('boss-name'), 'El Extinto · 1:23');
  finish(g.sim);
  g.run(0.1);
  assert.match(text('card-text'), /^A solas\. Queda apuntado/);
  assert.match(text('card-title'), /El Extinto, en 1:23,5/);
  assert.ok(deeds(g.game.session).some((l) => l.startsWith('Recordados: El Extinto, en 1:23,5 a solas')));
});

test('en línea: lo ven los dos, el tiempo llega y la marca va en la partida firmada', async () => {
  server = await testServer();
  const { robots: [a, b], room } = await party(server, 2);
  const { sim } = room;
  for (const f of ENDED) sim.setFlag(f);
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  for (const p of [pa, pb]) { sim.moveTo(p, MEMORIES.boss.x - 1, MEMORIES.boss.z, 0); p.calm = 99; }
  assert.ok(await a.until(() => interactionFor(a.me, a.session)?.kind === 'recall'));
  sim.interact(pa);
  for (const r of [a, b]) {
    assert.ok(await r.until(() => r.session.memory.now?.t >= 1), 'no llega el cronómetro');
    assert.ok(r.session.enemies.some((e) => e.type === 'boss'));
    assert.ok(r.events.some((e) => e.t === 'recalled' && e.p === pa.id));
  }
  finish(sim);
  for (const r of [a, b]) {
    assert.ok(await r.until(() => r.session.memory.best.boss > 0 && !r.session.memory.now), 'no llega la marca');
    assert.ok(r.events.some((e) => e.t === 'remembered' && e.record && e.party === 2));
    assert.equal(r.session.memory.party.boss, 2);
  }
  room.sendSave(true);
  assert.ok(await a.until(() => a.save && JSON.parse(a.save.data).best?.boss > 0));
  assert.equal(JSON.parse(a.save.data).party.boss, 2);
});
