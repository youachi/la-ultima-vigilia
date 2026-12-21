// Fotos de cerca: personajes en varias posturas, enemigos, agua, hierba y la guarida del jefe.
//   node tests/navegador/detalle.mjs [prefijo]

import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const prefix = process.argv[2] ?? 'detalle';
const { page, errors, close } = await openGame({ uncapped: false, width: 1280, height: 720 });
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await page.screenshot({ path: path.join(OUT, `${prefix}-${name}.jpg`), type: 'jpeg', quality: 85 }); };
await page.keyboard.press('Enter');
await wait(600);
await page.evaluate(() => {
  const s = window.__game.session.sim;
  s.hurtPlayer = () => false;
  s.hours = 10.5;
  document.getElementById('hud').style.opacity = 0;
  // cámara libre: mira a un punto desde un lado
  window.view = (x, y, z, tx, ty, tz) => { window.__game.cameraRig.update = () => { const c = window.__game.camera; c.position.set(x, y, z); c.lookAt(tx, ty, tz); }; };
});

// los ocho aspectos en fila
await page.evaluate(() => {
  const g = window.__game;
  const { sim } = g.session;
  g.player.respawn(-9, 38);
  for (let i = 1; i < 8; i++) { const p = sim.addPlayer({ name: `P${i}`, look: i }); p.respawn(-9 + i * 1.15, 38); p.facing = Math.PI; }
  g.player.facing = Math.PI;
  const y = g.player.pos.y;
  window.view(-5, y + 1.5, 43.6, -5, y + 0.95, 38);
});
await wait(1500);
await shot('aspectos');
await page.evaluate(() => { const y = window.__game.player.pos.y; window.view(-8.2, y + 1.45, 40.1, -8.5, y + 1.1, 38); });
await wait(300);
await shot('cerca');
await page.evaluate(() => { for (const p of window.__game.session.players.values()) p.facing = 0; });
await wait(300);
await shot('espalda');

// posturas: se congela cada una
const pose = async (name, js) => { await page.evaluate(js); await wait(350); await shot(name); };
await page.evaluate(() => { const g = window.__game; const { sim } = g.session; for (const id of [...sim.players.keys()]) if (id !== g.player.id) sim.removePlayer(id); g.player.facing = -Math.PI / 2; const { x, y, z } = g.player.pos; window.view(x, y + 1.3, z + 3.4, x, y + 0.9, z); const step = sim.step; window.freeze = (f) => { sim.step = () => { f(g.player); }; }; window.thaw = () => { sim.step = step; }; });
await pose('voltereta', () => window.freeze((p) => { p.rollT = 0.22; }));
await pose('apuntar', () => window.freeze((p) => { p.rollT = -1; p.aiming = true; }));
await pose('empujar', () => window.freeze((p) => { p.aiming = false; p.pushT = 0.3; }));
await page.evaluate(() => { window.freeze((p) => { p.pushT = 0; }); window.thaw(); });

// agua: orilla del lago y mar abierto
const look = async (name, x, z, tx, tz, h, ty = 0, hour = 11) => {
  await page.evaluate(([a, b, c, d, e, f, t]) => { const g = window.__game; g.session.sim.hours = t; g.player.respawn(a, b); window.view(a, e, b, c, f, d); }, [x, z, tx, tz, h, ty, hour]);
  await wait(1800);
  await shot(name);
};
await look('lago', -44, -14, -60, -34, 3.2, -0.5);
await look('mar', 0, 520, 30, 700, 9, 0, 16.8);
await page.evaluate(() => { const g = window.__game; g.player.respawn(20, 60); const y = g.player.pos.y; window.view(20, y + 0.8, 62, 20, y + 0.5, 50); });
await wait(1200);
await shot('hierba');

// un enemigo de cada, de cerca
await page.evaluate(() => {
  const g = window.__game;
  const { sim } = g.session;
  g.player.respawn(60, 60);
  const y = g.player.pos.y;
  ['slime', 'crab', 'spitter'].forEach((type, i) => { const e = sim.addEnemy(type, 58.2 + i * 1.8, 55); e.facing = Math.PI; });
  sim.enemies.forEach((e) => { e.update = () => {}; });
  window.view(60, y + 1.3, 58.4, 60, y + 0.35, 55);
});
await wait(900);
await shot('enemigos');

console.log('errores', errors.length);
for (const e of new Set(errors)) console.log('  ', e);
await close();
process.exit(errors.length ? 1 : 0);
