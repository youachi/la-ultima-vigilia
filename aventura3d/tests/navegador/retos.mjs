// Fotos de los cuatro retos de la isla (de día, de noche y de cerca), con el marcador y el mapa,
// y cuánto tarda en dibujarse cada sitio.
//   node tests/navegador/retos.mjs [prefijo]

import path from 'node:path';
import { openGame, measure, OUT } from './comun.mjs';

const prefix = process.argv[2] ?? 'retos';
const { page, errors, close } = await openGame({ uncapped: true });
await page.evaluate(() => localStorage.setItem('tavi-calidad', 'alta'));
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(600);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: path.join(OUT, `${prefix}-${name}.jpg`), type: 'jpeg', quality: 85 });

// nombre, x, z, giro (grados), inclinación, hora de día
const PLACES = [
  ['templo', 400, -44, 0, -0.16, 11], ['torre', 108, 246, 215, -0.02, 11],
  ['circulo', -260, 222.5, 0, -0.16, 15], ['lago', 230, 158.5, 0, -0.2, 11],
];
for (const [name, x, z, yaw, pitch, day] of PLACES) {
  for (const [when, hour] of [['dia', day], ['noche', 22.5]]) {
    await page.evaluate(([px, pz, y, pt, h]) => {
      const g = window.__game;
      g.session.sim.hours = h;
      g.session.sim.hurtPlayer = () => false;
      if (g.state !== 'play') g.setState('play');
      g.player.respawn(px, pz);
      g.input.yaw = (y * Math.PI) / 180;
      g.input.pitch = pt;
      g.player.facing = g.input.yaw;
      g.cameraRig.smooth = null;
    }, [x, z, yaw, pitch, hour]);
    await wait(2200);
    await shot(`${name}-${when}`);
    if (when === 'dia') console.log(name, JSON.stringify(await measure(page, 3)), await page.evaluate(() => { const r = window.__renderer.info.render; return `${r.calls} llamadas, ${Math.round(r.triangles / 1000)} mil triángulos`; }));
  }
}

// de cerca, con cámara libre
await page.evaluate(() => {
  const g = window.__game;
  g.session.sim.hours = 11;
  document.getElementById('hud').style.opacity = 0;
  const follow = g.cameraRig.update;
  window.view = (x, y, z, tx, ty, tz) => { g.cameraRig.update = () => { g.camera.position.set(x, y, z); g.camera.lookAt(tx, ty, tz); }; };
  window.unview = () => { g.cameraRig.update = follow; };
});
// los cuatro enemigos nuevos, quietos en la aldea
await page.evaluate(() => {
  const g = window.__game;
  const { sim } = g.session;
  g.player.respawn(24, 40);
  const y = g.player.pos.y;
  sim.spawns = [];
  const pick = ['vilano', 'rodapiedra', 'candelilla', 'carpa'].map((t) => sim.enemies.find((e) => e.type === t));
  sim.enemies = pick;
  pick.forEach((e, i) => {
    Object.assign(e.pos, { x: 21 + i * 1.7, y: y + (e.type === 'rodapiedra' ? 0 : 0.5), z: 34 });
    e.facing = Math.PI + 0.5;
    e.mode = e.type === 'rodapiedra' ? 'idle' : e.mode;
    e.update = () => {};
  });
  window.view(23.5, y + 1.5, 39.2, 23.5, y + 0.8, 34);
});
await wait(900);
await shot('enemigos');
await page.evaluate(() => { for (const e of window.__game.session.sim.enemies) e.mode = { vilano: 'charge', rodapiedra: 'dazed', candelilla: 'windup', carpa: 'charge' }[e.type]; });
await wait(700);
await shot('enemigos-atacando');
// campana, losas, runas y nenúfar de cerca
const close1 = async (name, px, pz, cam, look) => {
  await page.evaluate(([x, z, c, l]) => { const g = window.__game; g.player.respawn(x, z); const y = g.player.pos.y; window.view(c[0], y + c[1], c[2], l[0], y + l[1], l[2]); }, [px, pz, cam, look]);
  await wait(1500);
  await shot(name);
};
await page.evaluate(() => { const s = window.__game.session; s.challenges.ringBell(s.sim, 0); s.sim.setFlag('farol:0'); });
await close1('campana', 398, -65, [396.5, 1.8, -63], [400, 1.2, -67.6]);
await close1('losas', 112, 250, [106, 3, 246], [119, 5, 262]);
await close1('runas', -258, 214, [-256, 2.2, 211], [-260, 1.4, 219]);
await close1('nenufares', 230, 158, [226, 3, 155], [226, 0.4, 143]);

// mapa y diario con los tesoros
await page.evaluate(() => {
  const g = window.__game;
  window.unview();
  document.getElementById('hud').style.opacity = 1;
  const { sim } = g.session;
  for (const p of ['templo', 'torre', 'circulo', 'lago']) sim.setFlag(`visto:${p}`);
  for (const f of ['reto:torre', 'cofre:reto-torre', 'catalejo']) sim.setFlag(f);
  g.player.respawn(3, 38);
});
await wait(500);
await page.keyboard.press('KeyM');
await wait(700);
await shot('mapa');
console.log('errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(0);
