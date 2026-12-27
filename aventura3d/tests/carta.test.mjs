// El final de quien lo hace todo: Aldren termina la carta, la ve todo el grupo y se puede volver a mirar.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, text } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { MAIN_QUEST, SIDE_QUESTS, CHART, allDone, lastStep, dialogFor } from '../src/sim/quests-data.js';
import { CHALLENGES, chestFlag } from '../src/sim/challenges-data.js';
import { ELITES } from '../src/sim/elites-data.js';
import { PLACES, placeFlag, placeChestFlag } from '../src/sim/places-data.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { cleanSave } from '../src/sim/save-data.js';
import * as ui from '../src/ui.js';
import { deeds, signature, signatureLines } from '../src/chart.js';
import { interactionFor } from '../src/sim/interactions.js';
import { MAX_NAMES } from '../src/sim/config.js';
import { WALL_CHART, HOUSES } from '../src/sim/village-data.js';
import { houseAt } from '../src/sim/village.js';

const server = await testServer();
after(() => server.close());
afterEach(stopRobots);

const aldren = NPCS.find((n) => n.id === 'ilen');
const last = placeFlag(PLACES[0]);
// Todo hecho menos descubrir un lugar
function almost(sim) {
  for (const n of NPCS) sim.talked.add(n.id);
  for (const { done } of MAIN_QUEST.steps) if (done.flag) sim.setFlag(done.flag);
  for (const f of [...SIDE_QUESTS.map((q) => q.reward), ...CHALLENGES.map(chestFlag), ...Object.values(ELITES).map((e) => e.flag), ...PLACES.map(placeFlag)]) {
    if (f !== last) sim.setFlag(f);
  }
}
function talk(g) {
  const n = g.game.npcs.find((q) => q.id === 'ilen');
  g.placeBeside(n);
  g.lookAt(n.pos.x, n.pos.z);
  g.press('interact');
  g.run(0.1);
  assert.equal(g.game.state, 'dialog');
  for (let i = 0; i < 60 && g.game.state === 'dialog'; i++) { g.press('interact'); g.run(0.1); }
}

test('con algo pendiente Aldren no la termina; sin nada, la marca lleva a él y se ve la carta una vez', () => {
  const g = startedGame();
  g.clearEnemies();
  const { sim, game } = g;
  almost(sim);
  g.run(0.5);
  assert.equal(allDone(sim), false);
  assert.equal(game.hints.step, null);
  talk(g);
  assert.equal(game.state, 'play');
  assert.ok(!sim.has(CHART));

  sim.setFlag(last);
  g.run(0.5);
  assert.match(text('quest-text'), /Aldren/);
  assert.match(text('toast'), /Aldren/);
  document.getElementById('toast').textContent = '';
  sim.setFlag('visto:Pico Velado');
  g.run(0.5);
  assert.equal(text('toast'), '', 'se avisa una sola vez');
  const at = game.npcs.find((n) => n.id === 'ilen').pos;
  assert.ok(Math.hypot(game.goal.x - at.x, game.goal.z - at.z) < 1, 'la marca lleva hasta él');

  talk(g);
  assert.equal(game.state, 'chart');
  assert.ok(sim.has(CHART));
  assert.equal(lastStep(sim), null);
  g.press('menu');
  g.run(0.5);
  assert.equal(game.state, 'play');
  assert.equal(text('quest-text'), 'Los dos faros arden. La isla es vuestra.');
  talk(g);
  assert.equal(game.state, 'play', 'no se repite');
  assert.deepEqual(dialogFor(aldren, sim).lines, aldren.news.end);
});

test('una partida guardada antes de esto, con todo hecho, también tiene su final, y se guarda', () => {
  const g = startedGame();
  almost(g.sim);
  g.sim.setFlag(last);
  const old = cleanSave({ ...JSON.parse(JSON.stringify(g.sim.toSave())), version: 2 });
  const s = { flags: new Set(old.flags), talked: new Set(old.talked), collected: new Set(old.collected), kills: old.kills };
  assert.equal(dialogFor(aldren, s).flag, CHART);
  g.sim.setFlag(CHART);
  assert.ok(cleanSave({ ...g.sim.toSave(), version: 2 }).flags.includes(CHART));
});

test('la carta cuenta lo que ha hecho el grupo y la firman todos', () => {
  const g = startedGame();
  almost(g.sim);
  g.sim.setFlag(last);
  g.sim.kills = { slime: 12, crab: 3 };
  const s = g.game.session;
  assert.ok(deeds(s).includes(`${PLACES.length} lugares perdidos, encontrados`));
  assert.ok(deeds(s).includes(`0 de ${PLACES.length} cofres abiertos`));
  assert.ok(deeds(s).includes('15 criaturas de la niebla, en total'));
  for (const p of PLACES) g.sim.setFlag(placeChestFlag(p));
  assert.ok(deeds(s).includes('Ni un cofre sin abrir'));
  const names = (...list) => signature({ players: new Map(list.map((name, i) => [i, { name }])) });
  assert.equal(names('Ana', 'Luis', 'Eva'), 'Ana, Luis y Eva');
  assert.equal(names(''), 'Maren');
});

test('la carta queda colgada en el taller de Aldren: se mira con E, y no le quita la charla', () => {
  const g = startedGame();
  g.clearEnemies();
  const { sim, game } = g;
  const { look } = WALL_CHART;
  assert.equal(houseAt(look.x, look.z)?.id, WALL_CHART.house);
  sim.hours = 15; // Aldren, dentro, en su mesa
  g.run(0.1);
  const n = game.npcs.find((q) => q.id === 'ilen');
  sim.moveTo(game.player, look.x, look.z, Math.PI);
  g.run(0.2);
  assert.notEqual(interactionFor(game.player, sim)?.kind, 'chart', 'sin terminar no hay nada que mirar');
  sim.setFlag(CHART);
  g.run(0.1);
  assert.equal(interactionFor(game.player, sim).kind, 'chart');
  g.press('interact');
  g.run(0.1);
  assert.equal(game.state, 'chart');
  g.press('menu');
  g.run(0.2);
  assert.equal(game.state, 'play');
  const desk = HOUSES.find((h) => h.id === 'ilen');
  n.pos.x = desk.x + 1.15; n.pos.z = desk.z + 0.3;
  sim.moveTo(game.player, n.pos.x, n.pos.z + 1, 0);
  assert.equal(interactionFor(game.player, sim).kind, 'talk');
});

test('un aviso de lo que pasa a lo lejos no pisa el que se está leyendo: sale después', async () => {
  const shown = document.getElementById('toast');
  ui.toast('Enséñasela a Aldren.', 300);
  ui.toastLater('Unos cuervos.', 300);
  assert.equal(shown.textContent, 'Enséñasela a Aldren.');
  await new Promise((r) => setTimeout(r, 600));
  assert.equal(shown.textContent, 'Unos cuervos.');
});

test('en línea, la de la pared solo se le abre a quien la mira', async () => {
  const { robots: [a, b], room } = await party(server, 2);
  const { sim } = room;
  sim.setFlag(CHART);
  const pa = sim.players.get(a.me.id);
  sim.moveTo(pa, WALL_CHART.look.x, WALL_CHART.look.z, 0);
  sim.interact(pa);
  const seen = (r) => r.events.find((e) => e.t === 'chart');
  assert.ok(await a.until(() => seen(a) && seen(b)));
  for (const r of [a, b]) assert.deepEqual([seen(r).again, seen(r).p], [true, a.me.id]); // game.js solo la abre si p es uno mismo
});

test('en línea la ven los dos, aunque uno esté lejos', async () => {
  const { robots: [a, b], room } = await party(server, 2);
  const { sim } = room;
  almost(sim);
  sim.setFlag(last);
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  sim.moveTo(pb, -120, 60, 0);
  sim.startTalk(pa, 'ilen', null, CHART);
  sim.endTalk(pa);
  const seen = (r) => r.events.some((e) => e.t === 'chart');
  assert.ok(await a.until(() => seen(a)));
  assert.ok(await b.until(() => seen(b) && b.session.flags.has(CHART)));
  assert.ok(pb.calm > 0);
});

test('en línea firman todos los que la anduvieron, también quien ya no juega; quien solo pasó a mirar, no', async () => {
  const first = await party(server, 3);
  const { sim } = first.room;
  const [a, b, c] = first.robots;
  sim.setFlag('visto:Pico Velado');
  assert.deepEqual(sim.names, [], 'pasar por un sitio no cuenta');
  c.connection.leave();
  await a.until(() => sim.players.size === 2);
  sim.setFlag('arco');
  assert.ok(await a.until(() => a.session.names.length === 2));
  assert.equal(signature(a.session), 'R1 y R2');
  assert.ok(await a.until(() => a.save && JSON.parse(a.save.data).names?.length === 2));
  const { save } = a;
  for (const r of [a, b]) r.stop();

  // otro día la sigue otra persona y es quien la termina
  const later = await party(server, 1, { save, name: 'Eva' });
  const [eva] = later.robots;
  const now = later.room.sim;
  assert.deepEqual(now.names, ['R1', 'R2'], 'los de antes siguen apuntados');
  now.setFlag(CHART);
  assert.ok(await eva.until(() => eva.session.names.length === 3));
  assert.equal(signature(eva.session), 'R1, R2 y Eva');
  now.addPlayer({ name: 'Tardona' });
  now.setFlag('bombas');
  assert.equal(now.names.length, 3, 'terminada, ya no se añade a nadie');
});

test('las firmas: sin repetir, sin pasar del tope y sin fiarse de lo guardado; las partidas antiguas cargan', () => {
  const g = startedGame();
  g.sim.setFlag('arco');
  assert.ok(!('names' in g.sim.toSave()), 'en solitario no se apunta a nadie');
  assert.equal(signature(g.game.session), 'Maren');
  const load = (names) => cleanSave({ version: 2, flags: [], ...(names !== undefined && { names }) });
  assert.ok(!('names' in load()));
  assert.ok(!('names' in load('Ana')));
  assert.deepEqual(load(['Ana', 'Ana', 7, '', ' ', '<b>Luis</b>']).names, ['Ana', 'bLuisb']);
  assert.equal(load(Array.from({ length: 40 }, (_, i) => `N${i}`)).names.length, MAX_NAMES);

  g.sim.solo = false;
  g.sim.names = ['ana'];
  g.game.player.name = 'Ana';
  g.sim.addPlayer({ name: 'Luis' }).away = true;
  g.sim.setFlag('bombas');
  assert.deepEqual(g.sim.names, ['ana'], 'ni la misma con otra letra, ni quien ha perdido la conexión');
});

test('los renglones de la firma llevan todos los nombres, en orden', () => {
  for (let n = 1; n <= MAX_NAMES; n++) {
    for (const long of [0, 12]) {
      const s = { names: Array.from({ length: n }, (_, i) => `N${i}${'x'.repeat(i % 3 ? long : 0)}`), players: new Map() };
      const lines = signatureLines(s);
      assert.equal(lines.join(' '), signature(s));
      assert.ok(lines.length <= 4);
    }
  }
});
