// El candelero de la plaza y sus velas (sim/vigil.js): tres repisas de hierro bajo un tejadillo, y una vela de más en el suelo.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skipWhenHidden } from './asleep.js';
import { halo, haloTexture } from './sereno-view.js';
import { STAND, CANDLES, EXTRA } from '../sim/vigil.js';
import { terrainHeight } from '../sim/terrain.js';
import { houseAt } from '../sim/village.js';

const FAR = 140;    // más lejos no se dibuja
const REACH = 24;   // a esta distancia alumbra el suelo de verdad
const CATCH = 0.7;  // segundos que tarda en prender una llama
const ROWS = [[5, 0.5, 0.17], [7, 0.76, 0], [7, 1.02, -0.17]]; // velas, altura y fondo de cada repisa

// Dónde está cada vela; la última, en el suelo
const SPOTS = ROWS.flatMap(([n, y, x]) => Array.from({ length: n }, (_, i) => [x, y, (i - (n - 1) / 2) * 0.23]));
const LAST = [0.5, -1.05]; // a un lado, donde quien está delante no la tapa
SPOTS.push([LAST[0], terrainHeight(STAND.x + LAST[0], STAND.z + LAST[1]) - terrainHeight(STAND.x, STAND.z), LAST[1]]);
const tall = (i) => (i === CANDLES ? 0.17 : 0.12 + ((i * 7) % 5) * 0.014); // ninguna mide lo mismo

export function createVigilView(scene, hearth) {
  const y = terrainHeight(STAND.x, STAND.z);
  const root = skipWhenHidden(new THREE.Group());
  root.position.set(STAND.x, y, STAND.z);
  root.visible = false;

  const box = (w, h, d, x, py, z, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, py, z);
  const iron = [];
  const wood = [];
  for (const [n, py, x] of ROWS) {
    iron.push(box(0.13, 0.025, n * 0.23 + 0.08, x, py - 0.03, 0), box(0.012, 0.05, n * 0.23 + 0.08, x + 0.065, py - 0.02, 0));
    for (const s of [-1, 1]) iron.push(box(0.025, py + 0.15, 0.025, x, (py - 0.15) / 2, s * (n * 0.115 - 0.02)));
  }
  for (const s of [-1, 1]) {
    iron.push(box(0.5, 0.025, 0.03, 0, 0.12, s * 0.72));
    wood.push(box(0.08, 1.95, 0.08, -0.27, 0.72, s * 0.86), box(0.55, 0.06, 0.06, -0.05, 1.62, s * 0.86, 0.12));
  }
  // tejadillo a un agua, de tablas
  for (let i = 0; i < 4; i++) wood.push(box(0.23, 0.03, 1.98 - (i % 2) * 0.05, -0.34 + i * 0.185, 1.735 - i * 0.052, (i % 3 - 1) * 0.015, -0.2));
  const frame = new THREE.Mesh(mergeGeometries(iron), new THREE.MeshStandardMaterial({ color: '#2b2724', roughness: 0.6, metalness: 0.6 }));
  const roof = new THREE.Mesh(mergeGeometries(wood), new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 1 }));
  frame.castShadow = roof.castShadow = roof.receiveShadow = true;

  const wax = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.021, 0.026, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#8f7d5a', roughness: 0.8 }), EXTRA);
  const flames = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 8, 6).scale(1, 2.3, 1).translate(0, 0.055, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.3, 0.45) }), EXTRA);
  wax.frustumCulled = flames.frustumCulled = false;
  const glow = halo(haloTexture());
  glow.position.set(0.1, 0.9, 0);
  root.add(frame, roof, wax, flames, glow);
  scene.add(root);

  const grown = new Array(EXTRA).fill(0);
  const m = new THREE.Matrix4();
  let drawn = -1;

  return {
    // eye: desde dónde se mira · fire: metros a la hoguera más cercana (comparten la única luz)
    update(dt, now, s, eye, fire) {
      const d = Math.hypot(STAND.x - eye.x, STAND.z - eye.z);
      const lit = s.candles ?? 0;
      const shown = root.visible;
      root.visible = d < FAR && s.flags.has(STAND.flag);
      if (!root.visible) return;
      let power = 0;
      for (let i = 0; i < EXTRA; i++) {
        grown[i] = i >= lit ? 0 : shown ? Math.min(1, grown[i] + dt / CATCH) : 1; // al llegar ya están encendidas
        power += grown[i] / EXTRA;
        const [x, py, z] = SPOTS[i];
        const h = tall(i);
        const g = grown[i] * (0.88 + 0.12 * Math.sin(now * 9 + i * 2.3) * Math.sin(now * 5.3 + i));
        m.makeScale(g, g * (1 + 0.15 * Math.sin(now * 13 + i * 1.7)), g).setPosition(x, py + h, z);
        flames.setMatrixAt(i, m);
      }
      flames.visible = lit > 0;
      flames.instanceMatrix.needsUpdate = lit > 0;
      if (drawn !== lit) { // la cera solo cambia al poner una vela
        drawn = lit;
        for (let i = 0; i < EXTRA; i++) wax.setMatrixAt(i, m.makeScale(i < lit ? 1 : 0, i < lit ? tall(i) : 0, i < lit ? 1 : 0).setPosition(...SPOTS[i]));
        wax.instanceMatrix.needsUpdate = true;
      }
      wax.visible = lit > 0;
      glow.visible = power > 0;
      glow.material.opacity = 0.5 * Math.sqrt(power) * (1 - d / FAR);
      glow.scale.setScalar(2 + power * 1.6);
      if (power > 0 && d < REACH && d < fire && !houseAt(eye.x, eye.z)) {
        hearth.position.set(STAND.x + 0.75, y + 1.15, STAND.z);
        hearth.distance = 14;
        hearth.intensity = (2 + power * 13) * (0.93 + 0.07 * Math.sin(now * 8) * Math.sin(now * 5.1 + 1));
      }
    },
  };
}
