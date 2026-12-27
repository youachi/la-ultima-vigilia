// Qué le pasa a alguien que abre el juego por primera vez, y al volver: cuánto descarga y cuánto
// tarda cada parte de la carga.
//   node tests/navegador/primera-visita.mjs

import { startGameServer, openBrowser, leaveMouseAlone } from './comun.mjs';

const web = await startGameServer();
const browser = await openBrowser({ uncapped: false });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await leaveMouseAlone(context);
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable');
let bytes = 0;
let requests = 0;
cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; requests++; });

for (const visit of ['primera visita', 'segunda visita']) {
  bytes = requests = 0;
  const t0 = Date.now();
  await page.goto(web.url);
  await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
  const total = Date.now() - t0;
  const marks = await page.evaluate(() => performance.getEntriesByType('mark').map((m) => [m.name, Math.round(m.startTime)]));
  let last = 0;
  const parts = marks.map(([name, t]) => { const d = t - last; last = t; return `${name} ${(d / 1000).toFixed(1)} s`; });
  console.log(`${visit}: ${(total / 1000).toFixed(1)} s · ${(bytes / 1048576).toFixed(2)} MB en ${requests} archivos · ${parts.join(' · ')}`);
}
await browser.close();
await web.close();
process.exit(0);
