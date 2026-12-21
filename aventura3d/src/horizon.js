// Islas lejanas en el horizonte: siluetas montañosas a 2-5 km, más allá del mar. No se puede
// llegar a ellas; están para que el paisaje se sienta enorme. La bruma las tiñe de azul.

import * as THREE from 'three';
import { fbm } from './sim/terrain.js';

const ISLANDS = [
  { angle: 0.4, dist: 3200, width: 1600, height: 260 },
  { angle: 1.5, dist: 4200, width: 2400, height: 420 },
  { angle: 2.6, dist: 2600, width: 900, height: 140 },
  { angle: 3.4, dist: 3800, width: 2000, height: 330 },
  { angle: 4.6, dist: 3000, width: 1300, height: 200 },
  { angle: 5.5, dist: 4600, width: 2600, height: 520 },
];

export function addHorizon(scene) {
  const material = new THREE.MeshStandardMaterial({ color: '#5f7a5a', roughness: 1, flatShading: false });
  for (const isl of ISLANDS) {
    const geo = new THREE.PlaneGeometry(isl.width, isl.width * 0.55, 80, 44);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // forma de isla: alta en el centro, hundida en los bordes, con crestas
      const r = Math.hypot(x / (isl.width * 0.5), z / (isl.width * 0.27));
      const mask = Math.max(0, 1 - r * r);
      const ridges = 0.6 + 0.6 * (1 - Math.abs(fbm(x / 260 + isl.angle * 10, z / 260)));
      pos.setY(i, mask * isl.height * ridges - 30);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(Math.cos(isl.angle) * isl.dist, 0, Math.sin(isl.angle) * isl.dist);
    mesh.rotation.y = -isl.angle + Math.PI / 2;
    scene.add(mesh);
  }
}
