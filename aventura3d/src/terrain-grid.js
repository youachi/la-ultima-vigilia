// "Fotografías" del terreno en texturas que la tarjeta gráfica puede leer muy rápido:
//   - heightTex: altura del suelo en cada punto (para el agua, la hierba y las sombras)
//   - groundTex: qué crece en cada punto:
//       R = densidad de hierba, G = flores, B = sequedad (hierba amarilla), A = bosque
// Se calculan una vez al cargar.

import * as THREE from 'three';
import { DataUtils } from 'three';
import { WORLD } from './sim/world-data.js';
import { PLACES } from './sim/places-data.js';
import { GARDENS, YARD } from './sim/village-data.js';
import { HAMLETS, LANE_WIDTH, laneDistance } from './sim/hamlets-data.js';
import { STAND } from './sim/vigil.js';
import { terrainHeight, fbm, roadDistance, riverDistance, smoothstep } from './sim/terrain.js';

export const GRID_WORLD = 1440; // metros que cubren las texturas (centradas en el origen)
const HEIGHT_RES = 1024;
const GROUND_RES = 512;

export function buildTerrainGrid() {
  // ---- alturas ----
  const heights = new Float32Array(HEIGHT_RES * HEIGHT_RES);
  const half = new Uint16Array(HEIGHT_RES * HEIGHT_RES);
  for (let y = 0; y < HEIGHT_RES; y++) {
    for (let x = 0; x < HEIGHT_RES; x++) {
      const wx = ((x + 0.5) / HEIGHT_RES - 0.5) * GRID_WORLD;
      const wz = ((y + 0.5) / HEIGHT_RES - 0.5) * GRID_WORLD;
      const h = terrainHeight(wx, wz);
      heights[y * HEIGHT_RES + x] = h;
      half[y * HEIGHT_RES + x] = DataUtils.toHalfFloat(h);
    }
  }
  const heightTex = new THREE.DataTexture(half, HEIGHT_RES, HEIGHT_RES, THREE.RedFormat, THREE.HalfFloatType);
  heightTex.minFilter = heightTex.magFilter = THREE.LinearFilter;
  heightTex.wrapS = heightTex.wrapT = THREE.ClampToEdgeWrapping;
  heightTex.needsUpdate = true;

  // ---- qué crece en cada sitio ----
  const step = HEIGHT_RES / GROUND_RES;
  const cell = GRID_WORLD / GROUND_RES;
  const hAt = (gx, gy) => {
    const ix = Math.min(HEIGHT_RES - 1, Math.max(0, Math.round(gx * step)));
    const iy = Math.min(HEIGHT_RES - 1, Math.max(0, Math.round(gy * step)));
    return heights[iy * HEIGHT_RES + ix];
  };
  const data = new Uint8Array(GROUND_RES * GROUND_RES * 4);
  const halfRoad = WORLD.roadWidth / 2;
  for (let gy = 0; gy < GROUND_RES; gy++) {
    for (let gx = 0; gx < GROUND_RES; gx++) {
      const wx = ((gx + 0.5) / GROUND_RES - 0.5) * GRID_WORLD;
      const wz = ((gy + 0.5) / GROUND_RES - 0.5) * GRID_WORLD;
      const h = hAt(gx, gy);
      const slope = Math.hypot(hAt(gx + 1, gy) - hAt(gx - 1, gy), hAt(gx, gy + 1) - hAt(gx, gy - 1)) / (2 * cell);

      let forest = Math.min(1, Math.max(0, (fbm(wx / 60 + 50, wz / 60 + 50) - 0.02) * 5));
      for (const f of WORLD.forests) forest = Math.max(forest, Math.min(1, Math.max(0, (f.r - Math.hypot(wx - f.x, wz - f.z)) / 15)) * 0.9);

      let grass = smoothstep(0.9, 1.8, h);                 // nada en la arena ni en el agua
      grass *= 1 - smoothstep(0.5, 0.8, slope);             // ni en las paredes de roca
      grass *= 1 - smoothstep(60, 72, h);                   // ni en la alta montaña
      grass *= 1 - forest * 0.5;                            // menos bajo los árboles
      grass *= 0.65 + 0.35 * (fbm(wx / 35, wz / 35) * 0.5 + 0.5); // claros y matorrales
      const rd = roadDistance(wx, wz);
      grass *= smoothstep(halfRoad, halfRoad + 1.6, rd);    // los caminos, despejados
      grass *= smoothstep(LANE_WIDTH / 2, LANE_WIDTH / 2 + 1.4, laneDistance(wx, wz));
      for (const t of HAMLETS) if (Math.abs(wx - t.x) < 9 && Math.abs(wz - t.z) < 9) grass *= 0.15 + 0.85 * smoothstep(4, 9, Math.hypot(wx - t.x, wz - t.z)); // el centro, pisado
      grass *= smoothstep(4, 9, riverDistance(wx, wz));     // el cauce del río, sin hierba
      for (const hs of WORLD.houses) {
        if (Math.abs(wx - hs.x) < hs.w / 2 + 2 && Math.abs(wz - hs.z) < hs.d / 2 + 2) grass = 0;
      }
      for (const g of GARDENS) if (Math.abs(wx - g.x) < g.w / 2 + 1 && Math.abs(wz - g.z) < g.d / 2 + 1) grass *= g.pen ? 0.45 : 0; // en un corral se la han comido casi toda
      for (const p of YARD) if (p.type === 'campfire') grass *= smoothstep(1.6, 3.6, Math.hypot(wx - p.x, wz - p.z)); // alrededor del fuego
      grass *= smoothstep(1.3, 2.6, Math.hypot(wx - STAND.x - 0.5, wz - STAND.z)); // la plaza está pisada donde va el candelero
      if (Math.hypot(wx - 0, wz - 30) < 5) grass *= 0.2;   // la plaza del pozo, pisada
      for (const p of PLACES) { // los lugares: tierra casi desnuda en el centro
        const dx = wx - p.x;
        const dz = wz - p.z;
        if (Math.abs(dx) < 9 && Math.abs(dz) < 9) grass *= 0.12 + 0.88 * smoothstep(3.5, 8, Math.hypot(dx, dz));
      }

      const flowers = grass * (1 - forest) * smoothstep(0.15, 0.45, fbm(wx / 45 + 7, wz / 45 - 3));
      const dry = Math.min(1, Math.max(0, 0.35 + fbm(wx / 120 - 20, wz / 120 + 5) * 0.8 + (wz > 200 ? 0.2 : 0) + smoothstep(35, 60, h) * 0.3));

      const i = (gy * GROUND_RES + gx) * 4;
      data[i] = grass * 255;
      data[i + 1] = flowers * 255;
      data[i + 2] = dry * 255;
      data[i + 3] = forest * 255;
    }
  }
  const groundTex = new THREE.DataTexture(data, GROUND_RES, GROUND_RES, THREE.RGBAFormat);
  groundTex.minFilter = groundTex.magFilter = THREE.LinearFilter;
  groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  groundTex.needsUpdate = true;

  return { heights, heightRes: HEIGHT_RES, heightTex, groundTex, world: GRID_WORLD };
}
