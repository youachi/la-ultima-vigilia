// El sereno de noche: desde la aldea, de cerca, esperando, a punto de ser alcanzado y con el farol ya
// colgado; y el farol que deja, de noche y de día. Mide el tiempo por imagen con él y sin él. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/sereno.mjs          todo
//   INVISIBLE=1 node tests/navegador/sereno.mjs lejos    solo si se ve desde lejos
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1600, height: 900 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };

// Pone al sereno en el metro "s" de su camino y a Maren a "back" metros, mirándolo
const stage = (s, from, hours = 23, turn = 0) => page.evaluate(([m, at, h, tr]) => {
  const g = window.__game;
  if (g.state !== 'play') g.setState('play');
  const { sim } = g.session;
  sim.passTime(h);
  sim.timeSpeed = 0;
  sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500);
  sim.sereno.step(0, sim);
  if (sim.sereno.out) { sim.sereno.s = m < 0 ? sim.sereno.round.length + m : m; sim.sereno.place(); }
  const o = sim.sereno.pos;
  const [x, z] = typeof at === 'number' ? [o.x + at * 0.35, o.z + at] : at;
  g.player.respawn(x, z);
  g.input.yaw = g.player.facing = Math.atan2(-(o.x - x), -(o.z - z)) + tr; // tr: para que Maren no lo tape
  g.input.pitch = -0.08;
  g.cameraRig.smooth = null;
}, [s, from, hours, turn]);
const shot = (name) => page.screenshot({ path: path.join(OUT, `sereno-${name}.jpg`), type: 'jpeg', quality: 88 });
const mode = () => page.evaluate(() => window.__game.session.sereno.mode);
const frames = (seconds) => page.evaluate((s) => new Promise((done) => {
  const t = [];
  let last = performance.now();
  const end = last + s * 1000;
  const f = (n) => { t.push(n - last); last = n; if (n < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); done([t[t.length >> 1], t[Math.floor(t.length * 0.95)]].map((v) => Math.round(v * 100) / 100)); } };
  requestAnimationFrame(f);
}), seconds);

await stage(3, [3, 24], 23, 0.2);
await page.waitForTimeout(1800);
await shot('aldea');
await stage(9, [-3, 40], 23, 0.2);
await page.waitForTimeout(1800);
await shot('lejos');
if (process.argv[2] === 'lejos') { await close(); process.exit(bad || errors.length ? 1 : 0); }
check(await mode() === 'ronda', 'hace su ronda sin que nadie se acerque');
await stage(30, 9);
await page.waitForTimeout(1800);
await shot('guia');
check(await mode() === 'guia', 'guía a quien se acerca');
await stage(30, 3);
await page.waitForTimeout(250);
await shot('cerca');
await stage(-2, 5);
await page.waitForFunction(() => window.__game.session.sereno.mode === 'posado', null, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(2500);
check(await mode() === 'posado', 'deja el farol colgado');
await shot('posado');
await page.evaluate(() => { const g = window.__game; const o = g.session.sereno.pos; g.player.respawn(o.x + 1, o.z + 1); });
await page.waitForTimeout(500);
await page.keyboard.press('e');
await page.waitForTimeout(900);
check(await page.evaluate(() => window.__game.session.flags.has('sereno:norte')), 'se puede mirar con la tecla E');
await shot('hallado');
await page.evaluate(() => document.getElementById('card')?.classList.remove('show'));
const back = async (h, name) => {
  await page.evaluate((hour) => {
    const g = window.__game;
    g.session.sim.passTime(hour);
    g.player.respawn(41, -50);
    g.input.yaw = g.player.facing = Math.atan2(5, 6) + 0.2;
    g.cameraRig.smooth = null;
  }, h);
  await page.waitForTimeout(1500);
  await shot(name);
};
await back(23, 'farol-noche');
await back(12.5, 'farol-dia');

// lo que cuesta: el mismo sitio, con el sereno delante y sin él
const cost = {};
for (const [k, out] of [['sin', false], ['con', true], ['sin2', false], ['con2', true]]) {
  await stage(12, [-14, 40]);
  await page.evaluate((o) => { const s = window.__game.session.sim.sereno; if (!o) s.leave(); }, out);
  await page.waitForTimeout(800);
  cost[k] = await frames(2.5);
}
console.log('ms por imagen [mediana, p95]', JSON.stringify(cost));
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
