// Junta las piezas de un modelo que nunca se mueven por separado. Un lobo son más de 70 mallas y cada
// una se dibuja varias veces (sombra, luz, efectos): juntas quedan en una docena, con el mismo aspecto.
//
// Las piezas que sí se mueven son las que la vista guarda en "this" (this.head, this.legs...): esas y
// sus materiales no se tocan. Todo lo demás se pega a la pieza móvil de la que cuelga.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Todo lo que una vista guarda, mirando también dentro de listas y objetos sencillos
function keptBy(view) {
  const kept = new Set();
  const look = (v) => {
    if (!v || typeof v !== 'object' || kept.has(v)) return;
    if (v.isObject3D || v.isMaterial || v.isBufferGeometry) kept.add(v);
    else if (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype) { kept.add(v); Object.values(v).forEach(look); }
  };
  Object.values(view).forEach(look);
  return kept;
}

// Dos materiales que nadie guarda y son iguales cuentan como el mismo
function materialKey(m, kept) {
  if (kept.has(m) || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.map || m.normalMap) return m.uuid;
  return [m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.vertexColors, m.side, m.transparent, m.opacity, m.flatShading, m.depthWrite, m.blending].join();
}

export function compact(view) {
  const { root } = view;
  const kept = keptBy(view);
  kept.add(root);
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || kept.has(o) || kept.has(o.geometry) || Array.isArray(o.material)) return;
    if (!o.visible || o.renderOrder || Object.keys(o.userData).length || o.children.length) return;
    let anchor = o.parent;
    while (!kept.has(anchor)) { if (!anchor.visible) return; anchor = anchor.parent; }
    const matrix = anchor.matrixWorld.clone().invert().multiply(o.matrixWorld);
    if (matrix.determinant() < 0) return; // del revés: se queda como está
    if (o.material.vertexColors && !o.geometry.attributes.color) return;
    const key = [anchor.uuid, materialKey(o.material, kept), o.castShadow, o.receiveShadow].join();
    if (!groups.has(key)) groups.set(key, { anchor, items: [] });
    groups.get(key).items.push({ o, matrix });
  });
  for (const { anchor, items } of groups.values()) {
    if (items.length < 2) continue;
    const { material, castShadow, receiveShadow } = items[0].o;
    const parts = items.map(({ o, matrix }) => {
      const src = o.geometry;
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', ...(material.vertexColors ? ['color'] : [])]) g.setAttribute(name, src.attributes[name].clone());
      g.setIndex(src.index ? src.index.clone() : Array.from({ length: src.attributes.position.count }, (_, i) => i));
      return g.applyMatrix4(matrix);
    });
    const merged = new THREE.Mesh(mergeGeometries(parts), material);
    Object.assign(merged, { castShadow, receiveShadow });
    for (const { o } of items) {
      o.removeFromParent();
      o.geometry.dispose();
      if (o.material !== material) o.material.dispose();
    }
    anchor.add(merged);
  }
}
