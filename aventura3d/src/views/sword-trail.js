// Estela de la espada: una cinta de luz que une por dónde ha pasado la hoja en la última décima de
// segundo. Se guarda dónde estaban la base y la punta en cada fotograma y se redondea la curva entre
// medias, para que no se vean esquinas aunque el ordenador vaya a 60 fotogramas.

import * as THREE from 'three';

const LIFE = 0.13;      // segundos que tarda en borrarse
const MAX = 14;         // posiciones guardadas
const STEPS = 4;        // trozos entre dos posiciones
const NORMAL = new THREE.Color('#cfe3ff');
const HEAVY = new THREE.Color('#ffe0a6');
const COUNTER = new THREE.Color('#ffb84a');

const curve = (a, b, c, d, t, out) => { // Catmull-Rom: pasa por b y c, redondeando con a y d
  const t2 = t * t;
  const t3 = t2 * t;
  for (const k of ['x', 'y', 'z']) out[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
  return out;
};

export class SwordTrail {
  constructor(scene) {
    const n = ((MAX - 1) * STEPS + 1) * 2;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < n / 2 - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    this.geo.setIndex(index);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.mesh.material.userData.atmo = true; // brilla sola: sin bruma (atmosphere.js) ni otro programa que preparar
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.marks = [];
    this.v = new THREE.Vector3();
  }

  // sword: la espada; on: ¿está cortando?; kind: 'normal' | 'heavy' | 'counter'
  update(dt, sword, on, kind = 'normal') {
    for (const m of this.marks) m.age += dt;
    while (this.marks.length && this.marks[0].age > LIFE) this.marks.shift();
    if (on && sword) {
      sword.updateWorldMatrix(true, false);
      this.marks.push({
        low: sword.localToWorld(new THREE.Vector3(0, 0.3, 0)), tip: sword.localToWorld(new THREE.Vector3(0, 0.9, 0)),
        age: 0, color: { normal: NORMAL, heavy: HEAVY, counter: COUNTER }[kind], power: kind === 'normal' ? 0.55 : 0.95,
      });
      if (this.marks.length > MAX) this.marks.shift();
    }
    const { marks } = this;
    this.mesh.visible = marks.length > 1;
    if (!this.mesh.visible) return;
    const pos = this.geo.attributes.position;
    const col = this.geo.attributes.color;
    let i = 0;
    for (let k = 0; k < marks.length - 1; k++) {
      const [a, b, c, d] = [marks[Math.max(0, k - 1)], marks[k], marks[k + 1], marks[Math.min(marks.length - 1, k + 2)]];
      for (let s = 0; s < STEPS + (k === marks.length - 2 ? 1 : 0); s++) {
        const t = s / STEPS;
        const fade = Math.max(0, 1 - (b.age + (c.age - b.age) * t) / LIFE);
        for (const end of ['low', 'tip']) {
          curve(a[end], b[end], c[end], d[end], t, this.v);
          pos.setXYZ(i, this.v.x, this.v.y, this.v.z);
          col.setXYZW(i, c.color.r, c.color.g, c.color.b, fade * fade * c.power * (end === 'tip' ? 1 : 0.05));
          i++;
        }
      }
    }
    this.geo.setDrawRange(0, Math.max(0, i / 2 - 1) * 6);
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  remove() {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mesh.material.dispose();
  }
}
