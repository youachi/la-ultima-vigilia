// Repaso de la isla entera: fotos desde el aire (en cuadrícula) y a pie de cada lugar. Navegador INVISIBLE.
//   node tests/navegador/isla.mjs aire|suelo     -> tests/salida/isla-*.jpg (hojas de 3 x 3)
//   node tests/navegador/isla.mjs nombre "x,alto,z,mirax,miraalto,miraz" ...   sitios sueltos (alturas sobre el suelo)
//   HORA=23 delante: a esa hora del día en vez de a las 12
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, OUT } from './comun.mjs';
import { PLACES } from '../../src/sim/places-data.js';
import { CAMPFIRES } from '../../src/sim/campfires.js';
import { CHALLENGES } from '../../src/sim/challenges-data.js';
import { WORLD } from '../../src/sim/world-data.js';

const kind = process.argv[2] ?? 'aire';
const shots = [];
if (process.argv[3]) {
  for (const v of process.argv.slice(3)) { const [x, up, z, lx, lup, lz] = v.split(',').map(Number); shots.push({ name: v, free: [x, up, z, lx, lup, lz] }); }
} else if (kind === 'aire') {
  for (let z = -500; z <= 600; z += 183) for (let x = -550; x <= 550; x += 183) if (Math.hypot(x, z) < 720) shots.push({ name: `${x},${z}`, x, z, up: 75, back: 85, look: 0 });
} else {
  const at = (name, o, back = 13, up = 4.5) => shots.push({ name, x: o.x, z: o.z, up, back, look: 1.5 });
  for (const p of PLACES) at(p.name, p);
  for (const f of CAMPFIRES) at(`hoguera ${f.name}`, f, 9, 3.5);
  for (const r of WORLD.regions) at(r.name, r, 26, 9);
  for (const c of CHALLENGES) if (Number.isFinite(c.x)) at(`reto ${c.id}`, c, 16, 6);
}
const web = await startGameServer();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
const { page, errors } = await openPage(browser, web.url, { width: 640, height: 400, quality: 'media' });
await page.click('#btn-new'); await page.waitForTimeout(500);
await page.evaluate(async (hours) => {
  const g = window.__game;
  g.session.sim.hurtPlayer = () => false; g.session.sim.timeSpeed = 0; g.session.sim.hours = hours; g.cheats.clear = true;
  document.querySelectorAll('body > *:not(#game)').forEach((e) => { e.style.visibility = 'hidden'; });
  // la cámara la ponemos nosotros, después de que el juego ponga la suya
  const { draw } = g;
  g.draw = function (...a) { draw.apply(g, a); const s = window.__shot; if (!s) return; const { camera } = g; camera.position.set(...s.pos); camera.lookAt(...s.at); camera.updateMatrixWorld(); g.focus = camera.position; };
}, Number(process.env.HORA ?? 12));
const sheets = [];
for (const s of shots) {
  await page.evaluate((s) => {
    const g = window.__game;
    const { phys } = g.session;
    const over = (x, z) => Math.max(0, phys.groundAt(x, z, -99));
    if (s.free) {
      const [x, up, z, lx, lup, lz] = s.free;
      g.player.respawn(x + (x - lx) * 0.5, z + (z - lz) * 0.5);
      window.__shot = { pos: [x, over(x, z) + up, z], at: [lx, over(lx, lz) + lup, lz] };
      return;
    }
    const y = Math.max(0, phys.groundAt(s.x, s.z, -99));
    const cz = s.z + s.back;
    const cy = Math.max(y + s.up, phys.groundAt(s.x, cz, -99) + (s.up > 20 ? s.up * 0.6 : 2));
    g.player.respawn(s.x, cz + 6);
    window.__shot = { pos: [s.x, cy, cz], at: [s.x, y + s.look, s.z] };
  }, s);
  await page.waitForTimeout(260);
  sheets.push({ name: s.name, data: (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64') });
}
const page2 = await browser.newPage({ viewport: { width: 1860, height: 1240 } });
for (let i = 0; i < sheets.length; i += 9) {
  await page2.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,620px);background:#000;color:#fff;font:15px sans-serif">${sheets.slice(i, i + 9).map((s) => `<div style="position:relative;height:388px;margin-bottom:4px"><img style="width:620px" src="data:image/jpeg;base64,${s.data}"><b style="position:absolute;left:6px;top:4px;background:#000a;padding:2px 6px">${s.name}</b></div>`).join('')}</body>`);
  await page2.screenshot({ path: path.join(OUT, `isla-${kind}-${i / 9 + 1}.jpg`), type: 'jpeg', quality: 82 });
}
console.log(kind, shots.length, 'fotos; errores', JSON.stringify([...new Set(errors)]));
await browser.close(); await web.close(); process.exit(0);
