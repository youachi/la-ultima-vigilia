// Fotos del ambiente (luz, niebla, enemigos de cerca, mapa) y lo que tarda en dibujarse.
// Navegador INVISIBLE: no abre ninguna ventana.
//   node tests/navegador/ambiente.mjs [prefijo] [lugares|enemigos] [medir]
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, measure, OUT } from './comun.mjs';

const [prefix = 'ambiente', only = '', timing = ''] = process.argv.slice(2);
const web = await startGameServer();
const args = ['--mute-audio', '--use-angle=d3d11', '--disable-frame-rate-limit', '--disable-gpu-vsync'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args, ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] })
  .catch(() => chromium.launch({ channel: 'msedge', headless: true, args }));
const { page, errors } = await openPage(browser, web.url, { width: 1280, height: 720 });
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: path.join(OUT, `${prefix}-${n}.jpg`), type: 'jpeg', quality: 88 });
await wait(1500); await shot('titulo');
await page.click('#btn-new'); await wait(500);
await page.keyboard.press('KeyG'); await page.keyboard.press('KeyG'); await page.keyboard.press('KeyG'); // fija la calidad en alta
// nombre, x, z, giro (grados), inclinación, hora, faro encendido
const PLACES = [
  ['aldea-dia', 0, 48, 0, -0.1, 11], ['aldea-tarde', 0, 48, 90, -0.05, 17.6], ['aldea-noche', 0, 48, 0, -0.1, 23],
  ['campos', 0, 115, 180, -0.02, 13], ['bosque', -230, 160, 40, -0.05, 12], ['torre', 108, 246, 215, -0.02, 11],
  ['lago', 230, 158.5, 0, -0.15, 15], ['cripta', null], ['faro', 0, 48, 0, -0.1, 11, true],
];
for (const [name, x, z, yaw, pitch, hour, lit] of only === 'enemigos' ? [] : PLACES) {
  await page.evaluate(([px, pz, y, pt, h, on]) => {
    const g = window.__game; const { sim } = g.session;
    sim.hurtPlayer = () => false;
    if (g.state !== 'play') g.setState('play');
    if (on) sim.setFlag('faro');
    if (px === null) { const s = sim.spawnPoint(g.player, { inside: { x: 2000, z: 4 } }); g.player.respawn(s.x, s.z); return; }
    sim.hours = h;
    g.player.respawn(px, pz);
    g.input.yaw = (y * Math.PI) / 180; g.input.pitch = pt; g.player.facing = g.input.yaw;
    g.cameraRig.smooth = null;
  }, [x, z, yaw, pitch, hour, !!lit]);
  await wait(lit ? 9500 : 1900);
  await shot(name);
  if (timing && ['aldea-dia', 'campos', 'bosque'].includes(name)) console.log(name, JSON.stringify(await measure(page, 3)));
}
// los enemigos, quietos y de cerca
for (const [name, types] of only === 'lugares' ? [] : [['enemigos-1', ['slime', 'crab', 'spitter', 'vilano']], ['enemigos-2', ['rodapiedra', 'candelilla', 'carpa']], ['enemigos-3', ['boss']]]) {
  await page.evaluate((list) => {
    const g = window.__game; const { sim } = g.session;
    document.getElementById('hud').style.opacity = 0;
    window.__all ??= [...sim.enemies];
    sim.hours = 12; sim.spawns = [];
    g.player.respawn(23, 34);
    const y = g.player.pos.y;
    sim.enemies = list.map((t) => window.__all.find((e) => e.type === t));
    sim.enemies.forEach((e, i) => {
      const at = { x: 23 + (i - (list.length - 1) / 2) * 1.7 , z: 34 };
      Object.assign(e.pos, { x: at.x, y, z: at.z }); e.facing = 0; e.update = () => {}; e.mode = 'idle'; e.modeT = 0; e.speed = 0; e.dead = false;
    });
    g.player.respawn(23, 42);
    g.cameraRig.update = () => { const far = list[0] === 'boss' ? 5.6 : 3.7; g.camera.position.set(22.4, y + 1.2, 34 - far); g.camera.lookAt(23, y + (far > 4 ? 1.2 : 0.5), 34); };
  }, types);
  await wait(1100); await shot(name);
}
if (only !== 'lugares') { // de noche, y con la calidad gráfica baja (que dibuja sin efectos)
  await page.evaluate(() => { window.__game.session.sim.hours = 23; }); await wait(1200); await shot('enemigos-noche');
  await page.evaluate(() => { window.__game.session.sim.hours = 12; }); await page.keyboard.press('KeyG'); await page.keyboard.press('KeyG'); await wait(1200); await shot('baja');
}
console.log('errores', JSON.stringify([...new Set(errors)]));
await browser.close(); await web.close(); process.exit(0);
