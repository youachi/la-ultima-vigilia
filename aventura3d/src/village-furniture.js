// Los muebles de las casas, hechos con piezas sencillas. Cada función recibe las piezas (b), los
// materiales (M) y el alto de la habitación. El origen es el suelo y el frente mira a +Z.

import * as THREE from 'three';

const PAPER = '#d9cba6';
const BOOKS = ['#6b2f35', '#38504c', '#7d6a47', '#3a4558', '#54402f', '#7a4b3a'];

function fire(b, M, y, size = 1) {
  for (const [x, r] of [[-0.1, 0.5], [0.12, -0.4], [0, 1.4]]) b.cyl(0.05 * size, 0.06 * size, 0.55 * size, '#2a1c14', x, y + 0.07, 0.02, [Math.PI / 2, 0, r], 7);
  for (const [x, h, r] of [[0, 0.42, 0.13], [-0.14, 0.27, 0.09], [0.15, 0.3, 0.1]]) b.add(new THREE.ConeGeometry(r * size, h * size, 7), M.fire, x * size, y + (0.1 + h / 2) * size, 0.02);
}

const pot = (b, c, x, y, z, s = 1) => b.cyl(0.09 * s, 0.07 * s, 0.17 * s, c, x, y + 0.085 * s, z);
const candle = (b, M, x, y, z) => b.cyl(0.05, 0.06, 0.03, M.iron, x, y + 0.015, z).cyl(0.022, 0.022, 0.13, '#e4d9b8', x, y + 0.09, z).add(new THREE.ConeGeometry(0.016, 0.06, 6), M.fire, x, y + 0.185, z);

const sack = (b, x, y, z, r = 0) => b.add(new THREE.SphereGeometry(0.32, 10, 8), '#a8966e', x, y, z, [0, r, 0], [1.05, 0.72, 0.8]).cyl(0.05, 0.09, 0.1, '#8d7b56', x, y + 0.24, z);

const legs = (b, M, w, d, h, t = 0.08) => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(t, h, t, M.darkWood, x * (w / 2 - t), h / 2, z * (d / 2 - t)); };

export const BUILD = {
  hogar(b, M, room) {
    for (const x of [-0.6, 0.6]) b.box(0.3, 1.15, 0.6, M.stone, x, 0.57, 0);
    b.box(1.5, 0.32, 0.6, M.stone, 0, 1.3, 0).box(1.7, 0.09, 0.72, M.darkWood, 0, 1.5, 0.02);
    b.box(0.95, room - 1.5, 0.5, M.stone, 0, (room + 1.5) / 2, -0.05);
    b.box(0.9, 1.15, 0.06, '#0e0b0a', 0, 0.57, -0.26).box(1.5, 0.08, 0.95, M.stone, 0, 0.03, 0.16);
    fire(b, M, 0.06);
    b.box(0.7, 0.03, 0.03, M.iron, 0, 1.02, 0.05).cyl(0.17, 0.14, 0.22, M.iron, 0, 0.72, 0.05).box(0.02, 0.2, 0.02, M.iron, 0, 0.92, 0.05);
    pot(b, '#7a5a44', -0.5, 1.54, 0.08); pot(b, '#4d5a5c', -0.26, 1.54, 0.05, 0.8); candle(b, M, 0.55, 1.54, 0.08);
  },
  fragua(b, M, room) {
    b.box(2, 0.85, 0.9, M.stone, 0, 0.42, 0).box(1.7, 0.1, 0.6, '#1a1412', 0, 0.86, 0.05);
    for (let i = 0; i < 16; i++) b.ball(0.07 + (i % 3) * 0.02, i % 3 ? M.fire : '#241a16', -0.55 + (i % 8) * 0.15, 0.93, -0.08 + Math.floor(i / 8) * 0.22);
    b.box(2, 0.12, 0.9, M.stone, 0, 1.86, 0);
    for (const x of [-0.92, 0.92]) b.box(0.16, 0.95, 0.8, M.stone, x, 1.35, 0);
    b.box(1.3, room - 1.9, 0.8, M.stone, 0, (room + 1.9) / 2, 0);
    b.box(0.5, 0.35, 0.7, '#5c3a21', -1.35, 0.95, 0.1, [0.15, 0, 0]).box(0.05, 0.95, 0.05, M.darkWood, -1.35, 0.4, 0.1); // fuelle
    b.box(0.5, 0.45, 0.4, M.darkWood, 1.0, 0.22, 0.95).box(0.6, 0.18, 0.28, M.iron, 1.0, 0.54, 0.95);
  },
  cama(b, M) {
    b.box(1.05, 0.28, 2, M.darkWood, 0, 0.24, 0).box(1.05, 0.9, 0.08, M.darkWood, 0, 0.45, -0.98).box(1.05, 0.5, 0.08, M.darkWood, 0, 0.25, 0.98);
    b.box(0.96, 0.16, 1.86, '#b9ae97', 0, 0.44, 0).box(1.0, 0.13, 1.25, '#5b4048', 0, 0.5, 0.28).box(1.02, 0.14, 0.22, '#d3c8ae', 0, 0.51, -0.33);
    b.box(0.7, 0.14, 0.36, '#d8cfba', 0, 0.57, -0.7);
  },
  mesa(b, M) {
    b.box(1.5, 0.07, 0.8, M.wood, 0, 0.75, 0); legs(b, M, 1.5, 0.8, 0.72);
    candle(b, M, 0.05, 0.785, -0.1); pot(b, '#8a5a44', -0.5, 0.785, 0.1); b.cyl(0.13, 0.1, 0.05, '#6d5a43', 0.42, 0.81, 0.12).ball(0.09, '#a47a4a', 0.42, 0.86, 0.12, [1.2, 0.7, 1]);
  },
  banqueta(b, M) {
    b.cyl(0.19, 0.19, 0.05, M.wood, 0, 0.45, 0, null, 12);
    for (let i = 0; i < 3; i++) b.cyl(0.025, 0.03, 0.44, M.darkWood, Math.cos(i * 2.1) * 0.13, 0.22, Math.sin(i * 2.1) * 0.13);
  },
  alacena(b, M) {
    b.box(1.3, 0.85, 0.4, M.wood, 0, 0.42, 0).box(0.03, 0.75, 0.02, M.darkWood, 0, 0.44, 0.21).box(1.36, 0.05, 0.45, M.darkWood, 0, 0.87, 0);
    for (const y of [1.25, 1.62, 1.95]) b.box(1.3, 0.04, 0.26, M.wood, 0, y, -0.06);
    for (const x of [-0.64, 0.64]) b.box(0.05, 1.1, 0.28, M.darkWood, x, 1.42, -0.06);
    ['#c9bfa4', '#8a5a44', '#c9bfa4', '#4d5a5c', '#7a4b8f', '#c9bfa4', '#8a5a44', '#6d6a47'].forEach((c, i) => pot(b, c, -0.45 + (i % 4) * 0.3, i < 4 ? 1.27 : 1.64, -0.05, 0.75 + (i % 3) * 0.15));
  },
  libros(b, M) {
    b.box(1.5, 0.05, 0.38, M.darkWood, 0, 2.08, 0).box(1.5, 2.1, 0.04, M.darkWood, 0, 1.05, -0.18);
    for (const x of [-0.73, 0.73]) b.box(0.05, 2.1, 0.38, M.darkWood, x, 1.05, 0);
    for (let s = 0; s < 5; s++) {
      const y = 0.08 + s * 0.42;
      b.box(1.42, 0.04, 0.36, M.wood, 0, y, 0);
      if (s % 3 === 1) { for (let i = 0; i < 7; i++) b.cyl(0.04, 0.04, 0.34, PAPER, -0.5 + (i % 4) * 0.12, y + 0.07 + Math.floor(i / 4) * 0.08, 0.02, [Math.PI / 2, 0, 0], 8); b.ball(0.12, '#7d6a47', 0.45, y + 0.16, 0.04); continue; } // mapas enrollados
      for (let i = 0, x = -0.64; i < 14 && x < 0.6; i++) {
        const w = 0.05 + ((i * 7 + s * 3) % 5) * 0.014;
        const h = 0.24 + ((i * 5 + s) % 4) * 0.03;
        b.box(w, h, 0.22, BOOKS[(i * 3 + s) % BOOKS.length], x + w / 2, y + 0.02 + h / 2, 0.02);
        x += w + ((i + s) % 6 === 5 ? 0.12 : 0.006);
      }
    }
  },
  escritorio(b, M) {
    b.box(2.2, 0.08, 1.1, M.wood, 0, 0.81, 0); legs(b, M, 2.2, 1.1, 0.78, 0.1);
    b.box(1.5, 0.012, 0.85, PAPER, -0.1, 0.857, 0, [0, 0.08, 0]); // la carta de la isla, a medio hacer
    for (const [x, z, w, d, c] of [[-0.25, 0, 0.7, 0.45, '#a3a582'], [0.1, 0.1, 0.5, 0.35, '#a3a582'], [-0.35, -0.12, 0.2, 0.18, '#7f9ba0'], [0.05, 0.02, 0.5, 0.012, '#6b3a2a'], [-0.2, 0.08, 0.012, 0.3, '#6b3a2a']]) b.box(w, 0.006, d, c, x, 0.866, z, [0, 0.35, 0]);
    candle(b, M, 0.9, 0.85, -0.35); candle(b, M, -0.95, 0.85, -0.4);
    b.cyl(0.045, 0.055, 0.08, '#1c2430', 0.8, 0.89, 0.15).box(0.012, 0.26, 0.05, '#e6e0d0', 0.82, 1.03, 0.15, [0.1, 0, -0.35]); // tinta y pluma
    for (const [z, r] of [[-0.38, 0.1], [0.42, -0.06]]) b.cyl(0.035, 0.035, 0.7, PAPER, -0.3, 0.89, z, [0, r, Math.PI / 2], 8);
  },
  mapa(b, M) { // la carta grande de la pared
    b.box(2.1, 1.4, 0.04, M.darkWood, 0, 1.65, 0).box(1.95, 1.25, 0.03, PAPER, 0, 1.65, 0.02);
    b.add(new THREE.CylinderGeometry(0.46, 0.46, 0.01, 18), '#a3a582', 0, 1.65, 0.036, [Math.PI / 2, 0, 0], [1.2, 1, 1]);
    b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 12), '#8d8f7a', 0.05, 1.9, 0.037, [Math.PI / 2, 0, 0], [1.5, 1, 0.7]);
    b.ball(0.025, '#8c2f2a', 0.1, 1.6, 0.05).ball(0.025, '#20242c', -0.4, 1.5, 0.05).box(0.5, 0.008, 0.01, '#6b3a2a', -0.15, 1.55, 0.045, [0, 0, 0.2]);
  },
  estante(b, M) {
    for (const x of [-1.05, 0, 1.05]) b.box(0.08, 1.8, 0.45, M.darkWood, x, 0.9, 0);
    for (const y of [0.35, 0.95, 1.55]) b.box(2.2, 0.05, 0.5, M.wood, 0, y, 0);
    b.ball(0.24, '#b3a27c', -0.6, 0.55, 0, [1, 0.75, 0.8]); pot(b, '#8a5a44', 0.55, 0.975, 0, 1.4); // casi vacía
  },
  cajon(b, M) {
    b.box(0.9, 0.36, 0.55, M.wood, 0, 0.18, 0).box(0.94, 0.14, 0.59, M.wood, 0, 0.43, 0);
    for (const x of [-0.3, 0.3]) b.box(0.06, 0.52, 0.6, M.iron, x, 0.26, 0);
    b.box(0.1, 0.12, 0.03, M.iron, 0, 0.36, 0.3);
  },
  barril(b, M) {
    b.cyl(0.34, 0.34, 1, M.wood, 0, 0.5, 0, null, 14).cyl(0.38, 0.38, 0.5, M.wood, 0, 0.5, 0, null, 14);
    for (const y of [0.15, 0.85]) b.cyl(0.355, 0.355, 0.05, M.iron, 0, y, 0, null, 14);
  },
  sacos(b) {
    for (const [x, z, r] of [[-0.35, 0, 0.1], [0.32, 0.08, -0.2]]) sack(b, x, 0.24, z, r); // el resto, según lo que quede: STOCK
  },
  rueca(b, M) {
    b.add(new THREE.TorusGeometry(0.33, 0.03, 6, 20), M.darkWood, 0, 0.72, 0);
    for (let i = 0; i < 4; i++) b.box(0.64, 0.02, 0.02, M.wood, 0, 0.72, 0, [0, 0, (i * Math.PI) / 4]);
    b.box(0.95, 0.06, 0.2, M.wood, 0.1, 0.36, 0, [0, 0, 0.12]);
    for (const x of [-0.3, 0.5]) for (const z of [-0.09, 0.09]) b.cyl(0.022, 0.03, 0.36, M.darkWood, x, 0.18, z);
    b.box(0.03, 0.8, 0.03, M.darkWood, 0.52, 0.75, 0).ball(0.1, '#d8cfba', 0.52, 1.1, 0, [0.7, 1.3, 0.7]);
  },
  escalera(b, M, room) {
    for (const x of [-0.25, 0.25]) b.box(0.07, room + 0.1, 0.07, M.darkWood, x, room / 2, 0, [0.16, 0, 0]);
    for (let y = 0.3; y < room - 0.1; y += 0.33) b.box(0.5, 0.04, 0.07, M.wood, 0, y, (y - room / 2) * 0.16);
  },
  alfombra(b, M, room, c) { b.box(2, 0.02, 1.3, c, 0, 0.012, 0).box(1.7, 0.022, 1.0, '#a08c66', 0, 0.013, 0).box(1.55, 0.024, 0.86, c, 0, 0.014, 0); },
  red(b, M) {
    b.add(new THREE.PlaneGeometry(2.4, 1.3), M.net, 0, 1.5, 0.05).box(2.5, 0.05, 0.05, M.darkWood, 0, 2.15, 0.05);
    ['#8c3b2f', '#c9b48a', '#48616b'].forEach((c, i) => b.ball(0.1, c, -0.8 + i * 0.75, 0.88, 0.1));
  },
  armas(b, M) {
    b.box(1.6, 0.12, 0.06, M.darkWood, 0, 1.8, 0.02).box(1.6, 0.12, 0.06, M.darkWood, 0, 1.1, 0.02);
    for (let i = 0; i < 3; i++) b.box(0.05, 0.85, 0.015, '#9aa3ab', -0.55 + i * 0.35, 1.4, 0.08).box(0.18, 0.03, 0.03, M.iron, -0.55 + i * 0.35, 1.82, 0.08).cyl(0.018, 0.018, 0.16, '#3b2a20', -0.55 + i * 0.35, 1.92, 0.08);
    b.cyl(0.3, 0.3, 0.05, M.wood, 0.5, 1.45, 0.08, [Math.PI / 2, 0, 0], 18).ball(0.08, M.iron, 0.5, 1.45, 0.11);
  },
  farol(b, M, room) {
    b.box(0.02, 0.5, 0.02, M.iron, 0, room - 0.35, 0).box(0.2, 0.26, 0.2, M.glow, 0, room - 0.72, 0).box(0.26, 0.05, 0.26, M.iron, 0, room - 0.57, 0).box(0.26, 0.04, 0.26, M.iron, 0, room - 0.87, 0);
  },
};

// Lo que queda en el granero, según lo que ha pasado (village.js). Mide desde el centro de la casa: [montón, estante del
// este, estante del sur] están donde dice village-data.js
export const STOCK = {
  poco(b) { sack(b, 1.6, 0.58, -1.88, 0.4); },
  // se llevaron un saco: harina por el suelo hasta la puerta, y el paño roto
  falta(b) {
    for (let i = 0; i < 110; i++) { // un reguero de motas, más espeso junto al montón
      const t = (i / 110) ** 1.5;
      const wide = 0.3 - 0.2 * t;
      const r = 0.018 + ((i * 7) % 11) * 0.0055 * (1 - 0.4 * t);
      b.cyl(r, r, 0.006, i % 3 ? '#8f887a' : '#a39b8a', 1.15 - 3.4 * t + Math.sin(i * 2.4) * wide * 0.6, 0.005, -1.2 + 1.25 * t ** 0.6 + Math.cos(i * 3.9) * wide, [0, i, 0], 6);
    }
    b.add(new THREE.SphereGeometry(0.3, 9, 6), '#8d7b56', 0.95, 0.04, -1.45, [0, 0.7, 0], [1.1, 0.14, 0.7]);
  },
  // ha vuelto el barco: un montón hasta el pecho y los estantes llenos
  lleno(b) {
    for (const [x, y, z, r] of [[1.6, 0.58, -1.88, 0.4], [2.05, 0.6, -1.8, -0.3], [1.15, 0.6, -1.95, 0.2], [1.85, 0.94, -1.85, 0.1], [1.35, 0.95, -1.9, -0.4], [1.6, 1.28, -1.88, 0.3]]) sack(b, x, y, z, r);
    for (const y of [0.35, 0.95, 1.55]) {
      for (const d of [-0.7, 0, 0.7]) if (y > 0.4 || d) sack(b, 2.05, y + 0.25, 0.6 + d, 1.57 + d * 0.3);
      for (const d of [-0.68, 0.02, 0.7]) sack(b, 0.2 + d, y + 0.25, 2.35, d * 0.4);
    }
    b.box(0.9, 0.36, 0.55, '#7a6244', -0.4, 0.7, -2.1);
  },
};
