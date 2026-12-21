// Seis lugares de la isla, de día y de noche, para comparar el aspecto entre versiones.
//   node tests/navegador/seis-lugares.mjs [prefijo]
// Funciona también con la versión antigua (sin sesiones): por eso pregunta cómo se cambia la hora.

import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const prefix = process.argv[2] ?? 'despues';
// nombre, x, z, giro de cámara (grados), inclinación, hora de día
const PLACES = [
  ['aldea', 3, 38, 20, -0.22, 10],
  ['bosque', -290, 150, 60, -0.12, 11],
  ['meseta', 396, -44, 20, -0.2, 14],
  ['rio', -205, 24, 10, -0.2, 12],
  ['costa', 0, 520, 180, -0.12, 11],
  ['ruinas', -10, -58, 0, -0.2, 10],
];

const { page, errors, close } = await openGame({ uncapped: false });
await page.evaluate(() => localStorage.setItem('tavi-calidad', 'alta'));
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(500);

for (const [name, x, z, yaw, pitch, day] of PLACES) {
  for (const [when, hour] of [['dia', day], ['noche', 22.5]]) {
    await page.evaluate(([px, pz, y, pt, h]) => {
      const g = window.__game;
      if (g.session) {
        g.session.sim.hours = h;
        g.session.sim.hurtPlayer = () => false;
        if (g.state !== 'play') g.setState('play');
      } else window.__world.sky.setHours(h);
      g.player.respawn(px, pz);
      g.input.yaw = (y * Math.PI) / 180;
      g.input.pitch = pt;
      g.player.facing = g.input.yaw;
      g.cameraRig.smooth = null;
    }, [x, z, yaw, pitch, hour]);
    await page.waitForTimeout(2800);
    await page.screenshot({ path: path.join(OUT, `${prefix}-${name}-${when}.jpg`), type: 'jpeg', quality: 84 });
  }
}
console.log('listo · errores', [...new Set(errors)]);
await close();
process.exit(0);
