// Fotos de todo lo que lleva texto: título, diálogos, mapa, objeto, derrota y final.
// Navegador INVISIBLE: no abre ninguna ventana.
//   node tests/navegador/textos.mjs
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, OUT } from './comun.mjs';

const web = await startGameServer();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] })
  .catch(() => chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio'] }));
const size = { width: 1280, height: 720 };
const { page, errors } = await openPage(browser, web.url, size);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: path.join(OUT, `texto-${n}.jpg`), type: 'jpeg', quality: 85 });
await wait(800); await shot('titulo');
// el título cabe en ventanas pequeñas
for (const [w, h] of [[320, 480], [900, 420]]) {
  await page.setViewportSize({ width: w, height: h }); await wait(250);
  const b = await page.locator('#title-screen h1').evaluate((e) => ({ ancho: e.scrollWidth, sitio: e.parentElement.clientWidth, alto: e.offsetHeight }));
  console.log(`título a ${w}×${h}:`, JSON.stringify(b), b.ancho <= b.sitio ? 'cabe' : 'NO CABE');
  await shot(`titulo-${w}`);
}
await page.setViewportSize(size);
await page.click('#btn-new'); await wait(900);
await page.evaluate(() => { const g = window.__game; g.session.sim.hurtPlayer = () => false; g.player.respawn(6.4, 41); });
await wait(500); await page.keyboard.press('KeyE'); await wait(2500); await shot('dialogo');
await page.evaluate(() => { const g = window.__game; const { sim } = g.session;
  if (g.state !== 'play') g.setState('play');
  for (const r of ['Santuario de las Campanas', 'Torre de los Caídos', 'Círculo de los Juramentos', 'Lago de los Ahogados', 'Campos de Halmar', 'Lago Hondo', 'Laguna Fría', 'Ruinas del Vigía', 'Colina del Faro', 'Bosque de Umbría', 'Cordillera Blanca', 'Colinas Pardas', 'Pico Velado', 'Riscos Quebrados', 'Bosque Viejo', 'Meseta Yerma']) sim.setFlag(`visto:${r}`);
  for (const f of ['arco', 'cofre:reto-torre', 'cofre:reto-lago', 'catalejo', 'escama']) sim.setFlag(f); for (const t of ['ilen', 'mirta', 'odon', 'brisa']) sim.talked.add(t); g.player.respawn(400, -44); });
await wait(5500); await shot('santuario');
await page.keyboard.press('KeyM'); await wait(700); await shot('mapa'); await page.keyboard.press('KeyM'); await wait(200);
await page.evaluate(() => { const g = window.__game; g.session.sim.setFlag('faro'); g.startEnding(); }); await wait(10500); await shot('final');
console.log('errores', JSON.stringify([...new Set(errors)]));
await browser.close(); await web.close(); process.exit(0);
