// Las cabras de los Arce: los cuervos desde lejos, la cabra cercada en su peña, siguiendo a Maren, ya en la
// aldea (de día y echada de noche) y la leche. Mide el tiempo por imagen con cuervos y cabra, y sin ellos. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/cabras.mjs          todo
//   INVISIBLE=1 node tests/navegador/cabras.mjs fotos    sin medir
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1600, height: 900 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };
const shot = (name) => page.screenshot({ path: path.join(OUT, `cabras-${name}.jpg`), type: 'jpeg', quality: 88 });
const mode = () => page.evaluate(() => window.__game.session.flock.mode);

// Cabra "i" cercada a las 11, con Maren en "at" (respecto a la peña) mirándola
const stage = (i, at, { turn = 0.2, pitch = -0.05, wolves = true } = {}) => page.evaluate(async ([n, [dx, dz], tr, pt, w]) => {
  const g = window.__game;
  if (g.state !== 'play') g.setState('play');
  const { sim } = g.session;
  sim.setFlag('cripta');
  for (const id of ['zarza', 'pizca', 'abuela']) sim.flags.delete(`cabra:${id}`);
  for (const id of ['zarza', 'pizca', 'abuela'].slice(0, n)) sim.flags.add(`cabra:${id}`);
  sim.timeSpeed = 0;
  g.leading = false;
  sim.flock.leave(sim);
  sim.flock.wait = 0;
  sim.passTime(11);
  sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500);
  sim.flock.step(0, sim);
  if (!w) for (const e of sim.flock.foes) e.dead = true;
  const o = sim.flock.pos;
  g.player.respawn(o.x + dx, o.z + dz);
  g.player.invuln = 9999;
  g.input.yaw = g.player.facing = Math.atan2(dx, dz) + tr;
  g.input.pitch = pt;
  g.cameraRig.smooth = null;
}, [i, at, turn, pitch, wolves]);
const clean = () => page.evaluate(() => { document.getElementById('card')?.classList.remove('show'); document.getElementById('toast')?.classList.remove('show'); });

await stage(0, [48, 114], { pitch: 0.12 });
await page.waitForTimeout(2500);
await shot('lejos');
await stage(0, [20, 34], { pitch: 0.1 });
await page.waitForTimeout(2000);
await shot('cuervos');
for (const [i, name] of ['zarza', 'pizca', 'abuela'].entries()) {
  await stage(i, [2.5, 8], { turn: 0.35 });
  await page.waitForTimeout(1200);
  await clean();
  await shot(`${name}-cercada`);
}
check(await mode() === 'cercada', 'la cabra está cercada');
for (const [i, name] of ['zarza', 'pizca', 'abuela'].entries()) {
  await stage(i, [0.6, 3.6], { wolves: false });
  await page.waitForFunction(() => window.__game.session.flock.mode === 'sigue', null, { timeout: 5000 }).catch(() => {});
  check(await mode() === 'sigue', `${name}: sigue a quien se acerca`);
  // Maren se aleja andando y se la mira de lado
  await page.keyboard.down('s');
  await page.waitForTimeout(1300);
  await page.evaluate(() => { const g = window.__game; const o = g.session.flock.pos; const p = g.player.pos; g.input.yaw = Math.atan2(-(o.x - p.x), -(o.z - p.z)) + 0.9; g.input.zoom = 3.4; });
  await page.waitForTimeout(250);
  await shot(`${name}-sigue`);
  await page.keyboard.up('s');
  await page.waitForTimeout(500);
  await clean();
  await shot(`${name}-parada`);
}
// en la aldea: la Abuela llega y se junta con las otras
const village = (h, hp) => page.evaluate(([hour, life]) => {
  const g = window.__game;
  const { sim } = g.session;
  if (!sim.has('cabra:abuela')) {
    Object.assign(sim.flock.pos, { x: 0, y: 4.5, z: 46 });
    sim.flock.trail = [{ x: 0, y: 4.5, z: 46 }, { x: -3, y: 4.5, z: 41 }];
    sim.flock.mode = 'sigue';
    sim.flock.leader = g.player.id;
  } else sim.passTime(hour);
  g.player.respawn(-7.4, 41.5);
  if (life) g.player.hp = life;
  g.input.zoom = 5;
  g.input.pitch = -0.2;
  g.input.yaw = g.player.facing = 0.1;
  g.cameraRig.smooth = null;
}, [h, hp]);
await village(11);
await page.waitForTimeout(700);
check(await page.evaluate(() => window.__game.session.flags.has('cabra:abuela')), 'la Abuela llega a la aldea');
await shot('llega');
await page.waitForTimeout(5000);
await clean();
await shot('aldea');
await village(11, 1);
await page.evaluate(() => { const g = window.__game; g.player.respawn(-8.4, 37.6); g.player.hp = 1; g.input.yaw = 1.1; });
await page.waitForTimeout(400);
check(await page.evaluate(() => window.__game.player.hp === 1), 'Maren llega herida');
await shot('aviso');
await page.keyboard.press('e');
await page.waitForTimeout(400);
check(await page.evaluate(() => window.__game.player.hp === window.__game.player.maxHp), 'la leche cura del todo');
await village(23);
await page.waitForTimeout(3500);
await clean();
await shot('noche');

if (process.argv[2] !== 'fotos') {
  const frames = (seconds) => page.evaluate((s) => new Promise((done) => {
    const t = [];
    let last = performance.now();
    const end = last + s * 1000;
    const f = (n) => { t.push(n - last); last = n; if (n < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); done([t[t.length >> 1], t[Math.floor(t.length * 0.95)]].map((v) => Math.round(v * 100) / 100)); } };
    requestAnimationFrame(f);
  }), seconds);
  const cost = {};
  for (const k of ['con', 'sin', 'con2', 'sin2']) {
    await stage(0, [20, 34], { pitch: 0.1 });
    if (k.startsWith('sin')) await page.evaluate(() => { const { sim } = window.__game.session; sim.flock.leave(sim); sim.flock.wait = 1e9; });
    await page.waitForTimeout(k.startsWith('sin') ? 8500 : 1000); // que se vayan los cuervos
    cost[k] = await frames(3);
  }
  console.log('ms por imagen [mediana, p95]', JSON.stringify(cost));
}
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
