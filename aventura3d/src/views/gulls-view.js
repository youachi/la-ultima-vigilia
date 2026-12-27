// Las gaviotas vuelven con la luz: de día rondan cada faro encendido y siguen al barco. Son solo
// decorado: cada ordenador mueve las suyas. Todas se dibujan de una vez.

import * as THREE from 'three';
import { WORLD } from '../sim/world-data.js';
import { terrainHeight } from '../sim/terrain.js';

const FLOCK = 9;       // alrededor de cada faro
const FOLLOWERS = 6;   // detrás del barco
const FAR = 420;       // más lejos no se dibujan
const HEARD = 70;      // metros a los que se las oye

// Un ave con las alas en V. Al aplastar y volver del revés la V (escala en Y), aletea
function gullGeometry() {
  const tri = (a, b, c) => [...a, ...b, ...c];
  const wing = (s) => [
    ...tri([0, 0, -0.13], [s * 0.42, 0.17, -0.1], [0, 0, 0.13]),
    ...tri([s * 0.42, 0.17, -0.1], [s * 0.36, 0.14, 0.08], [0, 0, 0.13]),
    ...tri([s * 0.42, 0.17, -0.1], [s * 0.86, 0.2, 0.12], [s * 0.36, 0.14, 0.08]),
  ];
  const body = [...tri([0, 0.02, -0.34], [0.07, 0, 0], [-0.07, 0, 0]), ...tri([0.07, 0, 0], [0.05, 0, 0.36], [-0.07, 0, 0]), ...tri([-0.07, 0, 0], [0.05, 0, 0.36], [-0.05, 0, 0.36])];
  const pos = [...wing(1), ...wing(-1), ...body];
  const tint = pos.flatMap((v, i) => (i % 3 ? [] : Math.abs(v) > 0.6 ? [0.12, 0.12, 0.13] : [0.72, 0.73, 0.72])); // punta de las alas, oscura
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // mirando arriba: así no parpadean al aletear
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  return g;
}

export function createGulls(scene) {
  const homes = WORLD.lighthouses.map((L) => ({ flag: L.flag, x: L.x, y: terrainHeight(L.x, L.z) + L.h + 3, z: L.z }));
  const birds = [];
  const add = (home, n) => {
    for (let i = 0; i < n; i++) {
      const k = i / n;
      birds.push({ home, r: 9 + ((i * 7) % 5) * 4.5, up: ((i * 5) % 7) * 1.3, rate: (0.22 + ((i * 3) % 4) * 0.035) * (i % 3 ? 1 : -1), phase: k * Math.PI * 2 + i, beat: 7 + (i % 4) });
    }
  };
  homes.forEach((h) => add(h, FLOCK));
  add(null, FOLLOWERS);
  const mesh = new THREE.InstancedMesh(gullGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), birds.length);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  let cryT = 6;

  return {
    // ship: dónde está el barco, o null. Devuelve el volumen si grita alguna
    update(dt, now, s, eye, night, ship) {
      let count = 0;
      let nearest = Infinity;
      if (night < 0.6) {
        for (const b of birds) {
          const at = b.home ? s.flags.has(b.home.flag) && b.home : ship && { x: ship.x, y: 5.5, z: ship.z };
          if (!at) continue;
          const d = Math.hypot(at.x - eye.x, at.z - eye.z);
          if (d > FAR) continue;
          nearest = Math.min(nearest, d);
          const r = b.home ? b.r : b.r * 0.4;
          const a = b.phase + now * b.rate * (b.home ? 1 : 1.7);
          const sway = Math.sin(now * 0.37 + b.phase * 2);
          o.position.set(at.x + Math.cos(a) * r, at.y + b.up * (b.home ? 1 : 0.4) + sway * 1.2, at.z + Math.sin(a) * r);
          const dir = Math.sign(b.rate);
          o.rotation.set(0, Math.atan2(Math.sin(a) * dir, -Math.cos(a) * dir), -dir * 0.35);
          const glide = Math.sin(now * 0.6 + b.phase * 3) > 0.1;   // a ratos planea
          o.scale.set(1.25, glide ? 0.9 : 1.6 * Math.sin(now * b.beat + b.phase), 1.25);
          o.updateMatrix();
          mesh.setMatrixAt(count++, o.matrix);
        }
      }
      mesh.count = count;
      mesh.visible = count > 0;
      if (count) mesh.instanceMatrix.needsUpdate = true;
      cryT -= dt;
      if (cryT > 0 || nearest > HEARD) return 0;
      cryT = 5 + Math.random() * 11;
      return 1 / (1 + (nearest / 30) ** 2);
    },
  };
}
