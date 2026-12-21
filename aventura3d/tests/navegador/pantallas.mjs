// Hace una captura de cada pantalla del juego (menús, mapa, cripta, jefe, final) en un navegador real.
//   node tests/navegador/pantallas.mjs [prefijo]
// Las capturas quedan en tests/salida/.

import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const prefix = process.argv[2] ?? 'pantalla';
const { page, errors, close, loadMs } = await openGame({ uncapped: false, width: 1600, height: 900 });
console.log('carga', loadMs, 'ms');
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await page.screenshot({ path: path.join(OUT, `${prefix}-${name}.jpg`), type: 'jpeg', quality: 82 }); console.log(name, await page.evaluate(() => window.__game.state)); };

await wait(800);
await shot('titulo');
await page.click('#btn-options');
await wait(300);
await shot('opciones');
await page.click('#btn-options-back');
await page.click('#btn-online');
await wait(300);
await shot('online');
await page.fill('#online-name', 'Prueba');
await page.click('#btn-create');
await page.waitForFunction(() => window.__game.state === 'lobby');
await wait(300);
await shot('sala');
await page.click('#btn-lobby-leave');
await page.waitForFunction(() => window.__game.state !== 'lobby');
await page.evaluate(() => window.__game.setState('title'));

// En solitario, con todo lo necesario para ver cada sitio
await page.click('#btn-new');
await wait(1500);
await shot('juego');
await page.keyboard.press('m');
await wait(900);
await shot('mapa');
await page.keyboard.press('m');
await page.keyboard.press('p');
await wait(300);
await shot('pausa');
await page.evaluate(() => { const g = window.__game; g.setState('play'); g.session.sim.hurtPlayer = () => false; });

const go = async (x, z, yaw, pitch, ms = 1300) => {
  await page.evaluate(([px, pz, y, p]) => {
    const g = window.__game;
    if (g.state !== 'play') g.setState('play');
    g.player.respawn(px, pz);
    g.input.yaw = (y * Math.PI) / 180;
    g.input.pitch = p;
    g.player.facing = g.input.yaw;
    g.cameraRig.smooth = null;
    g.session.sim.talked.add('ilen');
  }, [x, z, yaw, pitch]);
  await wait(ms);
};
await go(-10, -64, 0, -0.15);
await shot('entrada-cripta');
await page.evaluate(() => { for (const f of ['arco', 'bombas', 'llave', 'abierta:cerradura', 'abierta:bloques', 'abierta:ojo', 'abierta:llamas']) window.__game.session.sim.setFlag(f); });
for (const [name, x, z, yaw, pitch] of [
  ['cripta-pilares', 2000, 3, 0, -0.15], ['cripta-nido', 1985, -20, 90, -0.2], ['cripta-bloques', 2012, -12, -60, -0.35],
  ['cripta-ojo', 2020, -43, 90, -0.05], ['cripta-llamas', 2004, -35, 0, -0.3],
]) { await go(x, z, yaw, pitch); await shot(name); }
await page.keyboard.press('m');
await wait(700);
await shot('mapa-cripta');
await page.keyboard.press('m');

// apuntar con el arco
await go(2018, -43, 90, 0.02);
await page.evaluate(() => { window.__game.session.selectItem(0); window.__game.input.down?.add?.('use'); });
await page.mouse.move(800, 450);
await page.keyboard.down('f');
await wait(700);
await shot('apuntar');
await page.keyboard.up('f');

// el jefe, en sus tres fases
await go(2000, -57, 0, -0.12, 3000);
await shot('jefe-1');
for (const phase of [2, 3]) {
  await page.evaluate((f) => { const b = window.__game.enemies.find((e) => e.type === 'boss'); b.phase = f; b.hp = b.maxHp * (f === 2 ? 0.6 : 0.3); b.setMode('roar'); }, phase);
  await wait(3300);
  await shot(`jefe-${phase}`);
}
// el final
await page.evaluate(() => { const s = window.__game.session.sim; s.setFlag('luz'); s.hours = 20.5; });
await go(60, 94, 0, 0);
await page.evaluate(() => window.__game.session.sim.lightTower?.(window.__game.player) ?? window.__game.startEnding());
await wait(400);
await page.evaluate(() => { window.__game.session.sim.setFlag('faro'); });
await wait(9500);
await shot('final');

console.log('errores', errors.length);
for (const e of new Set(errors)) console.log('  ', e);
await close();
process.exit(errors.length ? 1 : 0);
