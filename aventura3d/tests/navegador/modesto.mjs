// Cómo va el juego en un ordenador modesto: frena el procesador del navegador 4 y 6 veces.
//   INVISIBLE=1 node tests/navegador/modesto.mjs           solo: con cada freno, cuándo baja la calidad y cómo queda
//   INVISIBLE=1 node tests/navegador/modesto.mjs niveles   tiempo por fotograma en cada calidad y sitio
//   INVISIBLE=1 node tests/navegador/modesto.mjs perfil 4 baja   en qué funciones se va el tiempo
// La tarjeta gráfica no se frena: esto mide el procesador, que es lo que manda en la aldea.

import { startGameServer, openBrowser, openPage, measure } from './comun.mjs';

const mode = process.argv[2] ?? 'solo';
const PLACES = [['aldea', 3, 38, 20, -0.22, 10], ['campos', 0, 115, 180, -0.02, 13], ['bosque', -290, 150, 60, -0.12, 11]];

const web = await startGameServer({ readable: mode === 'perfil' });
const browser = await openBrowser({ uncapped: mode !== 'solo' });
const errors = [];
let page;
let context;
let cdp;
const slow = (rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate });
// Que se está midiendo el juego y no el título
async function playing() {
  const state = await page.evaluate(() => window.__game.state);
  if (state !== 'play') throw new Error(`no se está jugando: ${state}`);
}

// Perfil nuevo cada vez: al recargar, el juego guarda la partida anterior y ya no empieza igual
async function start(quality) {
  await context?.close();
  ({ page, context } = await openPage(browser, web.url, { errors, quality }));
  cdp = await context.newCDPSession(page);
  await page.waitForTimeout(500);
  await page.click('#btn-new');
}
async function timed() {
  const m = await measure(page, 4);
  await playing();
  return m;
}
async function go([, x, z, yaw, pitch, hour]) {
  await page.evaluate(([px, pz, y, pt, h]) => {
    const g = window.__game;
    if (g.state !== 'play') g.setState('play');
    g.session.sim.hours = h;
    g.session.sim.hurtPlayer = () => false;
    g.player.respawn(px, pz);
    g.input.yaw = g.player.facing = (y * Math.PI) / 180;
    g.input.pitch = pt;
    g.cameraRig.smooth = null;
  }, [x, z, yaw, pitch, hour]);
}

if (mode === 'solo') {
  // como un jugador que no ha tocado las opciones
  for (const rate of [1, 4, 6]) {
    await start(null);
    await go(PLACES[0]);
    await slow(rate);
    const t0 = Date.now();
    let quality = 'alta';
    const steps = [];
    while (Date.now() - t0 < 25000) {
      const q = await page.evaluate(() => window.__postfx.quality);
      if (q !== quality) { steps.push(`${q} a los ${((Date.now() - t0) / 1000).toFixed(1)} s`); quality = q; }
      await page.waitForTimeout(200);
    }
    console.log(`CPU ÷${rate}`, steps.join(', ') || 'se queda en alta', JSON.stringify(await timed()));
  }
} else if (mode === 'niveles') {
  for (const quality of ['alta', 'media', 'baja']) {
    await start(quality);
    for (const place of PLACES) {
      await slow(1);
      await go(place);
      await page.waitForTimeout(3500);
      for (const rate of [1, 4, 6]) {
        await slow(rate);
        await page.waitForTimeout(1000);
        console.log(quality.padEnd(6), place[0].padEnd(7), `÷${rate}`, JSON.stringify(await timed()));
      }
    }
  }
} else {
  await start(process.argv[4] ?? 'baja');
  await go(PLACES[0]);
  await page.waitForTimeout(3500);
  await slow(+(process.argv[3] ?? 4));
  await page.waitForTimeout(1000);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
  await page.waitForTimeout(6000);
  const { profile } = await cdp.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map((n) => [n.id, { ...n, self: 0 }]));
  profile.samples.forEach((id, i) => { nodes.get(id).self += profile.timeDeltas[i] / 1000; });
  const total = profile.timeDeltas.reduce((a, b) => a + b, 0) / 1000;
  const name = (n) => `${n.callFrame.functionName || '(sin nombre)'}:${n.callFrame.lineNumber + 1}:${n.callFrame.columnNumber}`;
  const own = {};
  const all = {};
  const walk = (n, seen) => {
    const k = name(n);
    let sum = n.self;
    const next = new Set(seen).add(k);
    for (const c of n.children ?? []) sum += walk(nodes.get(c), next);
    own[k] = (own[k] ?? 0) + n.self;
    if (!seen.has(k)) all[k] = (all[k] ?? 0) + sum;
    return sum;
  };
  walk(nodes.get(profile.nodes[0].id), new Set());
  for (const [title, table] of [['propio', own], ['con lo que llama', all]]) {
    console.log(`--- tiempo ${title} (% del total)`);
    for (const [k, v] of Object.entries(table).sort((a, b) => b[1] - a[1]).slice(0, 35)) console.log(((v / total) * 100).toFixed(1).padStart(5), k);
  }
}
console.log('errores', errors.length, [...new Set(errors)].join('\n'));
await browser.close();
await web.close();
process.exit(errors.length ? 1 : 0);
