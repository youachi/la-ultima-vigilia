// Utilidades para probar el juego en un Chrome o Edge de verdad, con ventana visible y un
// perfil temporal vacío (no toca tus cuentas ni tu historial).
//
//   const { page, errors, close } = await openGame();
//
// El límite de fotogramas se desactiva a propósito: así el tiempo entre fotogramas es lo que
// tarda de verdad en dibujarse, aunque el monitor vaya a 60 Hz.

import { chromium } from 'playwright-core';
import { build } from 'vite';
import { startServer } from '../../server/server.js';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT = path.join(ROOT, 'tests', 'salida');
mkdirSync(OUT, { recursive: true });

// Compila el juego en una carpeta propia y la sirve con el servidor de verdad. Se prueba lo mismo que recibirá un jugador
// y se puede seguir editando el código mientras la prueba corre.
export async function startGameServer({ readable = false, ...options } = {}) {
  const outDir = path.join(OUT, `build-${process.pid}`);
  await build({ root: ROOT, logLevel: 'error', build: { outDir, emptyOutDir: true, minify: !readable } }); // readable: con los nombres de las funciones, para perfilar
  const server = await startServer({ port: 0, host: '127.0.0.1', dist: outDir, log() {}, ...options });
  return {
    url: `${server.url}?debug`,
    server,
    async close() {
      await server.close();
      rmSync(outDir, { recursive: true, force: true });
    },
  };
}

export async function openBrowser({ uncapped = true, width = 1920, height = 1080 } = {}) {
  const args = [
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--autoplay-policy=no-user-gesture-required', `--window-size=${width + 20},${height + 140}`, '--window-position=0,0', '--mute-audio',
    '--enable-precise-memory-info', '--js-flags=--expose-gc',
  ];
  if (uncapped) args.push('--disable-frame-rate-limit', '--disable-gpu-vsync');
  // INVISIBLE=1: sin abrir ventanas en la pantalla (usa igualmente la tarjeta gráfica)
  const headless = process.env.INVISIBLE === '1';
  if (headless) args.push('--use-angle=d3d11');
  const launch = (channel) => chromium.launch({ channel, headless, args, ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
  try {
    return await launch('chrome');
  } catch {
    return launch('msedge');
  }
}

// El juego captura el ratón al empezar, y en Windows eso se lo quita DE VERDAD a quien esté usando el
// ordenador, aunque el navegador sea invisible. Las pruebas no lo capturan, salvo con raton: true.
export const leaveMouseAlone = (context) => context.addInitScript(() => { Element.prototype.requestPointerLock = async () => {}; });

export async function openPage(browser, url, { width = 1920, height = 1080, raton = false, quality = null, errors = [] } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  if (!raton) await leaveMouseAlone(context);
  if (quality) await context.addInitScript((q) => localStorage.setItem('tavi-calidad', q), quality);
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /THREE\.|WebGL|shader/i.test(m.text()))) errors.push(`${m.type()}: ${m.text().slice(0, 400)}`); });
  page.on('pageerror', (e) => errors.push(`excepción: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`petición fallida: ${r.url()}`));
  await page.goto(url);
  await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
  return { page, context, errors };
}

export async function openGame(options = {}) {
  const web = await startGameServer({ readable: options.readable });
  const browser = await openBrowser(options);
  const t0 = Date.now();
  const opened = await openPage(browser, web.url + (options.query ? `&${options.query}` : ''), options);
  return {
    ...opened, browser, url: web.url, loadMs: Date.now() - t0,
    async close() { await browser.close(); await web.close(); },
  };
}

// Mide n fotogramas: media, percentil 95 y peor
export function measure(page, seconds = 4) {
  return page.evaluate((s) => new Promise((resolve) => {
    const times = [];
    const end = performance.now() + s * 1000;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      times.push(now - last);
      last = now;
      if (now < end) requestAnimationFrame(tick);
      else {
        times.shift();
        times.sort((a, b) => a - b);
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const at = (q) => times[Math.min(times.length - 1, Math.floor(times.length * q))];
        resolve({ n: times.length, media: +avg.toFixed(2), p95: +at(0.95).toFixed(2), p99: +at(0.99).toFixed(2), peor: +at(1).toFixed(1) });
      }
    };
    requestAnimationFrame(tick);
  }), seconds);
}
