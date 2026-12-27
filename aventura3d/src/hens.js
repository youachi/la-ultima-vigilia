// Unas gallinas que picotean por la aldea y se apartan si te acercas. Son solo decorado: cada
// ordenador mueve las suyas y no pasan por el servidor.

import * as THREE from 'three';
import { Batch } from './batch.js';
import { terrainHeight } from './sim/terrain.js';

const HOMES = [[4.6, 45.5], [5.8, 46.6], [3.4, 46.9], [16.8, 24.9], [17.8, 30]];
const COLORS = [['#8a5a34', '#5d3a22'], ['#c9bfa8', '#9d9178'], ['#6b4a30', '#3a2a1e'], ['#c9bfa8', '#8a7a60'], ['#8a5a34', '#4a3020']];
const ROAM = 2.2;

export class Hens {
  constructor(scene, paint) {
    this.list = HOMES.map(([x, z], i) => {
      const [c, dark] = COLORS[i];
      const body = new Batch(paint);
      body.ball(0.15, c, 0, 0.27, 0.02, [0.85, 0.85, 1.25]).add(new THREE.ConeGeometry(0.1, 0.24, 6), dark, 0, 0.38, 0.2, [0.9, 0, 0]);
      for (const s of [-1, 1]) body.ball(0.1, dark, s * 0.12, 0.28, 0.03, [0.35, 0.75, 1.2]).cyl(0.012, 0.012, 0.16, '#b0803a', s * 0.05, 0.08, 0, null, 5);
      const head = new Batch(paint);
      head.cyl(0.045, 0.075, 0.17, c, 0, 0.05, -0.03, [-0.35, 0, 0], 8).ball(0.06, c, 0, 0.15, -0.07).add(new THREE.ConeGeometry(0.022, 0.07, 5), '#c79a45', 0, 0.145, -0.15, [-Math.PI / 2, 0, 0]).box(0.015, 0.05, 0.07, '#9c2f28', 0, 0.215, -0.06);
      const root = body.build();
      const neck = head.build();
      neck.position.set(0, 0.34, -0.13);
      root.add(neck);
      root.position.set(x, terrainHeight(x, z), z);
      scene.add(root);
      return { root, neck, home: { x, z }, to: null, wait: Math.random() * 4, t: Math.random() * 9 };
    });
  }

  update(dt, player) {
    for (const h of this.list) {
      const { root, neck } = h;
      const p = root.position;
      const d = Math.hypot(player.x - p.x, player.z - p.z);
      root.visible = d < 70;
      if (d > 45) continue;
      h.t += dt;
      const scared = d < 2;
      if (scared) h.to = { x: p.x + ((p.x - player.x) / (d || 1)) * 2, z: p.z + ((p.z - player.z) / (d || 1)) * 2 };
      else if (!h.to && (h.wait -= dt) <= 0) {
        const a = Math.random() * 6.28;
        h.to = { x: h.home.x + Math.cos(a) * Math.random() * ROAM, z: h.home.z + Math.sin(a) * Math.random() * ROAM };
      }
      let speed = 0;
      if (h.to) {
        const dx = h.to.x - p.x;
        const dz = h.to.z - p.z;
        const left = Math.hypot(dx, dz);
        // no se van lejos de su sitio aunque las persigas
        if (left < 0.08 || Math.hypot(p.x - h.home.x, p.z - h.home.z) > ROAM * 1.6 && scared) { h.to = null; h.wait = 1 + Math.random() * 5; }
        else {
          speed = scared ? 2.6 : 0.55;
          p.x += (dx / left) * Math.min(left, speed * dt);
          p.z += (dz / left) * Math.min(left, speed * dt);
          const turn = Math.atan2(-dx, -dz) - root.rotation.y;
          root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
        }
      }
      p.y = terrainHeight(p.x, p.z) + (speed ? Math.abs(Math.sin(h.t * (scared ? 22 : 12))) * 0.02 : 0);
      const peck = !speed && Math.sin(h.t * 0.9) > 0.1 ? 1 : 0; // parada, picotea a ratos
      h.down = (h.down ?? 0) + (peck - (h.down ?? 0)) * Math.min(1, dt * 7);
      neck.rotation.x = -h.down * (1.75 + Math.sin(h.t * 13) * 0.25);
      neck.position.z = -0.13 - (speed ? Math.sin(h.t * 12) * 0.02 : 0);
    }
  }
}
