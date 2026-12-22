// El cofre: lo usan la cripta y los retos de la isla. Mira hacia -Z (gíralo con rotation.y).

import * as THREE from 'three';
import { worldBoxUVs } from '../assets.js';

export function createChest(wood, brass) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  add(worldBoxUVs(new THREE.BoxGeometry(0.95, 0.5, 0.65), 0.95, 0.5, 0.65), wood, 0, 0.25, 0);
  for (const x of [-0.42, 0.42]) add(new THREE.BoxGeometry(0.08, 0.53, 0.69), brass, x, 0.26, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.5, 0.32);
  const top = add(new THREE.CylinderGeometry(0.33, 0.33, 0.95, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).rotateX(-Math.PI / 2), wood, 0, 0, -0.32, lid);
  top.scale.y = 0.75;
  add(new THREE.BoxGeometry(0.16, 0.2, 0.06), brass, 0, 0, -0.66, lid);
  g.add(lid);
  let open = 0;
  return {
    g,
    // abre o cierra la tapa poco a poco
    update(dt, isOpen) {
      open += ((isOpen ? 1.9 : 0) - open) * (1 - Math.exp(-dt * 6));
      lid.rotation.x = open;
    },
  };
}
