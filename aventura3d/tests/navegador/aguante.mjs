// Prueba de aguante: un robot juega solo durante N minutos en un navegador real con la ventana
// visible (o invisible, con INVISIBLE=1). Vigila errores de consola, memoria (¿crece sin parar?) y tiempo por fotograma.
//   node tests/navegador/aguante.mjs [minutos] [calidad]

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { openGame, measure, OUT } from './comun.mjs';

const minutes = Number(process.argv[2] ?? 10);
const quality = process.argv[3] ?? 'alta';
const { page, errors, close } = await openGame({ uncapped: false });
await page.evaluate((q) => localStorage.setItem('tavi-calidad', q), quality);
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(1000);

const sample = () => page.evaluate(() => {
  globalThis.gc?.();
  const r = window.__renderer;
  return {
    memoria_MB: Math.round(performance.memory.usedJSHeapSize / 1e6),
    geometrias: r.info.memory.geometries, texturas: r.info.memory.textures, programas: r.info.programs.length,
    estado: window.__game.state,
  };
});

// lugares por los que pasa el robot, para obligar a cargar toda la isla
const SPOTS = [[3, 38], [-290, 150], [396, -44], [30, 12], [-205, 24], [120, 250], [-20, -55], [60, 100], [1985, -20], [2000, 3],
  [400, -50], [120, 246], [-260, 216], [230, 153.2], [-425, 268], [2000, 160], [2000, 138]];
const LABELS = ['aldea', 'bosque', 'meseta', 'combate', 'rio', 'torre', 'ruinas', 'faro', 'cripta-nido', 'cripta-entrada',
  'reto-templo', 'reto-torre', 'reto-circulo', 'reto-lago', 'poniente', 'pozo-pie', 'pozo-mareas'];
const log = [];
const end = Date.now() + minutes * 60000;
let k = 0;
while (Date.now() < end) {
  const [x, z] = SPOTS[k % SPOTS.length];
  await page.evaluate(([px, pz]) => {
    const g = window.__game;
    if (g.state === 'play') { g.player.respawn(px, pz); g.player.hp = g.player.maxHp; }
  }, [x, z]);
  await page.waitForTimeout(1500);
  const timing = measure(page, 14);
  // 15 s de juego: andar, correr, girar, saltar y golpear; Enter por si ha caído
  for (let i = 0; i < 10; i++) {
    const key = ['w', 'w', 'a', 'd'][Math.floor(Math.random() * 4)];
    await page.keyboard.down(key);
    if (Math.random() < 0.4) await page.keyboard.down('Shift');
    await page.evaluate((a) => { window.__game.input.yaw += a; }, (Math.random() - 0.5) * 2);
    await page.waitForTimeout(600);
    await page.keyboard.press(Math.random() < 0.7 ? 'j' : 'Space');
    await page.waitForTimeout(600);
    await page.keyboard.up(key);
    await page.keyboard.up('Shift');
    const state = await page.evaluate(() => window.__game.state);
    if (['gameover', 'dialog', 'pause'].includes(state)) await page.keyboard.press('Enter');
  }
  const m = await timing;
  const s = { lugar: LABELS[k % SPOTS.length], ...m, ...(await sample()) };
  log.push(s);
  console.log(JSON.stringify(s));
  k++;
}
const uniq = [...new Set(errors)];
const half = log.slice(0, Math.ceil(log.length / 2));
const avg = (a, f) => a.reduce((t, e) => t + f(e), 0) / a.length;
console.log('memoria media 1.ª mitad', avg(half, (e) => e.memoria_MB).toFixed(0), 'MB · 2.ª mitad', avg(log.slice(half.length), (e) => e.memoria_MB).toFixed(0), 'MB');
console.log('p95 máximo', Math.max(...log.map((e) => e.p95)), 'ms · errores', uniq.length);
for (const e of uniq) console.log('  ', e);
writeFileSync(path.join(OUT, `aguante-${quality}.json`), JSON.stringify({ minutos: minutes, log, errores: uniq }, null, 2));
await close();
process.exit(uniq.length ? 1 : 0);
