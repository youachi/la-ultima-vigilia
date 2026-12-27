// Fotos del segundo faro y su pozo, con el navegador INVISIBLE (no abre ventanas), y milisegundos
// por fotograma en cada sitio. Uso: node tests/navegador/poniente.mjs [nombres…]
// Las fotos van a tests/salida/pon-<nombre>.jpg
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, OUT } from './comun.mjs';

const BASE = ['faro', 'dicho:poniente', 'pozo'];
const OPEN = [...BASE, 'abierta:mareas', 'limpio:cisterna', 'llave-pozo', 'abierta:galeria'];
// at: dónde se pone el jugador; look: hacia dónde mira la cámara
const SHOTS = {
  faro: { flags: BASE, at: [-425, 268], look: [-452, 284], pitch: 0.12 },
  encendido: { flags: [...OPEN, 'poniente', 'luz2'], at: [-425, 268], look: [-452, 284], pitch: 0.12, hours: 21 },
  boca: { flags: BASE, at: [-441.5, 286.5], look: [-446, 290], pitch: -0.35 },
  brocal: { flags: BASE, at: [2000, 164], look: [2000, 150], pitch: -0.12 },
  mareas: { flags: BASE, at: [2002, 145], look: [1996, 128], pitch: -0.12 },
  valvula: { flags: BASE, at: [2006.6, 135.4], look: [2008.4, 130.4], pitch: -0.05 },
  cisterna: { flags: OPEN, at: [1987, 138], look: [1972, 138], pitch: -0.15 },
  galeria: { flags: OPEN, at: [2013, 139], look: [2026, 137], pitch: -0.2 },
  espejo: { flags: OPEN, at: [2017.5, 135.2], look: [2019, 132], pitch: 0 },
  espejo2: { flags: OPEN, at: [2024.5, 134.2], look: [2027, 132], pitch: 0 },
  resuelta: { flags: [...OPEN, 'abierta:honda'], at: [2013, 134], look: [2026, 141], pitch: -0.22 },
  celadora: { flags: [...OPEN, 'abierta:honda'], at: [2003, 121], look: [2000, 108], pitch: -0.1, boss: 'hover' },
  // retratos: la jefa sola, de cerca (la cámara se coloca a mano)
  retrato: { flags: [...OPEN, 'abierta:honda'], at: [2004, 124], look: [2000, 107.5], pitch: 0, boss: 'hover', close: true },
  golpe: { flags: [...OPEN, 'abierta:honda'], at: [2004, 124], look: [2000, 107.5], pitch: 0, boss: 'windup', close: true },
  herida: { flags: [...OPEN, 'abierta:honda'], at: [2004, 124], look: [2000, 107.5], pitch: 0, boss: 'dazed', close: true },
  luz: { flags: [...OPEN, 'abierta:honda'], at: [2004, 119], look: [2000, 109], pitch: -0.1, boss: 'dazed' },
};
const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SHOTS);
const web = await startGameServer();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--disable-frame-rate-limit', '--disable-gpu-vsync'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
const errors = [];
const { page } = await openPage(browser, web.url, { width: 1280, height: 720 });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.click('#btn-new');
await page.waitForTimeout(500);
for (const name of names) {
  await page.evaluate((shot) => {
    const g = window.__game;
    const { sim } = g.session;
    sim.hours = shot.hours ?? 11;
    for (const f of [...sim.flags]) if (!shot.flags.includes(f)) sim.flags.delete(f);
    for (const f of shot.flags) sim.setFlag(f);
    sim.dungeon.tide.closed = 0;
    sim.dungeon.apply(sim.flags);
    sim.enemies = sim.enemies.filter((e) => e.type === 'sira');
    sim.spawns = [];
    const [x, z] = shot.at;
    g.player.respawn(x, z);
    g.player.facing = Math.atan2(-(shot.look[0] - x), -(shot.look[1] - z));
    g.input.yaw = g.player.facing;
    g.input.pitch = shot.pitch;
    g.cameraRig.smooth = null;
    const e = sim.enemies[0];
    if (shot.boss && e) {
      Object.assign(e.pos, { x: 2000, z: 107.5 });
      e.facing = Math.PI + 0.3;
      e.setMode(shot.boss);
      e.update = () => { e.modeT = 0.4; if (shot.boss === 'dazed') sim.dungeon.tide.lens = { t: 2, angle: Math.PI }; };
    }
  }, SHOTS[name]);
  await page.evaluate((close) => {
    const g = window.__game;
    g.cameraRig.__proto__.keep ??= g.cameraRig.__proto__.update;
    if (close) g.cameraRig.update = () => { g.cameraRig.camera.position.set(1998.6, 11.9, 111.2); g.cameraRig.camera.lookAt(2000, 11.5, 107.5); };
    else delete g.cameraRig.update;
  }, !!SHOTS[name].close);
  await page.waitForTimeout(2200);
  const ms = await page.evaluate(() => new Promise((done) => {
    let n = 0;
    const t0 = performance.now();
    const tick = () => (++n < 60 ? requestAnimationFrame(tick) : done((performance.now() - t0) / 60));
    requestAnimationFrame(tick);
  }));
  console.log(name, ms.toFixed(1), 'ms');
  await page.screenshot({ path: path.join(OUT, `pon-${name}.jpg`), quality: 85, type: 'jpeg' });
}
console.log('errores', JSON.stringify(errors));
await browser.close();
await web.close();
process.exit(0);
