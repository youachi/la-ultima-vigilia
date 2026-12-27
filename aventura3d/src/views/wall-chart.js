// La carta terminada, colgada en el taller de Aldren en lugar de la que tenía a medio hacer. Es la misma lámina que se
// ve en pantalla (chart.js), así que lleva la isla, lo que ha hecho el grupo y su firma.

import * as THREE from 'three';
import { paintChart, chartKey } from '../chart.js';
import { paperReady } from '../map-view.js';
import { CHART } from '../sim/quests-data.js';
import { WALL_CHART as W } from '../sim/village-data.js';
import { still } from './asleep.js';

const WIDTH = 1024; // puntos de la lámina colgada
const LOOK = 1;     // cada cuántos segundos se mira si hay algo nuevo que pintar

// b: piezas (batch.js), ya colocadas en el centro de la casa; old: la carta a medias, que se quita
export function createWallChart(b, M, rooms, old, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = WIDTH / 1.6;
  canvas.getContext('2d', { willReadFrequently: true }); // en memoria normal: ver textures.js
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const { w } = W;
  const h = w / 1.6;
  b.box(w + 0.12, h + 0.12, 0.04, M.darkWood, 0, 0, 0);
  for (const s of [-1, 1]) b.box(w + 0.16, 0.06, 0.07, M.darkWood, 0, s * (h / 2 + 0.04), 0.02);
  for (const s of [-1, 1]) b.ball(0.022, '#c9a25a', s * (w / 2 - 0.04), h / 2 - 0.04, 0.035); // chinchetas de latón
  const frame = b.build({ shadow: false });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
  sheet.position.set(x, y, z - 0.026);
  sheet.rotation.y = Math.PI;
  sheet.receiveShadow = true;
  const hung = new THREE.Group();
  hung.add(frame, sheet);
  rooms.add(still(hung));
  hung.visible = false;
  let painted = '';
  let wait = 0;
  return {
    get shown() { return hung.visible; },
    showAll() { hung.visible = old.visible = true; },
    // near: hay alguien delante o cerca. Se pinta al acercarse, y otra vez solo si cambia lo que cuenta
    update(dt, s, near) {
      const done = s.flags.has(CHART);
      wait -= dt;
      if (done && near && wait <= 0) {
        wait = LOOK;
        const key = chartKey(s);
        if (key !== painted && paperReady()) {
          paintChart(canvas, s);
          map.needsUpdate = true;
          painted = key;
        }
      }
      hung.visible = done && painted !== '';
      old.visible = !hung.visible;
    },
  };
}
