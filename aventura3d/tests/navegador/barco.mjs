// El barco que vuelve: de noche ante la costa con un solo faro, entrando por el río y amarrado con los
// dos; las gaviotas del faro; y lo que cuesta dibujarlo. Usa INVISIBLE=1.
import path from 'node:path';
import { openGame, measure, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1600, height: 900 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };

// Maren en "from" mirando a "to" (o al barco), a esa hora y con esos faros
const stage = (from, to, hours, flags, { pitch = -0.08, turn = 0.2, stop = true } = {}) => page.evaluate(([[x, z], at, h, f, pt, tr, st]) => {
  const g = window.__game;
  if (g.state !== 'play') g.setState('play');
  const { sim } = g.session;
  for (const k of f) sim.setFlag(k);
  sim.passTime(h);
  sim.timeSpeed = st ? 0 : 1;
  sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500);
  g.player.respawn(x, z);
  window.__look = () => {
    const [tx, tz] = at ?? [g.world.ship.at.x, g.world.ship.at.z];
    g.input.yaw = Math.atan2(-(tx - g.player.pos.x), -(tz - g.player.pos.z)) + tr;
  };
  g.draw(0.016);
  window.__look();
  g.player.facing = g.input.yaw;
  g.input.pitch = pt;
  g.cameraRig.smooth = null;
}, [from, to, hours, flags, pitch, turn, stop]);
const shot = (name) => page.screenshot({ path: path.join(OUT, `barco-${name}.jpg`), type: 'jpeg', quality: 88 });
const see = async (name, ...args) => { await stage(...args); await page.waitForTimeout(11000 * (name === 'duda-costa' || name === 'rio' ? 1 : 0) + 1600); await shot(name); };

await see('duda-costa', [-560, 150], null, 0, ['faro']); // 11 s: lo que tarda en apartarse la niebla
await see('faro-gaviotas', [22, 52], [60, 90], 11, ['faro'], { pitch: 0.12 });
await see('rio', [-215, 22], null, 11.05, ['faro', 'poniente']);
await see('rio-cerca', [-128, 5], null, 11.4, []);
await see('amarrado', [-49, -15.6], null, 14, []);
await see('amarrado-lado', [-46, -4], [-58, -16], 14, []);
await page.evaluate(() => { const g = window.__game; g.player.respawn(-55.8, -16.2); });
await page.waitForTimeout(500);
await page.keyboard.press('e');
await page.waitForTimeout(1500);
check(await page.evaluate(() => window.__game.state) === 'dialog', 'se habla con la patrona con la tecla E');
await shot('patrona');
for (let i = 0; i < 40 && await page.evaluate(() => window.__game.state) === 'dialog'; i++) { await page.keyboard.press('e'); await page.waitForTimeout(150); }
await page.waitForTimeout(600);
check(await page.evaluate(() => window.__game.session.flags.has('barco:hablado')), 'paga al terminar');
await shot('paga');

// en marcha: avanza suave y la bocina suena al zarpar
const sail = await page.evaluate(async () => {
  const g = window.__game;
  let horns = 0;
  const own = g.hearHorn;
  g.hearHorn = function h(v) { horns++; return own.call(this, v); };
  g.session.sim.passTime(16.98);
  g.session.sim.timeSpeed = 1;
  let worst = 0;
  let last = null;
  const end = performance.now() + 14000;
  while (performance.now() < end) {
    const t0 = performance.now();
    await new Promise(requestAnimationFrame);
    const dt = Math.max(0.001, (performance.now() - t0) / 1000);
    const { at } = g.world.ship;
    if (last && at) worst = Math.max(worst, Math.hypot(at.x - last.x, at.z - last.z) - 7 * Math.max(dt, 0.02));
    last = at && { x: at.x, z: at.z };
  }
  return { horns, worst, moored: g.world.ship.at.moored };
});
check(sail.horns === 1 && !sail.moored, `toca la bocina y zarpa (${sail.horns})`);
check(sail.worst < 0.1, `navega sin saltos (${sail.worst.toFixed(3)} m)`);
await stage([-46, -4], null, 17.25, []);
await page.waitForTimeout(1200);
await shot('zarpa');

// lo que cuesta: el mismo sitio, con el barco y las gaviotas y sin nada
const cost = {};
for (const [k, on] of [['sin', false], ['con', true], ['sin2', false], ['con2', true]]) {
  await stage([-46, -4], [-58, -16], 14, []);
  await page.evaluate((o) => {
    const { ship, gulls } = window.__game.world;
    ship.real ??= ship.update; gulls.real ??= gulls.update;
    ship.update(0, 0, null, { x: 0, z: 0 }, 0);
    ship.update = o ? ship.real : () => 0;
    gulls.update = o ? gulls.real : () => 0;
    if (!o) gulls.real(0, 0, { flags: new Set() }, { x: 0, z: 0 }, 0, null);
  }, on);
  await page.waitForTimeout(800);
  cost[k] = await measure(page, 3);
}
for (const [k, m] of Object.entries(cost)) console.log(k.padEnd(5), JSON.stringify(m));
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
