// Las notas de la cripta y lo que cambian en la aldea.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame } from './helpers/harness.mjs';
import { NOTES, noteFlag } from '../src/sim/notes-data.js';
import { DUNGEON as D, roomAt } from '../src/sim/dungeon-data.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { dialogFor } from '../src/sim/quests-data.js';
import { interactionFor } from '../src/sim/interactions.js';
import { cleanSave } from '../src/sim/save-data.js';
import { BTN } from '../src/sim/player.js';

const npc = (id) => NPCS.find((n) => n.id === id);

test('cada nota se alcanza andando desde el centro de su sala y se lee con E', () => {
  for (const n of NOTES) {
    const g = startedGame();
    const { sim } = g;
    sim.enemies = [];
    sim.spawns = [];
    for (const d of D.doors) if (d.flag) sim.setFlag(d.flag);
    for (const f of ['cripta', 'rota:grieta', 'limpio:nido', 'jefe-vencido', 'limpio:cisterna', 'jefa-vencida']) sim.setFlag(f);
    sim.dungeon.apply(sim.flags);
    const r = roomAt(n.x, n.z);
    assert.ok(r, `${n.id} está fuera de la cripta`);
    // la sala de la grieta está partida en dos por el muro: se entra por el hueco
    const from = n.id === 'tapiado' ? { x: 1975, z: -41.5 } : { x: (r.x0 + r.x1) / 2 + 1.5, z: (r.z0 + r.z1) / 2 + 1.5 };
    g.place(from.x, from.z);
    g.walkTo(n.x, n.z, { seconds: 8, near: 1.3 });
    const it = interactionFor(g.game.player, g.game.session);
    assert.deepEqual([it?.kind, it?.id], ['note', n.id], `no se puede leer ${n.id} desde ${JSON.stringify(g.game.player.pos)}`);
    g.press('interact');
    g.run(0.1);
    assert.equal(g.game.state, 'dialog');
    assert.equal(sim.flags.has(noteFlag(n.id)), false, 'cuenta al terminar de leerla');
    for (let i = 0; i < 40 && g.game.state === 'dialog'; i++) { g.press('interact'); g.run(0.1); }
    assert.equal(g.game.state, 'play');
    assert.ok(sim.flags.has(noteFlag(n.id)));
    assert.equal(sim.talked.size, 0, 'una nota no cuenta como habitante');
    assert.ok(cleanSave(JSON.parse(JSON.stringify({ ...sim.toSave(), version: 2, savedAt: 1 }))).flags.includes(noteFlag(n.id)), 'no se guarda');
  }
});

test('las notas no estorban: ni tapan cofres, puertas y palanca, ni están pegadas entre sí', () => {
  const things = [...D.chests, ...D.doors, ...D.torches, ...D.pillars, D.lever, D.exit, D.brazier, D.inside];
  for (const n of NOTES) {
    for (const q of things) assert.ok(Math.hypot(n.x - q.x, n.z - q.z) > 1.7, `${n.id} demasiado cerca de ${JSON.stringify(q)}`);
    for (const line of n.lines) assert.ok(line.length <= 170, `frase demasiado larga en ${n.id}: ${line.length}`);
  }
  assert.equal(new Set(NOTES.map((n) => n.id)).size, NOTES.length);
});

test('Lena y Edda reciben la noticia una sola vez, y después hablan de otra manera', () => {
  const g = startedGame();
  g.clearEnemies();
  const { sim } = g;
  const talk = (id) => {
    const n = g.game.npcs.find((q) => q.id === id);
    g.placeBeside(n);
    g.press('interact');
    g.run(0.1);
    assert.equal(g.game.state, 'dialog');
    const { lines } = g.game.dialogue;
    for (let i = 0; i < 60 && g.game.state === 'dialog'; i++) { g.press('interact'); g.run(0.1); }
    return lines;
  };
  for (const id of ['brisa', 'mirta']) assert.deepEqual(talk(id), npc(id).talk);
  sim.setFlag('nota:tapiado');
  assert.deepEqual(talk('mirta'), npc('mirta').again, 'Edda no lo sabe hasta que cae El Extinto');
  assert.deepEqual(talk('brisa'), npc('brisa').news.lines);
  assert.deepEqual(talk('brisa'), npc('brisa').news.again);
  sim.setFlag('jefe-vencido');
  const [poniente, halvard, sira] = npc('mirta').news;
  assert.deepEqual(talk('mirta'), halvard.lines);
  assert.deepEqual(talk('mirta'), halvard.again);
  // con un faro: Lena sabe lo de su padre y Edda cuenta lo de Poniente
  sim.setFlag('faro');
  assert.deepEqual(talk('brisa'), npc('brisa').news.half);
  assert.deepEqual(talk('mirta'), poniente.lines);
  assert.deepEqual(talk('mirta'), npc('mirta').half);
  sim.setFlag('nota:sira-ultima');
  // aún no sabe lo de su madre (hasta que acaba su guardia): entre dos veces, algo de diario y otra vez el camino
  const [usual, back] = [talk('mirta'), talk('mirta')];
  assert.ok(npc('mirta').daily.some((d) => d.text === usual[0]) && usual.length === 1, `Edda dice: ${usual}`);
  assert.deepEqual(back, npc('mirta').half);
  sim.setFlag('jefa-vencida');
  assert.deepEqual(talk('mirta'), sira.lines);
  assert.deepEqual(talk('mirta'), sira.half);
  // y con los dos
  sim.setFlag('poniente');
  assert.deepEqual(talk('mirta'), sira.end);
  assert.deepEqual(talk('brisa'), npc('brisa').news.end);
});

test('sin leer las notas la historia también se cierra, y Lena da la pista', () => {
  const s = { flags: new Set(['jefe-vencido', 'luz', 'faro']), talked: new Set(NPCS.map((n) => n.id)), collected: new Set(), kills: {} };
  // con un faro, Edda manda a Poniente aunque no se haya leído nada: es un paso de la historia
  assert.equal(dialogFor(npc('mirta'), s).flag, 'dicho:poniente');
  s.flags.add('dicho:poniente');
  for (const n of NPCS) assert.deepEqual(dialogFor(n, s).lines, n.half ?? n.end);
  assert.match(npc('brisa').half.join(' '), /cripta/);
  s.flags.add('poniente');
  for (const n of NPCS) assert.deepEqual(dialogFor(n, s).lines, n.end);
  assert.match(npc('brisa').end.join(' '), /cripta/);
});

test('en línea: lee uno, y la nota cuenta para todo el grupo', async () => {
  const { testServer, party, stopRobots } = await import('./helpers/robots.mjs');
  const server = await testServer();
  try {
    const { robots: [a, b], room } = await party(server, 2);
    const { sim } = room;
    sim.enemies = [];
    sim.spawns = [];
    const n = NOTES[0];
    sim.players.get(a.me.id).respawn(n.x - 1.2, n.z);
    await a.until(() => interactionFor(a.me, a.session)?.kind === 'note');
    let t = 0;
    a.think = () => ({ mx: 0, mz: 0, aim: 0, pitch: 0, b: t++ === 5 ? BTN.interact : 0 });
    await a.until(() => a.me.talkingTo === noteFlag(n.id));
    // el estado y el aviso son dos mensajes: el segundo puede tardar unos milisegundos más
    assert.ok(await a.until(() => a.events.some((e) => e.t === 'note' && e.id === n.id), 2000), 'no llega el aviso para abrir la nota');
    a.session.endTalk();
    await b.until(() => b.session.flags.has(noteFlag(n.id)));
    assert.equal(sim.talked.size, 0);
  } finally {
    stopRobots();
    await server.close();
  }
});
