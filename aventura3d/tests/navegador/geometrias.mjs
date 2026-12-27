// ¿Se acumulan geometrías en la gráfica? Da varias vueltas iguales por la isla y las cuenta en cada sitio.
// Lo ya visitado se queda cargado, así que la primera vuelta sube; las demás no deben subir. Las que están en la
// gráfica y ya no en la escena son las que se han quedado sin soltar.
//   INVISIBLE=1 node tests/navegador/geometrias.mjs [vueltas]

import { openGame } from './comun.mjs';

const laps = Number(process.argv[2] ?? 4);
const SPOTS = [[3, 38], [-290, 150], [396, -44], [30, 12], [-205, 24], [120, 250], [-20, -55], [60, 100], [1985, -20], [2000, 3],
  [400, -50], [120, 246], [-260, 216], [230, 153.2], [-425, 268], [2000, 160], [2000, 138]];
const { page, errors, close } = await openGame({ quality: 'alta' });
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);

const visit = ([x, z]) => page.evaluate(async ([px, pz]) => {
  const g = window.__game;
  if (g.state !== 'play') throw new Error(`no se está jugando: ${g.state}`);
  g.player.respawn(px, pz);
  const end = performance.now() + 2500;
  while (performance.now() < end) {
    g.player.hp = g.player.maxHp;
    // la cámara da una vuelta entera, para que se vea todo lo de alrededor
    g.input.yaw += 0.06;
    await new Promise(requestAnimationFrame);
  }
  const inScene = new Set();
  g.scene.traverse((o) => { if (o.geometry) inScene.add(o.geometry); });
  const { geometries, textures } = window.__renderer.info.memory;
  return { geometries, textures, inScene: inScene.size };
}, [x, z]);

const totals = [];
for (let lap = 1; lap <= laps; lap++) {
  const seen = [];
  for (const spot of SPOTS) seen.push(await visit(spot));
  const last = seen.at(-1);
  totals.push(last);
  console.log(`vuelta ${lap}: ${last.geometries} geometrías (${last.inScene} en la escena), ${last.textures} texturas · por sitio: ${seen.map((s) => s.geometries).join(' ')}`);
}
for (const e of new Set(errors)) console.log('  ', e);
await close();
const grown = totals.at(-1).geometries - totals[1].geometries;
console.log(`de la 2.ª a la ${laps}.ª vuelta: ${grown >= 0 ? '+' : ''}${grown}`);
process.exit(errors.length || grown > 100 ? 1 : 0);
