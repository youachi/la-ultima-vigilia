// El asalto: algunas tardes baja algo de la niebla a la aldea. Bram toca el yunque, los demás se
// esconden, y lo que pase después lo comentan.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics, text } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { RAIDS, RAID_COINS, RAID_HOUR } from '../src/sim/raid.js';
import { SHOUTS, CHATS, heardFlag } from '../src/sim/gossip-data.js';
import { interactionFor } from '../src/sim/interactions.js';
import { nextChat } from '../src/sim/gossip.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { dialogFor } from '../src/sim/quests-data.js';
import { houseAt } from '../src/sim/village.js';
import { Simulation } from '../src/sim/simulation.js';
import { cleanSave } from '../src/sim/save-data.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

const run = (sim, seconds, each) => {
  const seen = [];
  for (let i = 0; i < seconds * 60; i++) {
    if (each?.(i)) break;
    sim.step();
    seen.push(...sim.takeEvents());
  }
  return seen;
};
// Partida a punto de dar las siete, con Maren en "pos"
function evening(flags = ['cripta'], pos = { x: 5, z: 31 }) {
  const sim = new Simulation({ phys: makePhysics() });
  const p = sim.addPlayer({ name: 'Maren', pos });
  for (const f of flags) sim.setFlag(f);
  sim.hours = RAID_HOUR - 0.4;
  run(sim, 20); // los vecinos llegan a la hoguera
  p.calm = 1e6; // que los golpes no estorben
  return { sim, p };
}
const strike = (sim) => { sim.hours = RAID_HOUR - 0.001; return run(sim, 1); };
const kill = (sim, p) => { for (const e of [...sim.raid.foes]) while (!e.dead) { e.flash = 0; sim.hitEnemy(e, 5, e.pos.x + 1, e.pos.z, 'sword', p); } };

test('solo pasa entre la cripta y el segundo faro, una tarde sí y otra no, y no al saltar de hora', () => {
  for (const [flags, comes] of [[[], false], [['cripta'], true], [['cripta', 'faro'], true], [['cripta', 'faro', 'poniente'], false]]) {
    const { sim } = evening(flags);
    strike(sim);
    assert.equal(sim.raid.on, comes, flags.join());
  }
  const { sim, p } = evening();
  sim.passTime(20.5);
  run(sim, 1);
  assert.ok(!sim.raid.on, 'empieza al descansar hasta la noche');
  sim.hours = 18.9;
  run(sim, 0.1);
  strike(sim);
  assert.ok(sim.raid.on);
  kill(sim, p);
  run(sim, 1);
  for (const comes of [false, true]) {
    sim.hours = 12;
    run(sim, 0.1);
    strike(sim);
    assert.equal(sim.raid.on, comes);
  }
});

test('todos se esconden en su casa menos Bram, que toca el yunque; después salen', () => {
  const { sim, p } = evening();
  const told = strike(sim);
  assert.ok(told.some((e) => e.t === 'raid' && e.what === 'start'));
  const seen = run(sim, 25);
  assert.ok(seen.filter((e) => e.t === 'alarm').length >= 3, 'no suena el yunque');
  for (const n of sim.npcs.filter((q) => !q.def.town)) { // los de los caseríos quedan lejos
    assert.equal(!!houseAt(n.pos.x, n.pos.z), n.id !== 'odon', `${n.name} está en (${n.pos.x.toFixed(1)}, ${n.pos.z.toFixed(1)})`);
  }
  const lena = NPCS.find((n) => n.id === 'brisa');
  sim.talked.add('brisa');
  assert.deepEqual(dialogFor(lena, sim).lines, lena.scared);
  sim.hours = 19.2;
  kill(sim, p);
  sim.timeSpeed = 0;
  run(sim, 40);
  assert.ok(!houseAt(sim.npcs.find((n) => n.id === 'nilo').pos.x, sim.npcs.find((n) => n.id === 'nilo').pos.z), 'Osric no sale');
  assert.deepEqual(dialogFor(lena, sim).lines, lena.again);
});

test('las criaturas llegan andando hasta la aldea por los dos lados, de día y con el faro', () => {
  for (const raid of RAIDS) {
    for (const flags of [['cripta'], ['cripta', 'faro']]) {
      for (let k = 0; k < 4; k++) {
        const { sim } = evening(flags, { x: 0, z: 62 }); // desde el sur: ni cerca ni tan lejos que se duerman
        sim.raid.start(sim, raid);
        const { foes } = sim.raid;
        let best = Infinity;
        run(sim, 100, () => {
          for (const e of foes) best = Math.min(best, Math.hypot(e.pos.x - raid.to[0], e.pos.z - raid.to[1]));
          return best < 9;
        });
        assert.ok(best < 9, `${raid.id}: la que más se acerca se queda a ${best.toFixed(0)} m`);
      }
    }
  }
});

test('vencerlas da monedas y conversación, y se guarda', () => {
  const { sim, p } = evening();
  strike(sim);
  const { coins } = sim;
  const foes = [...sim.raid.foes];
  kill(sim, p);
  const seen = run(sim, 1);
  assert.ok(seen.some((e) => e.t === 'raid' && e.what === 'won'));
  assert.ok(sim.coins >= coins + RAID_COINS);
  assert.ok(foes.every((e) => !sim.enemies.includes(e)) && sim.npcs.every((n) => !n.alarm));
  assert.equal(nextChat('camino', sim).id, 'rebato');
  const again = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 2, ...sim.toSave() }) });
  assert.equal(nextChat('camino', again).id, 'rebato');
  assert.ok(!again.raid.on);
});

test('si nadie va, se marchan solas y falta harina; lo mismo al descansar o al caer', () => {
  const away = evening(['cripta'], { x: 300, z: 300 });
  strike(away.sim);
  assert.ok(away.sim.raid.on, 'solo pasa si hay alguien');
  run(away.sim, 125);
  assert.ok(!away.sim.raid.on && away.sim.has('aldea:saqueada') && !away.sim.has('aldea:defendida'));
  assert.equal(nextChat('camino', away.sim).id, 'saco');
  for (const how of ['passTime', 'populate']) {
    const { sim } = evening();
    strike(sim);
    const { foes } = sim.raid;
    sim[how](7);
    assert.ok(!sim.raid.on && sim.has('aldea:saqueada') && !sim.has('aldea:defendida'), how);
    assert.ok(foes.every((e) => !sim.enemies.includes(e)), `${how}: quedan criaturas`);
  }
});

test('mientras alguien pelea no se van, pero no se quedan para siempre', () => {
  const { sim, p } = evening();
  strike(sim);
  const stay = () => { const e = sim.raid.foes[0]; if (e) Object.assign(p.pos, { x: e.pos.x + 6, z: e.pos.z }); };
  run(sim, 140, stay);
  assert.ok(sim.raid.on);
  run(sim, 110, stay);
  assert.ok(!sim.raid.on);
});

test('las voces son de vecinos que existen, caben en pantalla y el juego las muestra', () => {
  for (const { id } of RAIDS) assert.ok(SHOUTS.some((s) => s.id === id), `${id}: nadie avisa`);
  for (const n of NPCS) assert.ok(n.scared, `${n.id} no dice nada`);
  for (const { lines } of SHOUTS) for (const [who, line] of lines) assert.ok(NPCS.some((n) => n.id === who) && line.length <= 100);
  const g = startedGame();
  g.clearEnemies();
  g.place(9, 34);
  g.sim.setFlag('cripta');
  g.sim.passTime(18.99);
  g.run(2);
  assert.match(text('toast'), /yunque/);
  // quien estaba en la cripta se entera al salir
  document.getElementById('toast').textContent = '';
  g.game.onEvent({ t: 'raid', what: 'start', id: 'este' });
  const { x } = g.game.player.pos;
  const bell = { t: 'alarm', id: 'este', x: 6, y: 5, z: 21 };
  g.game.player.pos.x = 2000;
  g.game.onEvent(bell);
  assert.equal(text('toast'), '');
  g.game.player.pos.x = x;
  g.game.onEvent(bell);
  assert.match(text('toast'), /yunque/);
  assert.ok(SHOUTS.some((s) => s.lines[0][1] === text('overheard-text')), text('overheard-text'));
});

test('en línea avisa a todos los que están fuera y las criaturas se ven', async () => {
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  sim.setFlag('cripta');
  sim.moveTo(sim.players.get(a.me.id), 5, 31, 0);
  sim.moveTo(sim.players.get(b.me.id), -120, 60, 0);
  sim.hours = 18.99;
  const raids = (r) => r.events.filter((e) => e.t === 'raid');
  assert.ok(await a.until(() => raids(a).length === 1 && raids(b).length === 1, 15000), 'no llega el aviso');
  const rung = (r) => r.events.some((e) => e.t === 'alarm');
  assert.ok(await a.until(() => rung(a) && rung(b), 8000), 'el yunque no se oye de lejos');
  const ids = sim.raid.foes.map((e) => e.id);
  assert.equal(ids.length, 4);
  assert.ok(await a.until(() => ids.every((id) => a.session.enemies.some((e) => e.id === id)), 5000), 'no se ven');
  stop();
});

// ---- La Abuela planta cara (src/sim/ram.js) ----

const WITH_GOAT = ['cripta', 'cabra:abuela'];

test('sin la Abuela en casa no sale nadie; con ella, va a su puesto por los dos lados y al acabar vuelve', () => {
  const none = evening();
  none.sim.raid.start(none.sim, RAIDS[0]);
  run(none.sim, 3);
  assert.ok(!none.sim.ram.out);
  for (const raid of RAIDS) {
    const { sim } = evening(WITH_GOAT, { x: 0, z: 62 });
    sim.raid.start(sim, raid);
    for (const e of sim.raid.foes) Object.assign(e.pos, { x: 200, z: 200 }); // que no la distraigan
    run(sim, 9);
    assert.equal(sim.ram.mode, 'guarda', raid.id);
    const { x, z } = sim.ram.pos;
    assert.ok(Math.hypot(x - sim.ram.post.x, z - sim.ram.post.z) < 0.6, `${raid.id}: se queda en (${x.toFixed(1)}, ${z.toFixed(1)})`);
    sim.raid.giveUp(sim);
    run(sim, 9);
    assert.ok(!sim.ram.out, `${raid.id}: no vuelve`);
    assert.ok(Math.hypot(sim.ram.pos.x + 5, sim.ram.pos.z - 39.2) < 0.6, `${raid.id}: no llega a su sitio`);
  }
});

test('avisa, embiste y deja en el suelo, sin poder atacar; nunca remata', () => {
  for (const type of ['slime', 'crab', 'lobo']) {
    const { sim, p } = evening(WITH_GOAT, { x: 0, z: 62 });
    sim.raid.start(sim, RAIDS[0]);
    run(sim, 9);
    for (const e of sim.raid.foes) e.dead = true;
    const foe = sim.addEnemy(type, sim.ram.post.x + 6, sim.ram.post.z);
    sim.raid.foes = [foe];
    sim.ram.setMode('guarda');
    sim.ram.rest = 0;
    const seen = run(sim, 6, () => sim.has('abuela:embiste'));
    const told = seen.filter((e) => e.t === 'ram').map((e) => e.what);
    assert.deepEqual([told[0], told.at(-1)], ['paw', 'hit'], type);
    assert.ok(seen.find((e) => e.what === 'hit').first);
    // con Maren pegada, no le hace nada mientras está en el suelo
    p.calm = 0;
    p.invuln = 0;
    const { hp } = p;
    run(sim, 1.5, () => { Object.assign(p.pos, { x: foe.pos.x + 1, y: foe.pos.y, z: foe.pos.z }); });
    assert.equal(p.hp, hp, `${type}: golpea desde el suelo`);
    // y por muchas que reciba, sigue vivo
    for (let i = 0; i < 8; i++) { sim.ram.butt(sim, foe); foe.flash = 0; }
    assert.ok(!foe.dead && foe.hp >= 1, `${type}: lo remata`);
  }
});

test('con todos los que bajan: los embiste, y si nadie ayuda se van igual con la harina', () => {
  const log = [];
  for (const raid of RAIDS) for (const flags of [WITH_GOAT, [...WITH_GOAT, 'faro']]) {
    const { sim, p } = evening(flags, { x: 0, z: 62 });
    p.invuln = 1e6;
    sim.raid.start(sim, raid);
    const seen = run(sim, 126);
    const hits = seen.filter((e) => e.t === 'ram' && e.what === 'hit').length;
    log.push(`${raid.id}${flags.includes('faro') ? '+faro' : ''}: ${hits}`);
    assert.ok(hits >= 2, log.at(-1));
    assert.ok(!sim.has('aldea:defendida'), 'la salva ella sola');
  }
  console.log('embestidas por asalto:', log.join(' · '));
});

test('no da leche mientras pelea; la primera embestida se comenta y se guarda', () => {
  const { sim, p } = evening(WITH_GOAT);
  sim.npcs.forEach((n) => { n.pos.x += 500; });
  Object.assign(p.pos, { x: -4, z: 39.2 });
  p.hp = 1;
  assert.equal(interactionFor(p, sim)?.kind, 'milk');
  sim.ram.setMode('guarda');
  assert.equal(interactionFor(p, sim), null);
  sim.setFlag('abuela:embiste');
  const again = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 2, ...sim.toSave() }) });
  assert.ok(again.has('abuela:embiste') && !again.ram.out);
  for (const c of CHATS) if (c.meet === 'camino' && c.id !== 'embiste') again.setFlag(heardFlag(c));
  assert.equal(nextChat('camino', again).id, 'embiste');
});

test('en línea la Abuela se ve plantando cara, y lejos no se envía', async () => {
  server ??= await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  for (const f of WITH_GOAT) sim.setFlag(f);
  sim.moveTo(sim.players.get(a.me.id), 5, 31, 0);
  sim.moveTo(sim.players.get(b.me.id), -260, 60, 0);
  sim.raid.start(sim, RAIDS[0]);
  assert.ok(await a.until(() => a.session.ram.mode === 'va' && a.session.ram.speed > 3, 4000), 'no se la ve salir');
  assert.ok(!b.session.ram.out);
  sim.raid.giveUp(sim);
  assert.ok(await a.until(() => !a.session.ram.out, 8000), 'no vuelve');
  stop();
});
