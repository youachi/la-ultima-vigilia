// "Fotografías" del terreno en texturas que la tarjeta gráfica puede leer muy rápido:
//   - heightTex: altura del suelo en cada punto (para el agua, la hierba y las sombras)
//   - groundTex: qué crece en cada punto:
//       R = densidad de hierba, G = flores, B = sequedad (hierba amarilla), A = metros al camino más cercano (hasta PATH_FAR)
// Se calculan una vez al cargar.

import * as THREE from 'three';
import { DataUtils } from 'three';
import { WORLD } from './sim/world-data.js';
import { PLACES } from './sim/places-data.js';
import { GARDENS, YARD } from './sim/village-data.js';
import { HAMLETS, LANES, LANE_WIDTH, laneDistance } from './sim/hamlets-data.js';
import { STAND } from './sim/vigil.js';
import { terrainHeight, fbm, roadDistance, riverDistance, smoothstep } from './sim/terrain.js';

export const GRID_WORLD = 1440; // metros que cubren las texturas (centradas en el origen)
const HEIGHT_RES = 1024;
const GROUND_RES = 512;
export const PATH_FAR = 8;

// Amplía "qué crece" al doble de detalle y le pone en A los metros al camino más cercano. Se va camino a camino, tocando solo lo
// que tiene al lado: mirar todos los tramos en cada punto (o en cada píxel, como antes) saldría muy caro
function withPaths(small) {
  const R = HEIGHT_RES;
  const out = new Uint8Array(R * R * 4);
  const at = (x, z, c) => small[(Math.min(GROUND_RES - 1, Math.max(0, z)) * GROUND_RES + Math.min(GROUND_RES - 1, Math.max(0, x))) * 4 + c];
  for (let y = 0; y < R; y++) {
    const gz = (y + 0.5) / 2 - 0.5;
    const z0 = Math.floor(gz);
    const fz = gz - z0;
    for (let x = 0; x < R; x++) {
      const gx = (x + 0.5) / 2 - 0.5;
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const i = (y * R + x) * 4;
      for (let c = 0; c < 3; c++) out[i + c] = (at(x0, z0, c) * (1 - fx) + at(x0 + 1, z0, c) * fx) * (1 - fz) + (at(x0, z0 + 1, c) * (1 - fx) + at(x0 + 1, z0 + 1, c) * fx) * fz;
      out[i + 3] = 255;
    }
  }
  const cell = GRID_WORLD / R;
  const toCell = (m) => Math.min(R - 1, Math.max(0, Math.round((m / GRID_WORLD + 0.5) * R - 0.5)));
  for (const road of [...WORLD.roads, ...LANES]) for (let k = 1; k < road.length; k++) {
    const [[ax, az], [bx, bz]] = [road[k - 1], road[k]];
    const [dx, dz] = [bx - ax, bz - az];
    for (let y = toCell(Math.min(az, bz) - PATH_FAR); y <= toCell(Math.max(az, bz) + PATH_FAR); y++) for (let x = toCell(Math.min(ax, bx) - PATH_FAR); x <= toCell(Math.max(ax, bx) + PATH_FAR); x++) {
      const px = (x + 0.5) * cell - GRID_WORLD / 2 - ax;
      const pz = (y + 0.5) * cell - GRID_WORLD / 2 - az;
      const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz)));
      const i = (y * R + x) * 4 + 3;
      out[i] = Math.min(out[i], (Math.hypot(px - dx * t, pz - dz * t) / PATH_FAR) * 255);
    }
  }
  return out;
}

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

      let forest = 0;
      let grass = 0;
      if (h > 0.9) { // ni en el mar ni en la arena crece nada: no hay más que mirar
        forest = Math.min(1, Math.max(0, (fbm(wx / 60 + 50, wz / 60 + 50) - 0.02) * 5));
        for (const f of WORLD.forests) forest = Math.max(forest, Math.min(1, Math.max(0, (f.r - Math.hypot(wx - f.x, wz - f.z)) / 15)) * 0.9);

        grass = smoothstep(0.9, 1.8, h);                 // nada en la arena ni en el agua
        grass *= 1 - smoothstep(0.5, 0.8, slope);             // ni en las paredes de roca
        grass *= 1 - smoothstep(60, 72, h);                   // ni en la alta montaña
        grass *= 1 - forest * 0.5;                            // menos bajo los árboles
        grass *= 0.65 + 0.35 * (fbm(wx / 35, wz / 35) * 0.5 + 0.5); // claros y matorrales
        const rd = roadDistance(wx, wz, halfRoad + 2);
        grass *= smoothstep(halfRoad, halfRoad + 1.6, rd);    // los caminos, despejados
        const ld = laneDistance(wx, wz, LANE_WIDTH / 2 + 2);
        grass *= smoothstep(LANE_WIDTH / 2, LANE_WIDTH / 2 + 1.4, ld);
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
      }

      const flowers = grass * (1 - forest) * smoothstep(0.15, 0.45, fbm(wx / 45 + 7, wz / 45 - 3));
      const dry = Math.min(1, Math.max(0, 0.35 + fbm(wx / 120 - 20, wz / 120 + 5) * 0.8 + (wz > 200 ? 0.2 : 0) + smoothstep(35, 60, h) * 0.3));

      const i = (gy * GROUND_RES + gx) * 4;
      data[i] = grass * 255;
      data[i + 1] = flowers * 255;
      data[i + 2] = dry * 255;
      data[i + 3] = 255; // el camino se pone después, con más detalle
    }
  }
  const groundTex = new THREE.DataTexture(withPaths(data), HEIGHT_RES, HEIGHT_RES, THREE.RGBAFormat);
  groundTex.minFilter = groundTex.magFilter = THREE.LinearFilter;
  groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  groundTex.needsUpdate = true;

  return { heights, heightRes: HEIGHT_RES, heightTex, groundTex, world: GRID_WORLD };
}
