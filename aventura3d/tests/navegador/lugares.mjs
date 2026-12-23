// Fotos de los lugares pequeños de la isla. Navegador INVISIBLE.
//   node tests/navegador/lugares.mjs [id id ...]     (sin nada: uno de cada tipo)
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, measure, OUT } from './comun.mjs';
import { PLACES, KINDS, placePoint } from '../../src/sim/places-data.js';

const asked = process.argv.slice(2);
const list = asked.length ? PLACES.filter((p) => asked.includes(p.id)) : Object.keys(KINDS).map((k) => PLACES.find((p) => p.kind === k));
const web = await startGameServer();
const args = ['--mute-audio', '--use-angle=d3d11', '--disable-frame-rate-limit', '--disable-gpu-vsync'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args, ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] })
  .catch(() => chromium.launch({ channel: 'msedge', headless: true, args }));
const { page, errors } = await openPage(browser, web.url, { width: 1280, height: 720 });
await page.waitForTimeout(800);
await page.click('#btn-new');
await page.waitForTimeout(800);
for (const p of list) {
  const at = placePoint(p, { x: 3.4, z: 8.6 });
  const yaw = Math.atan2(-(p.x - at.x), -(p.z - at.z));
  await page.evaluate(([x, z, y]) => {
    const g = window.__game; const { sim } = g.session;
    sim.hurtPlayer = () => false; sim.hours = 11; sim.enemies.forEach((e) => { e.update = () => {}; });
    g.player.respawn(x, z); g.player.facing = y; g.input.yaw = y; g.input.pitch = -0.16; g.cameraRig.smooth = null;
  }, [at.x, at.z, yaw]);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(OUT, `lugar-${p.id}.jpg`), type: 'jpeg', quality: 86 });
  console.log(p.kind, p.name, JSON.stringify(await measure(page, 2)));
}
console.log('errores', JSON.stringify([...new Set(errors)]));
await browser.close(); await web.close(); process.exit(0);
