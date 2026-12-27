// El terreno en trozos: solo se dibujan los que tiene delante la cámara, y los lejanos con menos
// triángulos. Todos comparten los mismos vértices (uno cada ~2,2 m); cada trozo solo tiene su lista
// de triángulos.
//
// En los trozos sencillos las casillas del borde siguen usando todos los vértices del borde: así
// encajan con el vecino, tenga el detalle que tenga, y no se ven grietas.

import * as THREE from 'three';

const TILE = 40;                 // casillas de lado de cada trozo (~87 m)
const LEVELS = [[0, 1], [170, 2], [420, 4]]; // [a partir de estos metros, un vértice de cada...]

// Cada casilla se parte en dos triángulos por la diagonal que menos sube: sigue la curva de nivel y el
// pie de los acantilados no sale en dientes de sierra. h: altura de cada vértice
function tileIndex(row, x0, z0, step, h) {
  const at = (x, z) => (z0 + z) * row + x0 + x;
  const idx = [];
  for (let z = 0; z < TILE; z += step) {
    for (let x = 0; x < TILE; x += step) {
      const a = at(x, z), b = at(x, z + step), c = at(x + step, z + step), d = at(x + step, z);
      const [w, s, e, n] = [x === 0, z + step === TILE, x + step === TILE, z === 0]; // ¿lado en el borde del trozo?
      if (step === 1 || !(w || s || e || n)) {
        if (Math.abs(h(a) - h(c)) < Math.abs(h(b) - h(d))) idx.push(a, b, c, a, c, d);
        else idx.push(a, b, d, b, c, d);
        continue;
      }
      // casilla del borde: abanico desde su centro, con todos los vértices de los lados que tocan el borde
      const ring = [];
      const side = (edge, from, dx, dz) => { for (let k = 0; k < (edge ? step : 1); k++) ring.push(at(from[0] + dx * k, from[1] + dz * k)); };
      side(w, [x, z], 0, 1);
      side(s, [x, z + step], 1, 0);
      side(e, [x + step, z + step], 0, -1);
      side(n, [x + step, z], -1, 0);
      const mid = at(x + step / 2, z + step / 2);
      ring.forEach((v, i) => idx.push(mid, v, ring[(i + 1) % ring.length]));
    }
  }
  return new THREE.BufferAttribute(new Uint32Array(idx), 1);
}

// geo: malla cuadrada de segments x segments casillas, ya con sus alturas
export function createTerrainTiles(parent, geo, material, segments) {
  const row = segments + 1;
  const tiles = [];
  const v = new THREE.Vector3();
  const h = (i) => geo.attributes.position.getY(i);
  for (let z = 0; z < segments; z += TILE) {
    for (let x = 0; x < segments; x += TILE) {
      const box = new THREE.Box3();
      for (let j = 0; j <= TILE; j++) for (let i = 0; i <= TILE; i++) box.expandByPoint(v.fromBufferAttribute(geo.attributes.position, (z + j) * row + x + i));
      const levels = LEVELS.map(([, step]) => {
        const g = new THREE.BufferGeometry();
        for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
        g.setIndex(tileIndex(row, x, z, step, h));
        g.boundingBox = box;
        g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        return g;
      });
      const mesh = new THREE.Mesh(levels[0], material);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      tiles.push({ mesh, box, levels });
    }
  }
  return {
    tiles,
    update(camera) {
      const { x, z } = camera.position;
      for (const { mesh, box, levels } of tiles) {
        const d = Math.hypot(Math.max(box.min.x - x, 0, x - box.max.x), Math.max(box.min.z - z, 0, z - box.max.z));
        let k = 0;
        while (k + 1 < LEVELS.length && d > LEVELS[k + 1][0]) k++;
        mesh.geometry = levels[k];
      }
    },
  };
}
