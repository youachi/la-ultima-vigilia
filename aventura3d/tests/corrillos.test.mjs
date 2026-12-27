// Los corrillos: los vecinos se juntan a su hora y hablan entre ellos de lo que ha hecho el grupo.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics, text } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { MEETINGS, CHATS, DAILY, EARSHOT, heardFlag, lineSeconds } from '../src/sim/gossip-data.js';
import { nextChat, dailyChat } from '../src/sim/gossip.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { spotAt } from '../src/sim/npc.js';
import { GOODS } from '../src/sim/shop-data.js';
import { CAMPFIRES, fireFlag } from '../src/sim/campfires.js';
import { NOTES, ISLAND_NOTES, noteFlag } from '../src/sim/notes-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { ENEMY_TYPES } from '../src/sim/enemies.js';
import { SIDE_QUESTS, MAIN_QUEST, dialogFor, usualTalk } from '../src/sim/quests-data.js';
import { ELITES } from '../src/sim/elites-data.js';
import { CHALLENGES } from '../src/sim/challenges-data.js';
import { interactionFor } from '../src/sim/interactions.js';
import { ROUNDS } from '../src/sim/sereno.js';
import { GOATS } from '../src/sim/flock.js';
import { RAM_FLAG } from '../src/sim/ram.js';
import { campfire } from '../src/sim/campfires.js';
import { Simulation } from '../src/sim/simulation.js';
import { cleanSave } from '../src/sim/save-data.js';

afterEach(stopRobots);
let server = null;
after(() => server?.close());

const spots = (meet) => MEETINGS[meet].who.map((id) => NPCS.find((n) => n.id === id).day.find((d) => d.meet === meet));
const hourOf = (meet) => Math.max(...spots(meet).map((d) => d.from)) + 0.6; // ya han llegado todos
// en los caseríos, a un paso de los dos
const standBy = (meet) => beside[meet] ?? [spots(meet)[0].at[0] + 1.1, spots(meet)[0].at[1] + 2];
const beside = { camino: [3.6, 25.4], lumbre: [7.4, 31.5] };

// Partida con Maren junto a un corrillo, a su hora
function near(meet, flags = [], save = null) {
  const sim = new Simulation({ phys: makePhysics(), save });
  const p = sim.addPlayer({ name: 'Maren', pos: { x: standBy(meet)[0], z: standBy(meet)[1] } });
  for (const f of flags) sim.setFlag(f);
  sim.hours = hourOf(meet);
  sim.timeSpeed = 0; // que no se vayan a casa a mitad de la prueba
  return { sim, p };
}
function listen(sim, seconds, each) {
  const said = [];
  for (let i = 0; i < seconds * 60; i++) {
    each?.(i);
    sim.step();
    for (const e of sim.takeEvents()) if (e.t === 'gossip') said.push(`${e.chat}:${e.line}`);
  }
  return said;
}
const whole = (id) => CHATS.find((c) => c.id === id).lines.map((_, i) => `${id}:${i}`);
const lasts = (id) => CHATS.find((c) => c.id === id).lines.reduce((t, [, l]) => t + lineSeconds(l), 1);

test('las charlas están bien escritas: quien habla está en el corrillo y las condiciones existen', () => {
  const all = [...CHATS, ...DAILY];
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  const real = new Set([
    ...MAIN_QUEST.steps.map((s) => s.done.flag), ...SIDE_QUESTS.map((q) => q.reward), ...Object.values(ELITES).map((e) => e.flag),
    ...ROUNDS.map((r) => r.flag), ...GOATS.map((c) => c.flag), RAM_FLAG, 'aldea:defendida', 'aldea:saqueada', 'barco:hablado', 'corazon:vigilia', 'recuerdo:boss',
    ...NPCS.flatMap((n) => [].concat(n.news ?? []).map((w) => w.flag)),
    ...GOODS.map((g) => g.flag), ...CAMPFIRES.map((f) => fireFlag(f.id)), ...[...NOTES, ...ISLAND_NOTES].map((n) => noteFlag(n.id)), ...'carta-completa', ...CHALLENGES.map((c) => c.prize.flag),
  ]);
  const exists = (q, who) => {
    if (q.flag) assert.ok(real.has(q.flag), `${who}: nadie pone la marca ${q.flag}`);
    if (q.visited) assert.ok(WORLD.regions.some((r) => r.name === q.visited), `${who}: no hay ninguna zona ${q.visited}`);
    if (q.kills) assert.ok(ENEMY_TYPES().includes(q.kills[0]), `${who}: no hay ningún enemigo ${q.kills[0]}`);
  };
  for (const n of NPCS) for (const d of n.daily) for (const q of [...(d.needs ?? []), ...(d.not ?? [])]) exists(q, n.name);
  for (const c of all) {
    assert.ok(heardFlag(c).length < 40, `${c.id}: la marca no cabría en la partida guardada`);
    for (const q of [...(c.needs ?? []), ...(c.not ?? [])]) exists(q, c.id);
    for (const [who, line] of c.lines) {
      assert.ok(MEETINGS[c.meet].who.includes(who), `${c.id}: ${who} no está en ese corrillo`);
      assert.ok(line.length <= 100, `${c.id}: frase demasiado larga`);
    }
  }
});

test('cada corrillo coincide más de una hora, juntos y sin estorbar a quien descansa en la hoguera', () => {
  for (const [meet, { who }] of Object.entries(MEETINGS)) {
    const defs = who.map((id) => NPCS.find((n) => n.id === id));
    const at = spots(meet).map((d) => d.at);
    for (const a of at) for (const b of at) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 4, `${meet}: demasiado lejos`);
    let hours = 0;
    for (let h = 0; h < 24; h += 0.1) if (defs.every((d) => spotAt(d, h).meet === meet)) hours += 0.1;
    assert.ok(hours > 1.2, `${meet}: solo coinciden ${hours.toFixed(1)} h`);
  }
  const { sim, p } = near('lumbre');
  sim.step();
  for (const seat of campfire('aldea').seats.slice(0, 2)) {
    Object.assign(p.pos, { x: seat.x + 0.8, z: seat.z });
    assert.equal(interactionFor(p, sim)?.kind, 'camp', 'un vecino tapa la hoguera');
  }
});

test('se oye entera, una sola vez, y luego viene otra; tampoco se repite al cargar la partida', () => {
  const flags = ['faro', ELITES.loba.flag];
  const { sim } = near('lumbre', flags);
  const news = (said) => said.filter((e) => !e.startsWith('d-')); // sin lo de diario, que sí se repite
  const said = listen(sim, lasts('vueltas') + lasts('loba') + 40);
  assert.deepEqual(said.slice(0, 6), news(said), 'lo de diario va detrás de las noticias');
  assert.deepEqual(news(said), [...whole('vueltas'), ...whole('loba')]);
  assert.ok(sim.has('oido:vueltas') && sim.has('oido:loba'));
  assert.ok(sim.npcs.every((n) => !n.chatting && !n.speaking));
  const again = near('lumbre', [], cleanSave({ version: 2, ...sim.toSave() }));
  assert.deepEqual(news(listen(again.sim, 30)), []);
});

test('hablan de lo que ha pasado de verdad', () => {
  const { sim } = near('camino');
  assert.equal(nextChat('camino', sim).id, 'harina');
  sim.talked.add('odon');
  sim.setFlag('cripta');
  assert.equal(nextChat('camino', sim).id, 'cinco-cangrejos');
  sim.kills.crab = 5;
  assert.equal(nextChat('camino', sim).id, 'harina');
  sim.setFlag('faro');
  assert.equal(nextChat('camino', sim).id, 'yunque-iluminado');
  sim.setFlag('poniente');
  assert.equal(nextChat('camino', sim).id, 'anclas');
});

test('sin noticias la aldea no se queda muda: hablan de lo de diario y no repiten hasta haberlo contado todo', () => {
  for (const [meet, flags] of [['camino', []], ['lumbre', []], ['portazgo', []], ['tejos', []], ['camino', ['faro', 'poniente']], ['lumbre', ['faro', 'poniente']]]) {
    const { sim } = near(meet, [...flags, ...CHATS.map(heardFlag)]);
    const ready = DAILY.filter((c) => c.meet === meet && !(c.needs ?? []).some((q) => !flags.includes(q.flag)) && !(c.not ?? []).some((q) => flags.includes(q.flag)));
    assert.ok(ready.length >= (meet in beside ? 4 : 3), `${meet}: solo hay ${ready.length} charlas`);
    const heard = listen(sim, ready.length * 2 * 40).filter((e) => e.endsWith(':0')).map((e) => e.slice(0, -2));
    const round = heard.slice(0, ready.length);
    assert.deepEqual([...round].sort(), ready.map((c) => c.id).sort(), `${meet}: repiten antes de contarlo todo`);
    heard.forEach((id, i) => assert.equal(id, round[i % round.length], 'después, en el mismo orden: nunca dos veces seguidas'));
    assert.ok(heard.length > ready.length);
    assert.ok(![...sim.flags].some((f) => f.startsWith('oido:d-')), 'lo de diario no se guarda');
  }
});

test('una noticia siempre va antes que lo de diario, y lo de diario cuenta lo que ha hecho el grupo', () => {
  const { sim } = near('lumbre', CHATS.filter((c) => c.id !== 'loba').map(heardFlag));
  assert.equal(nextChat('lumbre', sim), undefined);
  sim.setFlag(ELITES.loba.flag);
  assert.equal(listen(sim, 2)[0], 'loba:0');
  const told = DAILY.filter((c) => c.id !== 'd-lobos').map((c) => c.id);
  assert.notEqual(dailyChat('lumbre', sim, told).id, 'd-lobos');
  sim.kills.lobo = 10;
  assert.equal(dailyChat('lumbre', sim, told).id, 'd-lobos');
});

test('si se les sigue hablando dicen algo más, sin perder la indicación mientras queda historia', () => {
  const s = { flags: new Set(), talked: new Set(NPCS.map((n) => n.id)), collected: new Set(), kills: {} };
  const hear = (def, times) => {
    const { lines } = dialogFor(def, s);
    let seen;
    return Array.from({ length: times }, () => { const u = usualTalk(def, lines, s, seen); seen = u.seen; return u.lines; });
  };
  for (const def of NPCS) {
    const said = hear(def, 5);
    for (const i of [0, 2, 4]) assert.deepEqual(said[i], def.again, `${def.name} deja de decir por dónde se va`);
    assert.notDeepEqual(said[1], def.again);
  }
  for (const { done } of MAIN_QUEST.steps) if (done.flag) s.flags.add(done.flag);
  for (const def of NPCS) {
    const said = hear(def, 3).map((l) => l[0]);
    assert.equal(said[0], def.end[0]);
    assert.equal(new Set(said).size, 3, `${def.name} se repite: ${said}`);
  }
});

test('si te alejas lo dejan y otra vez lo cuentan desde el principio', () => {
  const { sim, p } = near('camino');
  assert.deepEqual(listen(sim, 1.5), ['harina:0']);
  p.pos.z += EARSHOT + 10;
  assert.deepEqual(listen(sim, 12), []);
  assert.ok(!sim.has('oido:harina') && sim.npcs.every((n) => !n.chatting));
  p.pos.z -= EARSHOT + 10;
  assert.deepEqual(listen(sim, lasts('harina') + 5), whole('harina'));
});

test('si le hablas a uno se callan, te atiende y después siguen donde estaban', () => {
  const { sim, p } = near('camino');
  listen(sim, lineSeconds(CHATS.find((c) => c.id === 'harina').lines[0][1]) + 1.2); // va por la segunda frase
  const bram = sim.npcs.find((n) => n.id === 'odon');
  sim.startTalk(p, 'odon');
  assert.deepEqual(listen(sim, 12), []);
  const to = Math.atan2(-(p.pos.x - bram.pos.x), -(p.pos.z - bram.pos.z));
  assert.ok(Math.cos(bram.facing - to) > 0.99, 'no se gira hacia quien le habla');
  sim.endTalk(p);
  assert.deepEqual(listen(sim, 12), ['harina:1', 'harina:2']);
});

test('en el juego sale en pantalla quién habla y qué dice, solo si se está cerca', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(...beside.camino);
  g.sim.hours = hourOf('camino');
  g.run(2);
  const [who, line] = CHATS.find((c) => c.id === 'harina').lines[0];
  assert.equal(text('overheard-name'), NPCS.find((n) => n.id === who).name);
  assert.equal(text('overheard-text'), line);
  g.game.onEvent({ t: 'gossip', chat: 'nos-ven', line: 0, x: 60, y: 0, z: 25 });
  assert.equal(text('overheard-text'), line);
  const shown = document.getElementById('overheard').classList;
  assert.ok(shown.contains('show'));
  g.game.onEvent({ t: 'journey', p: g.game.player.id, id: 'aldea', facing: 0 });
  assert.ok(!shown.contains('show'), 'al viajar se sigue viendo lo que decían');
});

test('en línea lo oyen quienes están cerca, con el vecino gesticulando', async () => {
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  sim.hours = hourOf('camino');
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  sim.moveTo(pa, ...beside.camino, 0);
  sim.moveTo(pb, -120, 60, 0);
  const heard = (r) => r.events.filter((e) => e.t === 'gossip');
  assert.ok(await a.until(() => heard(a).length >= 1, 15000), 'no llega la charla');
  assert.equal(heard(a)[0].chat, 'harina');
  assert.equal(heard(b).length, 0);
  assert.ok(await a.until(() => a.session.npcs.some((n) => n.talking), 3000), 'nadie gesticula');
  stop();
});
