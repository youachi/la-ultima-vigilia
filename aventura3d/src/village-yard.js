// Lo que hay fuera de las casas: pozo, farolas, cajas, huertos, vallas, leña, carro, colmenas... y el
// embarcadero con sus barcas. Los datos: WORLD.props y sim/village-data.js

import * as THREE from 'three';
import { WORLD } from './sim/world-data.js';
import { GARDENS, YARD, PIER } from './sim/village-data.js';
import { BRIDGE } from './sim/hamlets-more-data.js';
import { gardenFences } from './sim/village.js';
import { terrainHeight } from './sim/terrain.js';

const Q = Math.PI / 2;

const crate = (b, M, y = 0.5, s = 1) => b.add(new THREE.BoxGeometry(s, s, s), M.crate, 0, y, 0);
function barrel(b, M) {
  b.cyl(0.38, 0.38, 1.05, M.wood, 0, 0.53, 0, null, 16).cyl(0.43, 0.43, 0.55, M.wood, 0, 0.53, 0, null, 16);
  for (const y of [0.15, 0.9]) b.cyl(0.4, 0.4, 0.05, M.iron, 0, y, 0, null, 16);
}

// Objetos de siempre (WORLD.props)
const PROPS = {
  well(b, M) {
    b.add(new THREE.CylinderGeometry(1.12, 1.2, 0.9, 24, 1, true), M.wellStone, 0, 0.45, 0).add(new THREE.CylinderGeometry(0.98, 0.98, 0.9, 24, 1, true), M.wellStone, 0, 0.45, 0);
    b.add(new THREE.TorusGeometry(1.08, 0.13, 8, 28), M.wellStone, 0, 0.92, 0, [Q, 0, 0]);
    b.add(new THREE.CircleGeometry(1.0, 24), '#0f2230', 0, 0.45, 0, [-Q, 0, 0]);
    for (const s of [-1, 1]) b.box(0.14, 2.3, 0.14, M.darkWood, s * 1.05, 1.15, 0);
    b.box(2.4, 0.1, 0.1, M.darkWood, 0, 2.2, 0).cyl(0.09, 0.09, 1.7, M.wood, 0, 1.75, 0, [0, 0, Q]).cyl(0.02, 0.02, 1, M.darkWood, 0, 1.3, 0, null, 5).cyl(0.17, 0.13, 0.28, M.wood, 0, 0.8, 0);
    for (const s of [-1, 1]) b.box(2.9, 0.09, 1.25, M.roof, 0, 2.62, s * 0.5, [s * 0.68, 0, 0]);
    b.box(2.95, 0.1, 0.12, M.darkWood, 0, 3.02, 0);
  },
  lamp(b, M) {
    b.cyl(0.06, 0.09, 2.8, M.iron, 0, 1.4, 0).box(0.34, 0.06, 0.34, M.iron, 0, 2.82, 0).box(0.24, 0.3, 0.24, M.glow, 0, 2.62, 0).box(0.32, 0.05, 0.32, M.iron, 0, 2.44, 0);
  },
  sign(b, M) { b.cyl(0.07, 0.08, 2, M.darkWood, 0, 1, 0).box(1.7, 0.6, 0.08, M.wood, 0, 1.75, 0); },
  crate,
  barrel,
  anvil(b, M) { b.box(0.35, 0.45, 0.3, M.darkWood, 0, 0.22, 0).box(0.8, 0.2, 0.32, M.iron, 0, 0.55, 0).box(0.4, 0.12, 0.22, M.iron, 0, 0.4, 0); },
  bench(b, M) { // el banco de Bram: un carcaj, una cota doblada y un barrilito
    b.box(2, 0.1, 0.8, M.wood, 0, 0.85, 0).box(1.7, 0.06, 0.6, M.darkWood, 0, 0.25, 0);
    for (const x of [-0.88, 0.88]) for (const z of [-0.3, 0.3]) b.box(0.1, 0.8, 0.1, M.darkWood, x, 0.4, z);
    b.cyl(0.1, 0.075, 0.55, M.darkWood, -0.6, 0.99, 0.05, [0, 0, Q], 12);
    for (let i = 0; i < 4; i++) b.cyl(0.009, 0.009, 0.75, M.wood, -0.45, 0.97 + (i % 2) * 0.05, 0.01 + i * 0.03, [0, 0, Q], 5);
    b.box(0.5, 0.12, 0.42, M.iron, 0.12, 0.96, 0).box(0.42, 0.06, 0.36, M.iron, 0.12, 1.05, 0).cyl(0.15, 0.15, 0.32, M.darkWood, 0.68, 1.06, 0.05, null, 14);
  },
};

// Objetos añadidos (YARD)
const THINGS = {
  campfire(b, M) { // el fuego lo pone views/fires-view.js
    for (let i = 0; i < 9; i++) b.add(new THREE.IcosahedronGeometry(0.2, 1), M.stone, Math.cos(i * 0.7) * 0.72, 0.06, Math.sin(i * 0.7) * 0.72, [i, i * 2, 0], [1.1, 0.8, 1]);
    b.cyl(0.6, 0.62, 0.06, '#2a2724', 0, 0.03, 0, null, 16);
    for (const [r, y] of [[0.4, 0.13], [1.5, 0.17], [2.6, 0.21]]) b.cyl(0.06, 0.075, 0.95, '#2b1d15', 0, y, 0, [Q, 0, r], 7);
  },
  log(b, M) { b.cyl(0.2, 0.21, 1.9, M.bark, 0, 0.17, 0, [0, 0, Q], 10); for (const s of [-1, 1]) b.cyl(0.18, 0.18, 0.02, M.wood, s * 0.955, 0.17, 0, [0, 0, Q], 10); },
  woodpile(b, M) {
    for (let r = 0; r < 5; r++) for (let i = 0; i < 11 - (r % 2); i++) b.cyl(0.105, 0.105, 0.62 + ((i * 3 + r) % 4) * 0.03, (i + r) % 3 ? M.bark : M.wood, -1.15 + (i + (r % 2) / 2) * 0.225, 0.11 + r * 0.195, 0, [Q, 0, 0], 8);
    for (const x of [-1.3, 1.3]) b.box(0.08, 1.35, 0.1, M.darkWood, x, 0.65, 0);
    b.box(2.9, 0.05, 1, M.planks, 0, 1.36, 0, [0.12, 0, 0]);
  },
  cart(b, M) {
    b.box(1.15, 0.08, 2, M.wood, 0, 0.72, -0.25);
    for (const s of [-1, 1]) {
      b.box(0.06, 0.42, 2, M.wood, s * 0.57, 0.95, -0.25).box(0.07, 0.08, 1.5, M.darkWood, s * 0.4, 0.6, 1.2, [0.27, 0, 0]);
      b.add(new THREE.TorusGeometry(0.52, 0.05, 6, 20), M.darkWood, s * 0.72, 0.55, -0.4, [0, Q, 0]).cyl(0.09, 0.09, 0.16, M.iron, s * 0.72, 0.55, -0.4, [0, 0, Q]);
      for (let i = 0; i < 4; i++) b.box(0.03, 1, 0.04, M.wood, s * 0.72, 0.55, -0.4, [(i * Math.PI) / 4, 0, 0]);
    }
    b.box(1.15, 0.42, 0.06, M.wood, 0, 0.95, -1.24);
    b.add(new THREE.SphereGeometry(0.6, 10, 7), M.straw, 0, 0.95, -0.4, null, [0.85, 0.5, 1.25]);
  },
  // un almiar: montón de paja con las briznas caídas alrededor y la horca clavada
  hay(b, M) {
    b.add(new THREE.ConeGeometry(0.8, 1.7, 12), '#7d6a40', 0, 0.78, 0).ball(0.82, '#7d6a40', 0, 0.3, 0, [1, 0.95, 1]);
    for (let i = 0; i < 150; i++) {
      const a = i * 2.4;
      const up = (i + 0.5) / 150;
      const r = 0.98 * (1 - up ** 1.7);
      const len = 0.42 + ((i * 7) % 5) * 0.05;
      b.add(new THREE.ConeGeometry(0.075, len, 4), ['#9c8752', '#8a7544', '#a8935e', '#786539'][i % 4], Math.sin(a) * r, 0.16 + up * 1.42, Math.cos(a) * r, [-0.5 * Math.cos(a), 0, 0.5 * Math.sin(a)], [1, 1, 0.6]);
    }
    b.cyl(0.03, 0.03, 2.1, M.darkWood, 0.7, 1.1, 0.7, [-0.25, 0, -0.2]);
  },
  rack(b, M) { // pescado puesto a secar
    for (const x of [-1.45, 1.45]) b.box(0.09, 1.75, 0.09, M.darkWood, x, 0.87, 0);
    for (const y of [1.65, 1.05]) {
      b.box(3.1, 0.05, 0.05, M.wood, 0, y, 0);
      for (let i = 0; i < 9; i++) if ((i * 5 + (y > 1.5 ? 1 : 0)) % 4) b.add(new THREE.SphereGeometry(0.1, 7, 6), i % 2 ? '#8b8f8c' : '#77705f', -1.2 + i * 0.3, y - 0.2, 0, null, [0.45, 1.7, 0.25]).add(new THREE.ConeGeometry(0.06, 0.1, 4), '#6d6a60', -1.2 + i * 0.3, y - 0.39, 0, null, [1, 1, 0.3]);
    }
  },
  line(b, M) { // ropa tendida
    for (const x of [-1.8, 1.8]) b.box(0.08, 1.9, 0.08, M.darkWood, x, 0.95, 0);
    b.cyl(0.01, 0.01, 3.6, '#cbbf9f', 0, 1.8, 0, [0, 0, Q], 4);
    [['#c9c2b0', 0.7, 0.95, -1.15], ['#2f7a86', 0.45, 0.65, -0.35], ['#c9c2b0', 0.55, 0.6, 0.35], ['#5b4048', 0.6, 0.8, 1.1]].forEach(([c, w, h, x], i) => b.box(w, h, 0.025, c, x, 1.8 - h / 2, 0, [i % 2 ? 0.07 : -0.05, 0, 0]));
  },
  trough(b, M) {
    for (const x of [-0.27, 0.27]) b.box(0.06, 0.5, 1.4, M.wood, x, 0.3, 0);
    for (const z of [-0.67, 0.67]) b.box(0.6, 0.5, 0.06, M.wood, 0, 0.3, z);
    b.box(0.5, 0.06, 1.3, '#16303c', 0, 0.44, 0);
  },
  hives(b, M) {
    b.box(0.7, 0.08, 1.6, M.wood, 0, 0.42, 0);
    for (const z of [-0.6, 0.6]) b.box(0.6, 0.4, 0.08, M.darkWood, 0, 0.2, z);
    for (const z of [-0.42, 0.42]) for (let i = 0; i < 5; i++) b.add(new THREE.TorusGeometry(0.24 - i * i * 0.012, 0.07, 6, 14), M.straw, 0, 0.53 + i * 0.12, z, [Q, 0, 0]);
  },
  logs(b, M) { // troncos apilados, a lo largo de X
    for (const [n, y] of [[4, 0.24], [3, 0.63], [2, 1.02]]) for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * 0.46;
      const len = 4.1 + ((i * 3 + n) % 3) * 0.14;
      b.cyl(0.21, 0.23, len, M.bark, 0, y, z, [0, 0, Q], 10);
      for (const s of [-1, 1]) b.cyl(0.19, 0.19, 0.02, M.wood, (s * len) / 2, y, z, [0, 0, Q], 10);
    }
    for (const x of [-1.5, 1.5]) for (const s of [-1, 1]) b.box(0.1, 1, 0.1, M.darkWood, x, 0.5, s * 0.98);
  },
  chop(b, M) { // tocón con el hacha clavada
    b.cyl(0.36, 0.42, 0.55, M.bark, 0, 0.27, 0, null, 14).cyl(0.35, 0.35, 0.02, M.wood, 0, 0.555, 0, null, 14);
    b.box(0.04, 0.72, 0.05, M.wood, 0.2, 0.86, 0, [0, 0, -0.55]).box(0.2, 0.13, 0.035, M.iron, 0.03, 0.6, 0, [0, 0, -0.55]);
    for (let i = 0; i < 5; i++) b.cyl(0.08, 0.1, 0.42, i % 2 ? M.wood : M.bark, Math.cos(i * 1.9 + 1) * 0.75, 0.07, Math.sin(i * 1.9 + 1) * 0.6, [Q, 0, i * 1.3], 7);
  },
  skins(b, M) { // pieles puestas a secar en un bastidor
    for (const x of [-1.05, 1.05]) b.box(0.08, 1.95, 0.08, M.darkWood, x, 0.97, 0);
    for (const y of [1.85, 0.4]) b.box(2.2, 0.07, 0.07, M.darkWood, 0, y, 0);
    for (const [x, c] of [[-0.5, '#7a5a3c'], [0.5, '#8f7a5e']]) b.ball(0.5, c, x, 1.12, 0, [0.82, 1.15, 0.05]).box(0.24, 0.5, 0.03, c, x, 1.55, 0).box(0.9, 0.2, 0.03, c, x, 0.72, 0);
  },
  wool(b, M) { // sacas de lana
    for (const [x, y, z, r] of [[-0.42, 0.34, 0, 0.44], [0.42, 0.34, 0.08, 0.42], [0, 0.75, 0.02, 0.36]]) b.ball(r, '#c9c1ad', x, y, z, [1, 0.82, 1.05]).cyl(0.07, 0.1, 0.12, '#a99f88', x, y + r * 0.82, z, null, 8);
  },
  kiln(b, M) { // carbonera (u horno de barro): una loma de tierra tapada, con la boca negra
    b.ball(1.5, '#4a3f33', 0, 0.12, 0, [1, 1.05, 1]).cyl(0.3, 0.36, 0.4, '#3a3129', 0, 1.68, 0, null, 10);
    b.cyl(0.36, 0.36, 0.3, '#14100d', 0, 0.42, 1.36, [Q - 0.25, 0, 0], 12);
    for (let i = 0; i < 16; i++) b.add(new THREE.IcosahedronGeometry(0.17, 0), i % 3 ? M.stone : '#5a4c3c', Math.cos(i * 0.393) * 1.5, 0.08, Math.sin(i * 0.393) * 1.5, [i, i * 2, 0]);
    for (let i = 0; i < 6; i++) b.cyl(0.06, 0.08, 1.5, M.bark, Math.cos(i * 1.05 + 0.5) * 1.05, 0.95, Math.sin(i * 1.05 + 0.5) * 1.05, [-Math.sin(i * 1.05 + 0.5) * 0.75, 0, Math.cos(i * 1.05 + 0.5) * 0.75], 6);
  },
  salt(b, M) { // sal amontonada sobre unas tablas
    b.box(2.6, 0.08, 1.6, M.planks, 0, 0.05, 0);
    for (const [x, z, r] of [[-0.62, 0.1, 0.66], [0.62, -0.12, 0.6]]) b.add(new THREE.ConeGeometry(r, r * 1.15, 14), '#d6d3cb', x, 0.08 + r * 0.57, z);
    b.box(0.05, 1.3, 0.05, M.wood, 1.15, 0.66, 0.45, [0.3, 0, 0.1]).box(0.26, 0.05, 0.3, M.wood, 1.2, 0.12, 0.62, [0.5, 0, 0]);
  },
  stall(b, M) { // un puesto con toldo
    b.box(2.4, 0.08, 0.9, M.wood, 0, 0.86, 0.1).box(2.3, 0.5, 0.05, M.planks, 0, 0.58, 0.52);
    for (const x of [-1.2, 1.2]) for (const z of [-0.55, 0.55]) b.box(0.08, z < 0 ? 2.3 : 2, 0.08, M.darkWood, x, z < 0 ? 1.15 : 1, z);
    for (let i = 0; i < 6; i++) b.box(0.44, 0.03, 1.5, i % 2 ? '#8a8069' : '#5f3f38', -1.1 + i * 0.44, 2.18, 0.05, [0.22, 0, 0]);
    for (let i = 0; i < 7; i++) b.ball(0.1, ['#7a5a34', '#5f7a4a', '#8a4b2c'][i % 3], -0.95 + i * 0.3, 0.98, 0.1 + (i % 2) * 0.2, [1, 0.8, 1]);
    b.box(0.5, 0.3, 0.4, M.wood, -0.6, 0.16, -0.2);
  },
  pots(b) { // cacharros puestos a secar
    const clay = ['#8a5a3c', '#7a4a30', '#9a6a48'];
    for (let i = 0; i < 9; i++) {
      const s = 0.8 + ((i * 5) % 4) * 0.12;
      const [x, z] = [-0.7 + (i % 5) * 0.36, i < 5 ? -0.24 : 0.24];
      b.cyl(0.14 * s, 0.09 * s, 0.2 * s, clay[i % 3], x, 0.1 * s, z).cyl(0.09 * s, 0.15 * s, 0.18 * s, clay[i % 3], x, 0.29 * s, z).cyl(0.11 * s, 0.08 * s, 0.06 * s, clay[(i + 1) % 3], x, 0.4 * s, z);
    }
  },
  stones(b, M) { // sillares recién cortados
    for (const [x, y, z, r] of [[-0.6, 0.23, -0.3, 0.05], [0.5, 0.23, -0.28, -0.06], [-0.1, 0.23, 0.4, 0.1], [-0.15, 0.68, -0.2, 0.2]]) b.box(0.95, 0.45, 0.6, M.stone, x, y, z, [0, r, 0]);
    b.box(0.05, 1.1, 0.05, M.wood, 0.98, 0.52, 0.35, [0, 0, 0.3]).box(0.24, 0.13, 0.13, M.iron, 0.82, 1.06, 0.35, [0, 0, 0.3]);
  },
  scarecrow(b, M) {
    b.box(0.07, 1.8, 0.07, M.darkWood, 0, 0.9, 0).box(1.4, 0.06, 0.06, M.darkWood, 0, 1.32, 0);
    b.cyl(0.17, 0.3, 0.75, '#5a5044', 0, 1.05, 0, null, 8).box(0.5, 0.14, 0.12, '#5a5044', -0.42, 1.3, 0).box(0.5, 0.14, 0.12, '#5a5044', 0.42, 1.3, 0);
    b.ball(0.16, '#a3916a', 0, 1.62, 0).cyl(0.28, 0.3, 0.03, '#6d5c3a', 0, 1.73, 0, null, 12).cyl(0.12, 0.17, 0.16, '#6d5c3a', 0, 1.82, 0, null, 10);
  },
  beached(b, M) {
    b.add(hull(4.2, 1.6, 0.62), M.hull, 0, 0.82, 0, [Math.PI, 0, 0]);
    for (const z of [-1, 1]) b.box(1.9, 0.12, 0.14, M.darkWood, 0, 0.25, z);
  },
};

// Casco de barca a lo largo de Z: estrecho en las puntas, con la borda más alta a proa y a popa
function hull(len, beam, depth) {
  const NZ = 14;
  const NX = 8;
  const pos = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= NZ; i++) {
    const t = (i / NZ) * 2 - 1;
    const half = (beam / 2) * Math.max(0.02, (1 - Math.abs(t) ** 2.6) ** 0.75);
    const rail = t * t * depth * 0.45;
    const keel = -depth * (1 - Math.abs(t) ** 4 * 0.75);
    for (let j = 0; j <= NX; j++) {
      const s = (j / NX) * 2 - 1;
      pos.push(half * Math.sign(s) * Math.abs(s) ** 0.75, keel + (rail - keel) * Math.abs(s) ** 2.1, (t * len) / 2);
      uv.push((t * len) / 2, s * depth * 1.4);
      if (i < NZ && j < NX) { const a = i * (NX + 1) + j; index.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function boat(b, M, B) {
  const depth = B.mast ? 1.05 : 0.62;
  const rail = B.mast ? 0.75 : 0.42; // altura de la borda sobre el agua
  b.add(hull(B.len, B.beam, depth), M.hull, 0, rail, 0);
  b.box(B.beam * 0.72, 0.06, B.len * 0.66, M.wood, 0, 0.16, 0); // tablas del fondo
  for (const s of [-1, 1]) { // borda pintada, por tramos
    for (let i = 0; i < 8; i++) {
      const at = (k) => { const t = (k / 8) * 1.9 - 0.95; return [(B.beam / 2) * (1 - Math.abs(t) ** 2.6) ** 0.75 * s, rail + t * t * depth * 0.45, (t * B.len) / 2]; };
      const [p, q] = [at(i), at(i + 1)];
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const l = Math.hypot(...d);
      b.box(0.09, 0.09, l + 0.04, B.color, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, [-Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0]);
    }
  }
  for (const z of B.mast ? [-2, 1.6] : [-0.9, 0.7]) b.box(B.beam * 0.86, 0.06, 0.28, M.wood, 0, rail - 0.12, z);
  if (!B.mast) { b.box(0.05, 0.05, 2.3, M.wood, 0.25, rail - 0.04, 0, [0, 0.12, 0]).box(0.05, 0.05, 2.3, M.wood, -0.2, rail - 0.04, 0, [0, -0.08, 0]); return; }
  b.cyl(0.06, 0.1, 6, M.darkWood, 0, 3.1, -0.7).cyl(0.045, 0.045, 4, M.darkWood, 0, 1.75, 1.2, [Q, 0, 0]);
  for (let i = 0; i < 7; i++) b.cyl(0.13 + (i % 2) * 0.03, 0.13 + ((i + 1) % 2) * 0.03, 0.52, '#a79c84', 0, 1.9, -0.45 + i * 0.5, [Q, 0, 0], 8); // vela recogida
  for (const [x, z] of [[1.1, -0.4], [-1.1, -0.4], [0, -3.5], [0, 3.5]]) { // cabos del palo
    const v = new THREE.Vector3(x, rail + 0.2 - 6, z + 0.7);
    const l = v.length();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()));
    b.cyl(0.012, 0.012, l, '#4a4034', x / 2, (6 + rail + 0.2) / 2, (z - 0.7) / 2, [e.x, e.y, e.z], 4);
  }
}

const CROPS = {
  col(b, x, z, k) { b.ball(0.17, '#5f7a4a', x, 0.27, z, [1, 0.8, 1]); for (let i = 0; i < 5; i++) { const a = i * 1.26 + k; b.ball(0.15, i % 2 ? '#4a6640' : '#557048', x + Math.cos(a) * 0.17, 0.2, z + Math.sin(a) * 0.17, [1, 0.45, 1]); } },
  calabaza(b, x, z, k) {
    b.ball(0.13, '#40592f', x + 0.25, 0.18, z + 0.12, [1.6, 0.4, 1.2]).ball(0.13, '#4b6538', x - 0.2, 0.18, z - 0.18, [1.4, 0.4, 1.4]);
    if (k % 3) b.ball(0.2, k % 2 ? '#a8632c' : '#93702e', x, 0.26, z, [1, 0.75, 1]).cyl(0.02, 0.03, 0.1, '#4a4a2c', x, 0.43, z);
  },
  nabo(b, x, z, k) { b.ball(0.08, '#8f7f86', x, 0.17, z); for (let i = 0; i < 4; i++) b.box(0.05, 0.34, 0.012, i % 2 ? '#56713c' : '#64804a', x, 0.33, z, [0.4, i * 1.57 + k, 0]); },
};

function garden(b, M, g) {
  if (g.pen) return; // un corral: solo la valla
  const y = terrainHeight(g.x, g.z);
  b.at(g.x, y, g.z);
  b.box(g.w - 0.3, 0.16, g.d - 0.3, M.soil, 0, 0.02, 0);
  const rows = Math.floor((g.d - 0.8) / 0.95);
  let k = 0;
  for (let r = 0; r < rows; r++) {
    const z = -g.d / 2 + 0.75 + r * 0.95;
    for (const s of [-1, 1]) { // el pasillo del medio queda libre
      const w = g.w / 2 - 0.95;
      b.add(new THREE.CylinderGeometry(0.24, 0.24, w, 7), M.soil, s * (0.65 + w / 2), 0.03, z, [0, 0, Q], [1, 1, 1]);
      for (let x = 0.85; x < 0.65 + w; x += 0.55) CROPS[g.crop[Math.floor((r * g.crop.length) / rows)]](b, s * x, z, ++k);
    }
  }
}

function fence(b, M, [ax, az, bx, bz]) {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.round(len / 1.3));
  const turn = Math.atan2(bx - ax, bz - az);
  for (let i = 0; i <= n; i++) {
    const [x, z] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
    const y = terrainHeight(x, z);
    b.at(x, y, z).box(0.1, 1.15, 0.1, M.darkWood, 0, 0.45, 0, [0.03 * ((i % 3) - 1), 0, 0.04 * ((i % 2) - 0.5)]);
    if (i === n) break;
    const [x2, z2] = [ax + ((bx - ax) * (i + 1)) / n, az + ((bz - az) * (i + 1)) / n];
    const y2 = terrainHeight(x2, z2);
    b.at((x + x2) / 2, (y + y2) / 2, (z + z2) / 2, turn);
    for (const h of [0.42, 0.8]) b.box(0.05, 0.1, len / n + 0.12, M.wood, 0.06, h, 0, [Math.atan2(y - y2, len / n) + 0.02 * ((i % 3) - 1), 0, 0]);
  }
}

// b: piezas; town: de qué caserío (sin él, los de Halmar); devuelve dónde van las luces de las farolas
export function addYard(b, M, town) {
  const lamps = [];
  const mine = (o) => o.town === town;
  for (const p of WORLD.props.filter(mine)) {
    const y = terrainHeight(p.x, p.z);
    b.at(p.x, y, p.z, p.type === 'crate' ? (p.x * 7 + p.z) % 0.4 : 0);
    PROPS[p.type](b, M);
    if (p.type === 'lamp') lamps.push([p.x, y + 2.6, p.z]);
  }
  for (const p of YARD.filter(mine)) { b.at(p.x, terrainHeight(p.x, p.z), p.z); THINGS[p.type](b, M); }
  for (const g of GARDENS.filter(mine)) { garden(b, M, g); for (const f of gardenFences(g)) fence(b, M, f); }
  return lamps;
}

// La pasarela del río alto: tablas, vigas, patas y pasamanos de cuerda
export function addBridge(b, M) {
  const { x0, x1, z, width, top } = BRIDGE;
  for (let x = x0 + 0.15, i = 0; x < x1; x += 0.3, i++) b.at(x, top - 0.04, z).box(0.27, 0.07, width + ((i * 7) % 5) * 0.035, M.planks, 0, 0, ((i * 3) % 4) * 0.02 - 0.03, [0, ((i * 5) % 3) * 0.01, 0]);
  b.at((x0 + x1) / 2, top - 0.17, z);
  for (const s of [-1, 1]) b.box(x1 - x0, 0.18, 0.16, M.darkWood, 0, 0, s * (width / 2 - 0.25));
  for (let x = x0 + 0.3; x < x1 + 0.1; x += 3.54) for (const s of [-1, 1]) {
    const foot = Math.min(top - 0.3, terrainHeight(x, z + s * width / 2)) - 0.5;
    b.at(x, 0, z + s * (width / 2 + 0.06)).cyl(0.09, 0.11, top + 1.05 - foot, M.darkWood, 0, (top + 1.05 + foot) / 2, 0, null, 8);
    if (x + 3.54 < x1 + 0.1) for (const h of [0.55, 0.95]) for (const k of [0, 1]) b.cyl(0.025, 0.025, 1.79, '#8a7a58', 0.885 + k * 1.77, top + h - 0.05, 0, [0, 0, Q + (k ? 0.06 : -0.06)], 5);
  }
}

export function addPier(b, M) {
  const { x0, x1, z, width, top } = PIER;
  for (let x = x0 + 0.15, i = 0; x < x1; x += 0.3, i++) b.at(x, top - 0.04, z).box(0.27, 0.07, width + ((i * 7) % 5) * 0.035, M.planks, 0, 0, ((i * 3) % 4) * 0.02 - 0.03, [0, ((i * 5) % 3) * 0.008, 0]);
  b.at((x0 + x1) / 2, top - 0.16, z);
  for (const s of [-1, 1]) b.box(x1 - x0, 0.16, 0.14, M.darkWood, 0, 0, s * (width / 2 - 0.25));
  for (let x = x0 + 0.4; x < x1; x += 2.6) {
    for (const s of [-1, 1]) {
      const pz = z + s * (width / 2 - 0.05);
      const ground = terrainHeight(x, pz) - 0.6;
      b.at(x, ground, pz).cyl(0.1, 0.13, top + 0.45 - ground, M.bark, 0, (top + 0.45 - ground) / 2, 0, null, 9);
      b.at(x, top + 0.2, pz).add(new THREE.TorusGeometry(0.13, 0.03, 5, 12), '#a08c66', 0, 0, 0, [Q, 0, 0]);
    }
  }
  const lamps = PIER.lamps.map(([x, lz]) => {
    const y = Math.max(terrainHeight(x, lz), -4);
    b.at(x, top, lz).box(0.12, 2.3 + top - y, 0.12, M.darkWood, 0, (2.3 - top + y) / 2, 0).box(0.06, 0.06, 0.6, M.iron, 0, 2.15, -0.25).box(0.2, 0.26, 0.2, M.glow, 0, 1.92, -0.5).box(0.27, 0.05, 0.27, M.iron, 0, 2.08, -0.5).box(0.25, 0.04, 0.25, M.iron, 0, 1.78, -0.5);
    return [x, top + 1.9, lz - 0.5];
  });
  for (const [type, x, gz] of PIER.goods) { b.at(x, terrainHeight(x, gz) - 0.05, gz, 0); (type === 'barrel' ? barrel : crate)(b, M); }
  return lamps;
}

// Cada barca va aparte: se mece con el agua
export function buildBoat(b, M, B) {
  b.at(0, 0, 0);
  boat(b, M, B);
}
