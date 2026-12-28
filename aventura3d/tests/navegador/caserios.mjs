// Los caseríos a distintas horas: a la luz del día, al recogerse, de noche y lloviendo. Una foto de cada momento, cuántas ventanas
// y puertas hay encendidas o abiertas, y lo que cuesta dibujarlo.
//   INVISIBLE=1 node tests/navegador/caserios.mjs [nombre para las fotos]
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';
import { HAMLETS } from '../../src/sim/hamlets-data.js';

const tag = process.argv[2] ?? 'ahora';
// nombre, caserío, desde dónde y hacia dónde se mira (en metros desde el centro), hora y si llueve
const SHOTS = [
  ['manana', 'colmenar', [3, 9], [10, 5.6], 9.5, 0],
  ['faena', 'salinas', [2.4, 6.4], [-3, 9], 11.2, 0],
  ['anochece', 'portazgo', [2, 3], [-3, -13], 19.3, 0],
  ['noche', 'portazgo', [2, 3], [-3, -13], 21.5, 0],
  ['madrugada', 'portazgo', [2, 3], [-3, -13], 2, 0],
  ['lluvia', 'portazgo', [2, 3], [-3, -13], 16, 1],
  ['techo', 'portazgo', [-5.4, -11.6], [-7, -14], 16, 1],
  ['noche-lejos', 'vaguada', [-13, 9], [6, -8], 21.5, 0],
  ['madrugada-lejos', 'vaguada', [-13, 9], [6, -8], 2, 0],
];
const { page, errors, close } = await openGame({ width: 1280, height: 720 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
for (const [name, town, at, to, hour, rain] of SHOTS) {
  const h = HAMLETS.find((q) => q.id === town);
  await page.evaluate(([x, z, tx, tz, hours, wet]) => {
    const g = window.__game;
    if (g.state !== 'play') g.endIntro?.();
    if (g.state !== 'play') g.setState('play');
    const { sim } = g.session;
    sim.enemies = [];
    sim.passTime(hours);
    sim.timeSpeed = 0;
    if (wet) { sim.weather.turn(true); sim.weather.level = 1; for (const n of sim.npcs) n.spot = null; }
    g.player.respawn(x, z);
    g.input.yaw = g.player.facing = Math.atan2(-(tx - x), -(tz - z));
    g.input.pitch = -0.1;
    g.cameraRig.smooth = null;
  }, [h.x + at[0], h.z + at[1], h.x + to[0], h.z + to[1], hour, rain]);
  await page.waitForTimeout(2500);
  const ms = await page.evaluate(() => new Promise((done) => {
    const list = [];
    let last = performance.now();
    const tick = (t) => { list.push(t - last); last = t; if (list.length < 240) requestAnimationFrame(tick); else { list.sort((a, b) => a - b); done([list[120], list[228]].map((v) => +v.toFixed(1))); } };
    requestAnimationFrame(tick);
  }));
  const state = await page.evaluate((t) => { const g = window.__game; return { casas: g.world.village.homes?.get(t).list.map((o) => `${o.h.id.split('-')[1]} luz ${o.light.toFixed(2)}${o.door.open > 0.05 ? ' abierta' : ''}`).join(', ') }; }, town);
  console.log(name, JSON.stringify({ ms, ...state }));
  await page.screenshot({ path: path.join(OUT, `caserio-${name}-${tag}.jpg`), type: 'jpeg', quality: 85 });
}
console.log('errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(errors.length ? 1 : 0);
