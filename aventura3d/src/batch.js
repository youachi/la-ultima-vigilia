// Junta muchas piezas sencillas en pocas mallas: una por material. Una casa con sus muebles son más de
// cien cajas; dibujadas de una en una costarían cien veces más que juntas.
//
//   const b = new Batch(paint);
//   b.at(x, y, z, giro);            // a partir de aquí, las piezas se colocan respecto a ese punto
//   b.box(ancho, alto, fondo, material, x, y, z, [rx, ry, rz]);
//   scene.add(b.build());
//
// El material puede ser un color ('#7a5236'): todas las piezas de color van en una sola malla.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldBoxUVs } from './assets.js';

const color = new THREE.Color();
const local = new THREE.Object3D();

export class Batch {
  constructor(paint) {
    this.paint = paint; // material con vertexColors para las piezas de color liso
    this.parts = new Map();
    this.base = new THREE.Matrix4();
  }

  at(x, y, z, turn = 0) {
    this.base.makeRotationY(turn).setPosition(x, y, z);
    return this;
  }

  add(geo, mat, x = 0, y = 0, z = 0, rot = null, scale = null) {
    const painted = typeof mat === 'string';
    const g = new THREE.BufferGeometry();
    const n = geo.attributes.position.count;
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]);
    if (painted) {
      color.set(mat);
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    g.setIndex(geo.index ?? Array.from({ length: n }, (_, i) => i));
    local.position.set(x, y, z);
    local.rotation.set(...(rot ?? [0, 0, 0]));
    local.scale.set(...(scale ?? [1, 1, 1]));
    local.updateMatrix();
    g.applyMatrix4(local.matrix.premultiply(this.base));
    const key = painted ? this.paint : mat;
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    return this;
  }

  box(w, h, d, mat, x, y, z, rot) { return this.add(worldBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d), mat, x, y, z, rot); }
  cyl(top, bottom, h, mat, x, y, z, rot, seg = 10) { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), mat, x, y, z, rot); }
  ball(r, mat, x, y, z, scale) { return this.add(new THREE.SphereGeometry(r, 9, 7), mat, x, y, z, null, scale); }

  build({ shadow = true } = {}) {
    const group = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}
