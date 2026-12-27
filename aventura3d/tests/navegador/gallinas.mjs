// Las gallinas en seco y a cubierto cuando llueve, y el mando vibrando con un golpe de verdad. Fotos en tests/salida.
//   INVISIBLE=1 node tests/navegador/gallinas.mjs
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1600, height: 900 });
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };
await page.keyboard.press('Enter');
await page.waitForTimeout(300);

const stage = async ([x, z], [tx, tz], level, wait) => {
  await page.evaluate(([px, pz, dx, dz, l]) => {
    const g = window.__game;
    if (g.state !== 'play') g.setState('play');
    const { sim } = g.session;
    sim.passTime(12);
    sim.timeSpeed = 0;
    sim.hurtPlayer = () => false;
    sim.weather.on = l > 0;
    sim.weather.level = l;
    g.player.respawn(px, pz);
    g.input.yaw = g.player.facing = Math.atan2(-(dx - px), -(dz - pz)) + 0.25;
    g.input.pitch = -0.2;
    g.input.zoom = 3;
    g.cameraRig.smooth = null;
  }, [x, z, tx, tz, level]);
  await page.waitForTimeout(wait);
};
const shot = (name) => page.screenshot({ path: path.join(OUT, `gallinas-${name}.jpg`), type: 'jpeg', quality: 90 });
await stage([5.8, 42.5], [9.4, 44.2], 0, 3500);
await shot('seco');
await stage([5.8, 42.5], [9.4, 44.2], 1, 9000);
await shot('taller');
await stage([15.4, 29.8], [18.2, 28.6], 1, 7000);
await shot('granero');
await stage([10.6, 26], [13.1, 22.5], 1, 4000);
await shot('cobertizo');

// un golpe de verdad con un mando simulado
const felt = await page.evaluate(async () => {
  const out = [];
  const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: async (kind, e) => { out.push(e); } } };
  navigator.getGamepads = () => [pad];
  const g = window.__game;
  const { sim } = g.session;
  g.player.respawn(60, 60);
  g.player.facing = g.input.yaw = 0;
  sim.enemies = [];
  const e = sim.addEnemy('crab', g.player.pos.x, g.player.pos.z - 1.3);
  e.move = () => false;
  await new Promise((r) => setTimeout(r, 200));
  pad.buttons[2] = { pressed: true, value: 1 };
  await new Promise((r) => setTimeout(r, 150));
  pad.buttons[2] = { pressed: false, value: 0 };
  await new Promise((r) => setTimeout(r, 700));
  return out;
});
check(felt.length > 0, `el espadazo que acierta hace vibrar el mando ${JSON.stringify(felt[0])}`);
await page.evaluate(() => { window.__game.setState('pause'); window.__game.openOptions(); document.getElementById('opt-rumble').scrollIntoView({ block: 'center' }); });
check(await page.evaluate(() => document.getElementById('opt-rumble').checked), 'la opción sale marcada');
await page.waitForTimeout(400);
await shot('opcion');
await page.click('#opt-rumble');
check(await page.evaluate(() => JSON.parse(localStorage.getItem('tavi-ajustes')).rumble === false), 'y al quitarla queda guardada');
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
