// El manto de niebla: cangrejo, lobo y ahogado envueltos, de día y de noche, cómo se deshace a golpes y lo que cuesta
// dibujar una manada entera envuelta. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/manto.mjs [calidad] [fotos: sin medir]
import path from 'node:path';
import { openGame, measure, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1600, height: 900, quality: process.argv[2] ?? 'alta' });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };
const shot = (name) => page.screenshot({ path: path.join(OUT, `manto-${name}.jpg`), type: 'jpeg', quality: 88 });

// types en fila delante de Maren, quietos. left: jirones que les quedan
const stage = (types, hour, left = 3) => page.evaluate(([ts, h, n]) => {
  const g = window.__game;
  if (g.state !== 'play') g.setState('play');
  const { sim } = g.session;
  sim.passTime(h);
  sim.timeSpeed = 0;
  sim.hurtPlayer = () => false;
  sim.spawns = [];
  sim.enemies = [];
  g.player.respawn(-60, 100);
  g.input.yaw = g.player.facing = 0.25;
  g.input.pitch = -0.12;
  g.cameraRig.smooth = null;
  window.__foes = ts.map((type, i) => {
    const e = sim.addEnemy(type, -60 + (i - (ts.length - 1) / 2) * 2.2 - 0.8, 95.6);
    e.update = () => null;
    e.facing = Math.PI + 0.5;
    e.mantle = n;
    return e;
  });
  document.getElementById('toast')?.classList.remove('show');
}, [types, hour, left]);
const ALL = ['crab', 'lobo', 'ahogado'];

for (const [name, hour] of [['dia', 12], ['tarde', 19.4], ['noche', 23]]) {
  await stage(ALL, hour);
  await page.waitForTimeout(3000);
  await shot(name);
}
await stage(ALL, 12, 1);
await page.waitForTimeout(1500);
await shot('un-jiron');
await stage(ALL, 12, 0);
await page.waitForTimeout(1500);
await shot('sin');
// un espadazo de verdad
await stage(['lobo'], 12);
await page.evaluate(() => { const g = window.__game; window.__foes[0].pos.x = g.player.pos.x; window.__foes[0].pos.z = g.player.pos.z - 1.5; g.input.yaw = g.player.facing = 0; });
await page.waitForTimeout(500);
await page.keyboard.press('j');
await page.waitForTimeout(260);
await shot('golpe');
let state = await page.evaluate(() => ({ left: window.__foes[0].mantle, hp: window.__foes[0].hp, told: document.querySelector('#toast.show')?.textContent ?? '' }));
if (state.left === 3) { await page.evaluate(() => window.__game.input.pressed.add('attack')); await page.waitForTimeout(300); state = await page.evaluate(() => ({ left: window.__foes[0].mantle, hp: window.__foes[0].hp, told: document.querySelector('#toast.show')?.textContent ?? '' })); }
check(state.left === 2 && state.hp === 3, `un espadazo se lleva un jirón y no hiere (${JSON.stringify(state)})`);
check(/niebla/.test(state.told), 'sale el aviso');
await page.evaluate(() => { const g = window.__game; g.sim ??= g.session.sim; g.session.sim.hitEnemy(window.__foes[0], 1, g.player.pos.x, g.player.pos.z, 'sword', g.player, { echo: true }); });
await page.waitForTimeout(120);
await shot('se-deshace');
await page.waitForTimeout(1500);
check(await page.evaluate(() => window.__game.view.enemies.get(window.__foes[0].id).mantle === null), 'el dibujo del manto se quita');

if (process.argv[3] !== 'fotos') {
  const pack = ['lobo', 'lobo', 'lobo', 'crab', 'ahogado', 'ahogado'];
  for (const round of [1, 2]) {
    for (const [name, left] of [['sin', 0], ['con', 3]]) {
      await stage(pack, 12, left);
      await page.waitForTimeout(2500);
      console.log(`${name} mantos, vuelta ${round}:`, JSON.stringify(await measure(page, 3)));
    }
  }
}
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
