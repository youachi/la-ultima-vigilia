// La onda de los golpes en el suelo: ¿duele cuando el anillo dibujado llega a los pies?
// Uso: INVISIBLE=1 node tests/navegador/onda.mjs   Foto: tests/salida/onda.jpg
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 960, height: 600, uncapped: false });
await page.click('#btn-new');
await page.waitForTimeout(800);
let bad = 0;
for (const away of [2, 3.5, 4.7, null]) { // null: solo la foto, con la onda a medio camino
  const r = await page.evaluate((away) => new Promise((resolve) => {
    const g = window.__game;
    const { sim } = g.session;
    const p = g.player;
    sim.hours = 11;
    sim.enemies.length = 0;
    sim.spawns = [];
    const [x, z] = [372, -20]; // claro del Enlosador: llano y sin árboles
    p.respawn(x, z);
    p.hp = p.maxHp;
    p.invuln = p.calm = 0;
    g.input.yaw = 0;
    g.input.pitch = -0.35;
    g.cameraRig.smooth = null;
    const e = sim.addEnemy('enlosador', x, z - (away ?? 4.7));
    e.facing = Math.PI;
    e.setMode('windup');
    const t0 = performance.now();
    const look = () => {
      const ring = g.effects.rings.find((q) => q.steady && q.mesh.visible);
      const reach = ring?.mesh.scale.x ?? 0;
      if (away === null && reach > 2.6) { g.effects.update = () => {}; g.session.update = () => {}; resolve({}); return; }
      if (away !== null && p.hp < p.maxHp) { resolve({ reach, dist: Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) }); return; }
      if (performance.now() - t0 > 5000) resolve({ late: true }); else requestAnimationFrame(look);
    };
    look();
  }), away);
  if (away === null) { await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT, 'onda.jpg'), type: 'jpeg', quality: 88 }); if (r.late) bad++; continue; }
  const ok = !r.late && Math.abs(r.reach - r.dist) < 0.7; // dos fotogramas de margen
  if (!ok) bad++;
  console.log(`a ${away} m: ${r.late ? 'no golpea' : `duele con el anillo a ${r.reach.toFixed(2)} m y el jugador a ${r.dist.toFixed(2)}`} ${ok ? 'bien' : 'MAL'}`);
}
console.log('errores', JSON.stringify(errors));
await close();
process.exit(bad || errors.length ? 1 : 0);
