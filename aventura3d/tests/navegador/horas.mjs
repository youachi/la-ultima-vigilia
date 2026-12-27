// Horas seguidas en un navegador de verdad: un robot juega la historia entera desde cero y después vive en la isla,
// peleando y viajando. Dice si crece algo (memoria, objetos de la página, sonidos, geometrías) y apunta cada tirón con
// lo que hacía el juego en ese momento.
//   INVISIBLE=1 node tests/navegador/horas.mjs [minutos] [calidad] [velocidad]
// Con velocidad 4, cada fotograma da cuatro veces más pasos de juego: dos horas de partida en media hora.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { openGame, OUT, ROOT } from './comun.mjs';

const minutes = Number(process.argv[2] ?? 110);
const quality = process.argv[3] ?? 'alta';
const speed = Number(process.argv[4] ?? 1);
const every = Math.min(5, minutes / 4); // minutos por renglón
const [{ output }] = [await build({
  root: ROOT, logLevel: 'error', configFile: false, publicDir: false,
  build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(ROOT, 'tests/helpers/habitante.mjs'), formats: ['iife'], name: 'habitante' } },
})].flat();
const { page, context, errors, close } = await openGame({ uncapped: false, quality });
const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');
await page.click('#btn-new');
await page.evaluate(`${output[0].code}\nwindow.habitante = habitante; 0`); // no como etiqueta: la página no admite código suelto
await page.evaluate((v) => window.habitante.start(v), speed);

const rows = [];
const t0 = Date.now();
const file = path.join(OUT, `horas-${quality}.json`);
while (Date.now() - t0 < minutes * 60000) {
  await page.waitForTimeout(every * 60000);
  const r = await page.evaluate(() => window.__robot.take());
  await cdp.send('HeapProfiler.collectGarbage');
  const all = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  await page.evaluate(() => window.__robot.resume());
  const row = { min: Math.round((Date.now() - t0) / 60000), ...r, MB: +(all.JSHeapUsedSize / 1e6).toFixed(1), nodos: all.Nodes, oyentes: all.JSEventListeners, sonidos: all.AudioHandlers };
  rows.push(row);
  const { lentos, ...short } = row;
  console.log(JSON.stringify(short));
  for (const s of lentos) console.log('   tirón', JSON.stringify(s));
  writeFileSync(file, JSON.stringify({ rows, errors: [...new Set(errors)] }, null, 1)); // sobre la marcha: es larga
}
const uniq = [...new Set(errors)];
console.log(`tirones ${rows.reduce((n, r) => n + r.lentos.length, 0)} · errores ${uniq.length}`, uniq.join('\n'));
await close();
process.exit(uniq.length ? 1 : 0);
