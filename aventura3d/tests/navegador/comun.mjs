// Utilidades para probar el juego en un Chrome o Edge de verdad, con ventana visible y un
// perfil temporal vacío (no toca tus cuentas ni tu historial).
//
//   const { page, errors, close } = await openGame();
//
// El límite de fotogramas se desactiva a propósito: así el tiempo entre fotogramas es lo que
// tarda de verdad en dibujarse, aunque el monitor vaya a 60 Hz.

import { chromium } from 'playwright-core';
import { build, preview } from 'vite';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT = path.join(ROOT, 'tests', 'salida');
mkdirSync(OUT, { recursive: true });

// Compila el juego en una carpeta propia y la sirve. Se prueba lo mismo que recibirá un jugador
// y se puede seguir editando el código mientras la prueba corre.
export async function startVite(port = 5190) {
  const outDir = path.join(OUT, `build-${process.pid}`);
  await build({ root: ROOT, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir }, preview: { port, strictPort: false, host: '127.0.0.1' } });
  const { port: real } = server.httpServer.address();
  return {
    url: `http://127.0.0.1:${real}/?debug`,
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
  const launch = (channel) => chromium.launch({ channel, headless: false, args, ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
  try {
    return await launch('chrome');
  } catch {
    return launch('msedge');
  }
}

export async function openPage(browser, url, { width = 1920, height = 1080, waitFor = '() => window.__game' } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /THREE\.|WebGL|shader/i.test(m.text()))) errors.push(`${m.type()}: ${m.text().slice(0, 400)}`); });
  page.on('pageerror', (e) => errors.push(`excepción: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`petición fallida: ${r.url()}`));
  await page.goto(url);
  await page.waitForFunction(`(${waitFor})() && !document.getElementById('loading')`, null, { timeout: 120000 });
  return { page, context, errors };
}

export async function openGame(options = {}) {
  const vite = await startVite();
  const browser = await openBrowser(options);
  const t0 = Date.now();
  const opened = await openPage(browser, vite.url + (options.query ? `&${options.query}` : ''), options);
  return {
    ...opened, browser, url: vite.url, loadMs: Date.now() - t0,
    async close() { await browser.close(); await vite.close(); },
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
