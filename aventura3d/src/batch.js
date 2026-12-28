// Junta muchas piezas sencillas en pocas mallas: una por material. Una casa con sus muebles son más de
// cien cajas; dibujadas de una en una costarían cien veces más que juntas.
//
//   const b = new Batch(paint);
//   b.at(x, y, z, giro);            // a partir de aquí, las piezas se colocan respecto a ese punto
//   b.box(ancho, alto, fondo, material, x, y, z, [rx, ry, rz]);
//   scene.add(b.build());
//
// El material puede ser un color ('#7a5236'): todas las piezas de color van en una sola malla. También puede ser un
// tinte (tinted): la misma foto con otro color y otro tamaño. Todos los tintes de una foto van en una sola malla.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldBoxUVs } from './assets.js';

const color = new THREE.Color();
const local = new THREE.Object3D();

// Capa de lo que solo da sombra: la cámara no la dibuja y el sol sí (detail-budget.js)
export const SHADOW_LAYER = 1;

// base: material con vertexColors y la foto sin repetir · meters: lo que mide la foto en la pared
export const tinted = (base, meters, c = '#ffffff') => ({ base, scale: 1 / meters, color: new THREE.Color(c) });

// ¿Da la misma sombra que cualquier otra pieza? Las de dos caras y las caladas necesitan la suya
const plainShadow = (mat) => mat.side === THREE.FrontSide && !(mat.alphaTest > 0);

export class Batch {
  constructor(paint) {
    this.paint = paint; // material con vertexColors para las piezas de color liso
    this.parts = new Map();
    this.solid = [];   // piezas de las que aún no se ha hecho la sombra
    this.casters = [];
    this.base = new THREE.Matrix4();
  }

  at(x, y, z, turn = 0) {
    this.base.makeRotationY(turn).setPosition(x, y, z);
    return this;
  }

  add(geo, mat, x = 0, y = 0, z = 0, rot = null, scale = null) {
    const tint = mat.base ? mat : null;
    const painted = typeof mat === 'string';
    const g = new THREE.BufferGeometry();
    const n = geo.attributes.position.count;
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]);
    if (tint) {
      const uv = geo.attributes.uv.clone();
      for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * tint.scale, uv.getY(i) * tint.scale);
      g.setAttribute('uv', uv);
    }
    if (painted || tint) {
      color.set(tint ? tint.color : mat);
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
    const key = tint ? tint.base : painted ? this.paint : mat;
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    if (plainShadow(key)) this.solid.push(g);
    return this;
  }

  box(w, h, d, mat, x, y, z, rot) { return this.add(worldBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d), mat, x, y, z, rot); }
  cyl(top, bottom, h, mat, x, y, z, rot, seg = 10) { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), mat, x, y, z, rot); }
  ball(r, mat, x, y, z, scale) { return this.add(new THREE.SphereGeometry(r, 9, 7), mat, x, y, z, null, scale); }

  // La sombra de lo añadido desde la última vez, en una sola malla: para la sombra el material da igual, y así una casa
  // pide un dibujo y no siete. Cada casa hace la suya para que el sol se salte las que quedan fuera.
  castApart() {
    if (!this.solid.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(this.solid.map((g) => new THREE.BufferGeometry().setAttribute('position', g.attributes.position).setIndex(g.index))), this.paint);
    mesh.castShadow = true;
    mesh.layers.set(SHADOW_LAYER);
    this.casters.push(mesh);
    this.solid = [];
  }

  // shadow: true, cada malla da la suya; 'aparte', una sola para todas (castApart); false, ninguna
  build({ shadow = true } = {}) {
    const group = new THREE.Group();
    const apart = shadow === 'aparte';
    if (apart) this.castApart();
    if (this.casters.length) group.add(...this.casters);
    this.casters = [];
    this.solid = [];
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = apart ? !plainShadow(mat) : shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}
