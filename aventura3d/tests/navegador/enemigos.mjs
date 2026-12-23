// Fotos de los enemigos nuevos y de las criaturas fuertes, con el navegador INVISIBLE (no abre ventanas).
// Uso: node tests/navegador/enemigos.mjs [tipos…]   Las fotos van a tests/salida/enemigo-<tipo>.jpg
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, OUT } from './comun.mjs';

const POSES = { lobo: 'aim', ahogado: 'windup', losero: 'chase', loba: 'roar', capitan: 'chase', enlosador: 'windup', yunque: 'idle', luzverde: 'windup' };
const types = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(POSES);
const web = await startGameServer();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
const errors = [];
const { page } = await openPage(browser, web.url, { width: 960, height: 600 });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.click('#btn-new');
await page.waitForTimeout(500);
for (const type of types) {
  await page.evaluate(({ type, pose }) => {
    const g = window.__game;
    const { sim } = g.session;
    sim.hours = 11;
    sim.enemies.length = 0;
    sim.spawns = [];
    const [x, z] = [372, -20]; // claro del Enlosador: llano y sin árboles
    g.player.respawn(x, z);
    g.input.yaw = 0;
    g.input.pitch = -0.1;
    g.cameraRig.smooth = null;
    const e = sim.addEnemy(type, x + 1.1, z - (type.length > 5 && type !== 'losero' && type !== 'ahogado' ? 1.5 : 0.2));
    e.facing = Math.PI - 0.6; // de tres cuartos hacia la cámara
    e.setMode(pose);
    e.update = () => { e.modeT = Math.min(e.modeT + 1 / 60, 0.7); }; // quieto en su postura
  }, { type, pose: POSES[type] ?? 'wander' });
  await page.waitForTimeout(1600);
  await page.screenshot({ clip: { x: 330, y: 90, width: 540, height: 400 }, path: path.join(OUT, `enemigo-${type}.jpg`), quality: 88, type: 'jpeg' });
}
console.log('errores', JSON.stringify(errors));
await browser.close();
await web.close();
process.exit(0);
