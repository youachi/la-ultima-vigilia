// Que nadie se pierda: los nombres del mapa no se pisan, los encargos nuevos se avisan y la lista dice hacia dónde ir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, text } from './helpers/harness.mjs';
import { placeLabels, overlap } from '../src/map-labels.js';
import { whereabouts } from '../src/map-view.js';
import { QuestNews } from '../src/quest-news.js';
import { WORLD } from '../src/sim/world-data.js';
import { CAMPFIRES } from '../src/sim/campfires.js';
import { MAIN_QUEST } from '../src/sim/quests-data.js';

const at = (v) => ((v + 660) / 1320) * 900;
const box = (l) => ({ x0: l.x - l.w / 2, x1: l.x + l.w / 2, y0: l.y - l.h / 2, y1: l.y + l.h / 2 });

test('con todo visitado, ningún nombre de sitio se pisa con otro ni se sale del mapa, en pantalla pequeña y grande', () => {
  for (const px of [14, 17, 20.5]) { // la letra, en unidades del dibujo: a 1920×1080, 1600×900 y 1280×720
    const items = (area) => WORLD.regions.filter((r) => !!r.area === area).map((r) => ({ text: r.name, x: at(r.x), y: at(r.z), w: r.name.length * px * 0.5, h: px * 1.12, gap: area ? 0 : 13, reach: (r.r / 1320) * 900 }));
    const points = items(false);
    const fires = CAMPFIRES.map((f) => ({ x0: at(f.x) - 13, x1: at(f.x) + 13, y0: at(f.z) - 22, y1: at(f.z) + 13 }));
    const placed = placeLabels(points, items(true), fires, 900);
    for (const p of points) assert.ok(placed.some((l) => l.text === p.text), `falta ${p.text}`);
    placed.forEach((a, i) => {
      const b = box(a);
      assert.ok(b.x0 >= 0 && b.x1 <= 900 && b.y0 >= 0 && b.y1 <= 900, `${a.text} se sale`);
      for (const o of placed.slice(i + 1)) assert.ok(overlap(b, box(o)) < a.h * 6, `${a.text} pisa ${o.text} con letra de ${px}`);
    });
  }
});

test('un encargo nuevo y uno cumplido se avisan una vez; lo que ya se tenía al entrar, no', () => {
  const s = { flags: new Set(), talked: new Set(['odon']), collected: new Set(), kills: {} };
  const news = new QuestNews();
  assert.deepEqual(news.read(s, 'M'), []);
  s.talked.add('brisa');
  assert.deepEqual(news.read(s, 'M'), ['Encargo nuevo: «La moneda del farero». Está en el mapa (M).']);
  assert.deepEqual(news.read(s, 'M'), []);
  s.kills.crab = 5;
  assert.match(news.read(s, 'M')[0], /«Deuda de sangre», cumplido\. Vuelve a hablar con /);
});

test('jugando: al terminar de hablar con Aldren sale el encargo, y la marca dice su nombre', () => {
  const g = startedGame();
  g.clearEnemies();
  g.run(1);
  assert.match(text('marker-text'), /^Aldren · \d+ m$/);
  g.sim.talked.add('ilen');
  g.run(1);
  assert.match(text('toast'), /La carta incompleta.*mapa \(M\)/);
  assert.match(text('marker-text'), /^\d+ m$/);
});

test('fuera de la cripta, el objetivo de dentro se señala en su entrada', () => {
  const g = startedGame();
  g.sim.talked.add('ilen');
  g.sim.setFlag('cripta');
  g.place(0, 60);
  g.run(0.5);
  const goal = g.game.whereNext();
  assert.deepEqual([goal.x, goal.z], [MAIN_QUEST.steps[1].at.x, MAIN_QUEST.steps[1].at.z]);
});

test('hacia dónde queda: rumbo y distancia; bajo tierra, nada', () => {
  const o = { x: 0, z: 0 };
  assert.equal(whereabouts(o, { x: 0, z: -110 }), 'A 110 m, al norte');
  assert.equal(whereabouts(o, { x: 100, z: 0 }), 'A 100 m, al este');
  assert.equal(whereabouts(o, { x: -100, z: 100 }), 'A 140 m, al suroeste');
  assert.equal(whereabouts(o, { x: 5, z: 5 }), 'Aquí al lado');
  assert.equal(whereabouts({ x: 2000, z: 0 }, o), '');
});
