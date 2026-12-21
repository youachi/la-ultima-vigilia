// Busca tirones en condiciones normales (con sincronización vertical) y separa cuánto tarda
// la CPU (nuestro código) y cuánto la GPU (la tarjeta gráfica) en cada fotograma.
//   node tests/navegador/tirones.mjs [calidad]

import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const quality = process.argv[2] ?? 'alta';
const { page, errors, close } = await openGame({ uncapped: false });
await page.evaluate((q) => localStorage.setItem('tavi-calidad', q), quality);
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.keyboard.press('Enter');

async function sample(label, x, z, yaw, hour) {
  await page.evaluate(([px, pz, y, h]) => {
    const g = window.__game;
    window.__world.sky.setHours(h);
    g.player.respawn(px, pz);
    g.player.hurt = () => false; // sin interrupciones por enemigos
    g.input.yaw = y;
    g.input.pitch = -0.1;
  }, [x, z, yaw, hour]);
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => new Promise((resolve) => {
    const gl = window.__renderer.getContext();
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const gaps = [];
    const gpu = [];
    const pending = [];
    let last = performance.now();
    const end = last + 5000;
    let open = null;
    const tick = () => {
      const now = performance.now();
      gaps.push(now - last);
      last = now;
      // una consulta de GPU de fotograma a fotograma
      if (ext) {
        if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(open); open = null; }
        while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
          gpu.push(gl.getQueryParameter(pending[0], gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(pending.shift());
        }
      }
      if (now < end) {
        if (ext) { open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, open); }
        requestAnimationFrame(tick);
        return;
      }
      const stat = (a) => {
        const s = [...a].sort((p, q) => p - q);
        return { med: +s[s.length >> 1].toFixed(2), p95: +s[Math.floor(s.length * 0.95)].toFixed(2), max: +s[s.length - 1].toFixed(1) };
      };
      gaps.shift();
      resolve({ fotogramas: gaps.length, intervalo: stat(gaps), lentos_16ms: gaps.filter((g) => g > 17.5).length, gpu: gpu.length ? stat(gpu) : null });
    };
    requestAnimationFrame(tick);
  }));
  console.log(label.padEnd(12), JSON.stringify(r));
}

await sample('aldea', 3, 38, 0.3, 10);
await sample('bosque', -290, 150, 1, 11);
await sample('meseta', 396, -44, 0.3, 14);
await sample('valle', -30, -40, 0.4, 17);

// Mirador para ver las sombras de las montañas a varias horas
for (const [name, h] of [['manana', 7.2], ['mediodia', 12.5], ['tarde', 17.0]]) {
  await page.evaluate((hour) => {
    const g = window.__game;
    window.__world.sky.setHours(hour);
    g.state = 'pausa-prueba'; // la cámara la ponemos nosotros
    const cam = g.camera;
    g.cameraRig.update = () => { cam.position.set(60, 150, 260); cam.lookAt(0, 10, -160); };
  }, h);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(OUT, `antes-mirador-${name}.jpg`), type: 'jpeg', quality: 80 });
}
console.log('errores', errors);
await close();
process.exit(0);
