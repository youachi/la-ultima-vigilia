// Recorre la isla en un navegador real: hace una captura en cada lugar y mide el rendimiento.
//   node tests/navegador/recorrido.mjs [prefijo] [calidad]
// Las capturas quedan en tests/salida/.

import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { openGame, measure, OUT } from './comun.mjs';

const prefix = process.argv[2] ?? 'antes';
const quality = process.argv[3] ?? 'alta';

// nombre, x, z, giro de cámara (grados), inclinación, hora
const PLACES = [
  ['aldea-dia', 3, 38, 20, -0.22, 10],
  ['aldea-noche', 3, 38, 20, -0.22, 22.5],
  ['bosque-dia', -290, 150, 60, -0.12, 11],
  ['meseta-dia', 396, -44, 20, -0.2, 14],
  ['cordillera-amanecer', 20, -60, 0, 0.0, 6.9],
  ['valle-atardecer', -120, -120, 40, -0.1, 17.3],
  ['rio-dia', -205, 24, 10, -0.2, 12],
  ['costa-atardecer', 0, 520, 180, -0.12, 17.6],
  ['ruinas-noche', -10, -58, 0, -0.2, 1],
];

const { page, errors, close, loadMs } = await openGame({ uncapped: true });
await page.evaluate((q) => localStorage.setItem('tavi-calidad', q), quality);
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(500);

const results = { carga_ms: loadMs, calidad: quality, lugares: {} };
results.gpu = await page.evaluate(() => {
  const gl = window.__renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'desconocida';
});

async function go(x, z, yawDeg, pitch, hour) {
  await page.evaluate(([px, pz, yaw, pt, h]) => {
    const g = window.__game;
    g.session.sim.hours = h;
    if (g.state !== 'play') g.setState('play');
    g.session.sim.hurtPlayer = () => false; // que ningún enemigo estropee la foto
    g.player.respawn(px, pz);
    g.input.yaw = (yaw * Math.PI) / 180;
    g.input.pitch = pt;
    g.player.facing = g.input.yaw;
    g.cameraRig.smooth = null;
  }, [x, z, yawDeg, pitch, hour]);
  await page.waitForTimeout(3500); // luz ambiental y sombras de montaña al día
}

for (const [name, ...args] of PLACES) {
  await go(...args);
  const m = await measure(page, 3);
  const info = await page.evaluate(() => {
    const r = window.__renderer;
    r.info.autoReset = false;
    r.info.reset();
    return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const out = { llamadas: r.info.render.calls, triangulos_M: +(r.info.render.triangles / 1e6).toFixed(2) };
      r.info.autoReset = true;
      res(out);
    })));
  });
  results.lugares[name] = { ...m, ...info };
  await page.screenshot({ path: path.join(OUT, `${prefix}-${name}.jpg`), type: 'jpeg', quality: 82 });
  console.log(name.padEnd(22), JSON.stringify(results.lugares[name]));
}

// Combate: varios enemigos alrededor y espadazos
await go(30, 12, 0, -0.25, 11);
await page.evaluate(() => {
  const g = window.__game;
  g.enemies.slice(0, 8).forEach((e, i) => { e.pos.x = 30 + Math.cos(i) * 4; e.pos.z = 12 + Math.sin(i) * 4; e.home = { x: 30, z: 12 }; e.pos.y = g.player.pos.y; });
});
const fight = measure(page, 5);
for (let i = 0; i < 6; i++) { await page.keyboard.press('j'); await page.waitForTimeout(650); }
results.lugares.combate = await fight;
console.log('combate'.padEnd(22), JSON.stringify(results.lugares.combate));
await page.screenshot({ path: path.join(OUT, `${prefix}-combate.jpg`), type: 'jpeg', quality: 82 });

results.errores = [...new Set(errors)];
writeFileSync(path.join(OUT, `${prefix}-medidas.json`), JSON.stringify(results, null, 2));
console.log('carga', loadMs, 'ms · GPU', results.gpu, '· errores', results.errores.length);
for (const e of results.errores) console.log('  ', e);
await close();
process.exit(0);
