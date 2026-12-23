// Fotos de la fragua de Bram, las notas de la cripta y el final. Navegador INVISIBLE.
//   node tests/navegador/fragua-y-notas.mjs
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, OUT } from './comun.mjs';

const web = await startGameServer();
const args = ['--mute-audio', '--use-angle=d3d11'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args, ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] })
  .catch(() => chromium.launch({ channel: 'msedge', headless: true, args }));
const { page, errors } = await openPage(browser, web.url, { width: 1280, height: 720 });
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: path.join(OUT, `nuevo-${n}.jpg`), type: 'jpeg', quality: 88 });
const state = () => page.evaluate(() => window.__game.state);
await wait(1200);
await page.click('#btn-new');
await wait(800);
const go = (x, z, yaw, pitch = -0.2, flags = []) => page.evaluate(([px, pz, y, pt, fl]) => {
  const g = window.__game; const { sim } = g.session;
  sim.hurtPlayer = () => false; sim.enemies = []; sim.spawns = []; sim.hours = 12;
  for (const f of fl) sim.setFlag(f);
  g.player.respawn(px, pz); g.player.facing = y; g.input.yaw = y; g.input.pitch = pt; g.cameraRig.smooth = null;
}, [x, z, yaw, pitch, flags]);
const read = async (name) => {
  await page.keyboard.press('KeyE'); await wait(400);
  await page.keyboard.press('KeyE'); await wait(300);
  await shot(name);
  for (let i = 0; i < 30 && await state() === 'dialog'; i++) { await page.keyboard.press('KeyE'); await wait(90); }
};

await page.evaluate(() => { window.__game.session.sim.coins = 24; });
await go(10.6, 23.9, 0, -0.25, ['arco']); await wait(2500); await shot('banco');
await page.keyboard.press('KeyE'); await wait(500); await shot('tienda');
// comprar de verdad, con el ratón y con el teclado
await page.click('[data-good="carcaj"]'); await wait(700); await shot('comprado');
console.log('tras comprar', await page.evaluate(() => [window.__game.coins, window.__game.player.arrows, document.activeElement?.dataset?.good]));
await page.click('[data-good="cota"]', { force: true }); await wait(200); await shot('caro');
await page.keyboard.press('Tab'); await page.keyboard.press('Escape'); await wait(200);
console.log('estado al cerrar', await state());

await go(2008.2, 4.2, -Math.PI / 2 + 0.5, -0.3, ['cripta']); await wait(3500); await shot('nota-1'); await read('nota-1-texto');
await go(1972, -42.2, Math.PI / 2 + 0.6, -0.35, ['rota:grieta', 'limpio:nido', 'abierta:llamas']); await wait(3000); await shot('nota-tapiado'); await read('nota-tapiado-texto');
await go(2011.7, -76.3, 0.35, -0.1, ['jefe-vencido', 'luz']); await wait(3000); await shot('nota-nombre'); await read('nota-nombre-texto');
await page.keyboard.press('KeyM'); await wait(500); await shot('diario'); await page.keyboard.press('KeyM');
await go(60, 104, 0, 0.1);
await wait(1500);
await page.evaluate(() => { window.__game.session.sim.setFlag('faro'); window.__game.session.sim.emit({ t: 'ending', p: window.__game.player.id }); });
await wait(13500); await shot('final');
console.log('errores', JSON.stringify([...new Set(errors)]));
await browser.close(); await web.close(); process.exit(0);
