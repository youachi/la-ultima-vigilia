// Los animales de la isla (src/sim/wildlife.js): una foto de cada especie de cerca y otra de cada postura. Fotos en tests/salida.
//   INVISIBLE=1 node tests/navegador/animales.mjs
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1500, height: 900 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  if (g.state !== 'play') g.setState('play');
  const { sim } = g.session;
  sim.hurtPlayer = () => false; sim.timeSpeed = 0; sim.hours = 11; g.cheats.clear = true;
  document.querySelectorAll('body > *:not(#game)').forEach((e) => { e.style.visibility = 'hidden'; });
  sim.wildlife.step = () => {}; // quietos: los colocamos nosotros
  const { draw } = g;
  g.draw = function (...a) { draw.apply(g, a); const s = window.__shot; if (!s) return; const { camera } = g; camera.position.set(...s.pos); camera.lookAt(...s.at); camera.updateMatrixWorld(); g.focus = camera.position; };
});
// types: qué se enseña, en fila. mode y speed: en qué postura
const pose = async (name, types, step, mode, speed = 0, back = 4, turn = 1.25) => {
  await page.evaluate(([types, step, mode, speed, back, turn]) => {
    const g = window.__game;
    const { sim } = g.session;
    const [cx, cz] = [0, 192];
    g.player.respawn(cx, cz + 14);
    const y = (x, z) => sim.phys.groundAt(x, z, -99);
    sim.wildlife.list.forEach((a) => { a.shown = false; });
    const used = new Set();
    types.forEach((type, i) => {
      const a = sim.wildlife.list.find((q) => q.type === type && !used.has(q));
      used.add(a);
      const x = cx + (i - (types.length - 1) / 2) * step;
      Object.assign(a.pos, { x, y: y(x, cz), z: cz });
      Object.assign(a, { shown: true, goneT: 0, facing: turn + i * 0.15, mode, speed: 0 });
      const far = speed; a.speed = far;
    });
    window.__shot = { pos: [cx, y(cx, cz + back) + back * 0.35, cz + back], at: [cx, y(cx, cz) + 0.35, cz] };
  }, [types, step, mode, speed, back, turn]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: path.join(OUT, `animales-${name}.jpg`), type: 'jpeg', quality: 90 });
};
await pose('grandes', ['ciervo', 'vaca', 'jabali', 'oveja', 'cerdo'], 1.9, 'alerta', 0, 5.5);
await pose('chicos', ['conejo', 'zorro', 'pato', 'gallina', 'perro', 'gato'], 0.8, 'alerta', 0, 2.6);
await pose('comiendo', ['ciervo', 'vaca', 'jabali', 'oveja', 'cerdo'], 1.9, 'pasta', 0, 5.5, -1.1);
await pose('corriendo', ['ciervo', 'jabali', 'zorro', 'conejo', 'pato'], 1.8, 'huye', 0.0001, 5);
await pose('echados', ['ciervo', 'vaca', 'oveja', 'gallina', 'perro'], 1.8, 'echado', 0, 5);
await pose('muertos', ['ciervo', 'jabali', 'conejo', 'gallina'], 1.6, 'cae', 0, 4.5);
console.log('errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(errors.length ? 1 : 0);
