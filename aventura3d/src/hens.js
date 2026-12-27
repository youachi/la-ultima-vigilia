// Unas gallinas que picotean por la aldea y se apartan si te acercas. Son solo decorado: cada
// ordenador mueve las suyas y no pasan por el servidor. Si llueve, corren a cubierto y se echan.

import * as THREE from 'three';
import { Batch } from './batch.js';
import { terrainHeight } from './sim/terrain.js';

// Dónde picotea cada una y cuánto se aleja. Ahí no hay paredes, vallas ni cajas: lo comprueba gallinas.test.mjs
export const HOMES = [[5.6, 44.2, 1.8], [5.2, 46, 1.8], [3.2, 46, 1.8], [14.9, 24.6, 1.2], [16.4, 31.3, 1.3]];
// Dónde se resguarda cada una: bajo el alero del taller, en el cobertizo de Bram y junto al granero
export const SHELTERS = [[9.46, 43.6], [9.46, 44.1], [9.46, 44.65], [13.9, 22.25], [18.24, 28.6]];
const COLORS = [['#8a5a34', '#5d3a22'], ['#c9bfa8', '#9d9178'], ['#6b4a30', '#3a2a1e'], ['#c9bfa8', '#8a7a60'], ['#8a5a34', '#4a3020']];

export class Hens {
  constructor(scene, paint) {
    this.list = HOMES.map(([x, z, roam], i) => {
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
      return { root, neck, home: { x, z }, roam, roof: { x: SHELTERS[i][0], z: SHELTERS[i][1] }, sit: 0, to: null, wait: Math.random() * 4, t: Math.random() * 9 };
    });
  }

  // rain: están cayendo gotas
  update(dt, player, rain = false) {
    for (const h of this.list) {
      const { root, neck } = h;
      const p = root.position;
      const d = Math.hypot(player.x - p.x, player.z - p.z);
      root.visible = d < 70;
      const base = rain ? h.roof : h.home;
      if (d > 45) { // de lejos no se las ve ir: ya están donde toca
        if (h.rain !== rain) { h.rain = rain; h.to = null; p.set(base.x, terrainHeight(base.x, base.z), base.z); }
        continue;
      }
      if (h.rain !== rain) { h.rain = rain; h.to = null; h.wait = Math.random() * (rain ? 1.5 : 6); }
      h.t += dt;
      const scared = d < 2;
      if (scared) h.to = { x: p.x + ((p.x - player.x) / (d || 1)) * 2, z: p.z + ((p.z - player.z) / (d || 1)) * 2 };
      else if (rain) {
        if (!h.to && (h.wait -= dt) <= 0 && Math.hypot(p.x - base.x, p.z - base.z) > 0.1) h.to = { ...base };
      } else if (!h.to && (h.wait -= dt) <= 0) {
        const a = Math.random() * 6.28;
        h.to = { x: h.home.x + Math.cos(a) * Math.random() * h.roam, z: h.home.z + Math.sin(a) * Math.random() * h.roam };
      }
      let speed = 0;
      if (h.to) {
        const dx = h.to.x - p.x;
        const dz = h.to.z - p.z;
        const left = Math.hypot(dx, dz);
        // no se van lejos de su sitio aunque las persigas
        if (left < 0.08 || Math.hypot(p.x - base.x, p.z - base.z) > h.roam * 1.6 && scared) { h.to = null; h.wait = rain ? 0.5 : 1 + Math.random() * 5; }
        else {
          speed = scared ? 2.6 : rain ? 1.7 : 0.55;
          p.x += (dx / left) * Math.min(left, speed * dt);
          p.z += (dz / left) * Math.min(left, speed * dt);
          const turn = Math.atan2(-dx, -dz) - root.rotation.y;
          root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
        }
      }
      const under = rain && !speed && Math.hypot(p.x - h.roof.x, p.z - h.roof.z) < 0.15; // a cubierto: se echa, encogida
      h.sit += ((under ? 1 : 0) - h.sit) * Math.min(1, dt * 4);
      p.y = terrainHeight(p.x, p.z) - h.sit * 0.12 + (speed ? Math.abs(Math.sin(h.t * (speed > 1 ? 22 : 12))) * 0.02 : 0);
      neck.position.y = 0.34 - h.sit * 0.05;
      const peck = !speed && !rain && Math.sin(h.t * 0.9) > 0.1 ? 1 : 0; // parada, picotea a ratos
      h.down = (h.down ?? 0) + (peck - (h.down ?? 0)) * Math.min(1, dt * 7);
      neck.rotation.x = -h.down * (1.75 + Math.sin(h.t * 13) * 0.25);
      neck.position.z = -0.13 - (speed ? Math.sin(h.t * 12) * 0.02 : 0);
    }
  }
}
