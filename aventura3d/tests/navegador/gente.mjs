// Retrato de cada habitante de la aldea: de frente, de lado y de espaldas.
//   node tests/navegador/gente.mjs

import path from 'node:path';
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ uncapped: false, width: 480, height: 640 });
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.session.sim.hours = 10.5;
  g.session.sim.hurtPlayer = () => false;
  g.player.respawn(4, 34);
  document.getElementById('hud').style.opacity = 0;
  // cada uno se queda quieto, al sol, en medio de la plaza
  for (const n of g.npcs) n.update = () => {};
});
const shots = [];
for (const id of ['ilen', 'mirta', 'odon', 'nilo', 'brisa']) {
  for (const turn of [0, 1.5, 3.1]) {
    await page.evaluate(([i, a]) => {
      const g = window.__game;
      for (const q of g.npcs) if (q.pos.x === 5 && q.pos.z === 31 && q.id !== i) q.pos.x = 90;
      const n = g.npcs.find((q) => q.id === i);
      n.pos.x = 5; n.pos.z = 31; n.pos.y = g.world.phys.standAt(5, 31); n.facing = Math.PI + 0.3 + a;
      const k = n.def?.look?.scale ?? 1;
      const c = g.camera;
      g.cameraRig.update = () => { c.position.set(5, n.pos.y + 1.1 * k + 0.1, 31 + 2.5 * k); c.lookAt(5, n.pos.y + 0.92 * k, 31); };
    }, [id, turn]);
    await page.waitForTimeout(350);
    shots.push(await page.screenshot({ type: 'jpeg', quality: 88 }));
  }
}
const small = await Promise.all(shots.map((s) => sharp(s).resize(240, 320).toBuffer()));
const sheet = await sharp({ create: { width: 240 * 8, height: 640, channels: 3, background: '#111' } })
  .composite(small.map((input, i) => ({ input, left: (i % 8) * 240, top: Math.floor(i / 8) * 320 }))).jpeg({ quality: 90 }).toBuffer();
writeFileSync(path.join(OUT, 'gente.jpg'), sheet);
console.log('errores', errors.length, errors.slice(0, 3));
await close();
process.exit(errors.length ? 1 : 0);