// La forma de cada animal (sim/wildlife-data.js), por piezas: cuerpo, cabeza con su cuello, pata, rabo y, si lleva, cuernos o alas.
// Cada pieza es una sola malla con los colores dentro, y views/wildlife-view.js la repite tantas veces como animales haya.
// Todos miran hacia -Z, como Maren.
//
//   leg:    lo que mide la pata         hips: dónde va cada una [x, z]
//   neck:   dónde se dobla el cuello, respecto al cuerpo [y, z]        graze: cuánto baja para comer
//   tail:   dónde nace el rabo [y, z]   wag: si lo menea
//   tints:  se reparten entre los del grupo, para que no salgan iguales
//   hop:    va a saltos                 horns: solo los llevan algunos ('macho') 

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch } from '../batch.js';

const color = (c) => new THREE.Color(c);
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return s - Math.floor(s); };

// Un bulto redondeado a lo largo del cuerpo. line: [z, radio, alto] de atrás hacia delante o al revés.
// back / belly: colores de arriba y de abajo. blot(x, y, z): otro color para las manchas, o null
function trunk({ line, wide = 0.85, base, back = base, belly = base, blot = null, lumps = 0, seg = 20 }) {
  const curve = new THREE.CatmullRomCurve3(line.map(([z, r, y = 0]) => new THREE.Vector3(r, y, z))).getPoints(line.length * 4);
  const pos = [];
  const tint = [];
  const uv = [];
  const index = [];
  const [cb, ck, cl] = [color(base), color(back), color(belly)];
  const mix = new THREE.Color();
  curve.forEach((p, i) => {
    const r = Math.max(0.001, p.x);
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const up = Math.cos(a);
      const bump = lumps ? 1 + lumps * (hash(Math.round(p.z * 9), k % seg, 3) - 0.5) : 1;
      const x = Math.sin(a) * r * wide * bump;
      const y = p.y + up * r * bump;
      pos.push(x, y, p.z);
      uv.push(k / seg, i / curve.length);
      mix.copy(cb).lerp(ck, Math.max(0, Math.min(1, (up - 0.35) / 0.4))).lerp(cl, Math.max(0, Math.min(1, (-up - 0.35) / 0.4)));
      const b = blot?.(x, y, p.z);
      if (b) mix.set(b);
      mix.multiplyScalar(0.9 + 0.14 * hash(i, k % seg, 1)); // mechones
      tint.push(mix.r, mix.g, mix.b);
    }
  });
  const n = seg + 1;
  for (let i = 0; i < curve.length - 1; i++) for (let k = 0; k < seg; k++) index.push(i * n + k, i * n + k + 1, (i + 1) * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k);
  // que las caras miren hacia fuera vaya la línea en el sentido que vaya
  if (line.at(-1)[0] > line[0][0]) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const paint = new THREE.Material(); // solo sirve para juntar: el de verdad lo pone la vista
// Piezas sueltas (con Batch) más los bultos ya hechos, en una sola geometría
function piece(build, ...extra) {
  const b = new Batch(paint);
  build?.(b);
  const parts = [...extra];
  if (build) parts.push(b.build().children[0].geometry);
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return mergeGeometries(parts.map((g) => (g.index.array instanceof Uint32Array ? g : g.setIndex([...g.index.array]))));
}

const eyes = (b, x, y, z, r = 0.014) => { for (const s of [-1, 1]) b.ball(r, '#0d0b0a', s * x, y, z); };
const cone = (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg);
// Pata: muslo, caña y pezuña
const leg = (h, thigh, shin, coat, low, hoof) => piece((b) => {
  b.ball(thigh, coat, 0, 0.02, 0, [0.7, 1.6, 1]).cyl(thigh * 0.62, shin, h * 0.55, coat, 0, -h * 0.25, 0, null, 7).cyl(shin, shin * 0.85, h * 0.48, low, 0, -h * 0.7, 0, null, 7).cyl(shin * 1.05, shin * 1.3, h * 0.09, hoof, 0, -h * 0.955, 0, null, 7);
});
const four = (x, front, back) => [[-x, front], [x, front], [-x, back], [x, back]];

export const MODELS = {
  ciervo: () => ({
    leg: 0.78, hips: four(0.13, -0.36, 0.42), neck: [0.16, -0.42], graze: 1.95, tail: [0.2, 0.62],
    tints: ['#ffffff', '#e2cdb6', '#f3dfc8', '#cdb9a4'],
    body: piece(null, trunk({ line: [[0.66, 0.02, 0.1], [0.6, 0.14, 0.08], [0.42, 0.22, 0.06], [0.1, 0.225, 0.02], [-0.22, 0.235, 0.03], [-0.46, 0.17, 0.09], [-0.56, 0.05, 0.12]], wide: 0.8, base: '#7a5233', back: '#5c3b24', belly: '#a98a68' })),
    head: piece((b) => {
      b.ball(0.095, '#7a5233', 0, 0.52, -0.27, [0.8, 0.95, 1.1]).cyl(0.036, 0.075, 0.24, '#8a6242', 0, 0.475, -0.42, [-1.3, 0, 0], 9).ball(0.034, '#1a1412', 0, 0.45, -0.54, [1, 0.8, 0.8]);
      for (const s of [-1, 1]) b.ball(0.06, '#8a6242', s * 0.13, 0.6, -0.2, [1.5, 0.62, 0.4]);
      eyes(b, 0.07, 0.545, -0.33, 0.017);
    }, trunk({ line: [[0, 0.02, -0.12], [-0.02, 0.15, 0], [-0.13, 0.115, 0.24], [-0.22, 0.085, 0.45], [-0.26, 0.05, 0.55]], base: '#7a5233', back: '#5c3b24', belly: '#93704e', seg: 14 })),
    horns: piece((b) => {
      for (const s of [-1, 1]) {
        b.cyl(0.014, 0.022, 0.34, '#6d5b45', s * 0.11, 0.76, -0.17, [0.35, 0, -s * 0.42], 6).cyl(0.009, 0.015, 0.3, '#7d6a52', s * 0.2, 1.03, -0.15, [-0.35, 0, -s * 0.18], 6);
        for (const [y, x, z, h, r] of [[0.7, 0.09, -0.27, 0.17, -0.9], [0.9, 0.18, -0.2, 0.15, -0.8], [1.03, 0.26, -0.12, 0.17, 0.5]]) b.cyl(0.004, 0.012, h, '#a08c70', s * x, y + 0.05, z, [r, 0, -s * 0.5], 5);
      }
    }),
    male: 3, // uno de cada tantos lleva cuernos
    legs: leg(0.78, 0.115, 0.03, '#6f4a2e', '#5a3c26', '#17120f'),
    tailGeo: piece((b) => b.ball(0.06, '#d8c8b0', 0, -0.06, 0.03, [0.8, 1.6, 0.6])),
  }),
  conejo: () => ({
    leg: 0.1, hips: four(0.055, -0.1, 0.09), neck: [0.05, -0.12], graze: 0.75, hop: true,
    tints: ['#ffffff', '#c9b69c', '#a7a09a', '#e6d2b8'],
    body: piece((b) => b.ball(0.045, '#e4ddd0', 0, 0.09, 0.19), trunk({ line: [[0.19, 0.01, 0.05], [0.15, 0.09, 0.05], [0.04, 0.115, 0.05], [-0.08, 0.085, 0.04], [-0.15, 0.03, 0.05]], wide: 0.9, base: '#8a7763', back: '#6d5c4b', belly: '#c9bca8', seg: 14 })),
    head: piece((b) => {
      b.ball(0.068, '#8a7763', 0, 0.08, -0.045, [0.85, 0.95, 1.2]).ball(0.02, '#c9a79a', 0, 0.065, -0.125);
      for (const s of [-1, 1]) b.ball(0.03, '#7a6856', s * 0.032, 0.2, 0.01, [0.6, 2.9, 0.4]).ball(0.018, '#b98f82', s * 0.034, 0.2, -0.004, [0.5, 3.4, 0.3]);
      eyes(b, 0.052, 0.095, -0.075, 0.013);
    }),
    legs: piece((b) => b.ball(0.036, '#7a6856', 0, -0.03, 0, [0.7, 1.3, 1]).ball(0.024, '#a8977f', 0, -0.08, -0.025, [0.8, 0.7, 1.9])),
  }),
  zorro: () => ({
    leg: 0.3, hips: four(0.075, -0.2, 0.24), neck: [0.07, -0.25], graze: 1.2, tail: [0.06, 0.34],
    tints: ['#ffffff', '#e8c9ad'],
    body: piece(null, trunk({ line: [[0.36, 0.02, 0.05], [0.3, 0.085, 0.04], [0.12, 0.105, 0.01], [-0.14, 0.12, 0.01], [-0.28, 0.09, 0.05], [-0.34, 0.03, 0.07]], wide: 0.82, base: '#a2521f', back: '#8a4219', belly: '#cdbfae', seg: 16 })),
    head: piece((b) => {
      b.ball(0.08, '#a2521f', 0, 0.14, -0.13, [1, 0.88, 1.05]).cyl(0.014, 0.05, 0.16, '#b5682f', 0, 0.115, -0.245, [-1.45, 0, 0], 8).ball(0.045, '#d8ccba', 0, 0.09, -0.19, [1.1, 0.6, 1.3]).ball(0.016, '#0f0c0b', 0, 0.112, -0.33);
      for (const s of [-1, 1]) b.add(cone(0.036, 0.1, 5), '#2a1a12', s * 0.055, 0.235, -0.1, [0, 0, -s * 0.2], [1, 1, 0.55]);
      eyes(b, 0.05, 0.155, -0.2, 0.012);
    }, trunk({ line: [[0.02, 0.02, -0.03], [-0.02, 0.09, 0], [-0.1, 0.075, 0.09], [-0.15, 0.03, 0.14]], base: '#a2521f', belly: '#d8ccba', seg: 12 })),
    legs: leg(0.3, 0.062, 0.019, '#944819', '#1d1512', '#14100e'),
    tailGeo: piece(null, trunk({ line: [[0, 0.02, 0], [0.12, 0.055, -0.05], [0.28, 0.075, -0.11], [0.4, 0.06, -0.13], [0.5, 0.005, -0.13]], base: '#9a4c1c', blot: (x, y, z) => (z > 0.4 ? '#ded5c6' : null), seg: 12 })),
  }),
  jabali: () => ({
    leg: 0.38, hips: four(0.15, -0.3, 0.36), neck: [0.08, -0.36], graze: 0.75, tail: [0.12, 0.54],
    tints: ['#ffffff', '#c9b8a6', '#a89a8d'],
    body: piece((b) => {
      for (let i = 0; i < 11; i++) b.add(cone(0.028, 0.14, 4), '#15100d', 0, 0.36 - Math.abs(i - 3) * 0.013, -0.4 + i * 0.07, [0.7, 0, 0], [0.5, 1, 1]); // cerdas del lomo
    }, trunk({ line: [[0.56, 0.02, 0.08], [0.5, 0.17, 0.06], [0.24, 0.25, 0.03], [-0.08, 0.29, 0.05], [-0.34, 0.27, 0.07], [-0.5, 0.12, 0.05]], wide: 0.76, base: '#3a2d24', back: '#241b16', belly: '#54433a', lumps: 0.1 })),
    head: piece((b) => {
      b.cyl(0.062, 0.115, 0.28, '#3a2d24', 0, -0.06, -0.36, [-1.75, 0, 0], 10).cyl(0.06, 0.06, 0.03, '#5c463e', 0, -0.09, -0.5, [-1.75, 0, 0], 10);
      for (const s of [-1, 1]) {
        b.add(cone(0.055, 0.13, 5), '#2a201a', s * 0.12, 0.17, -0.12, [-0.2, 0, -s * 0.45], [1, 1, 0.5]);
        b.add(cone(0.014, 0.11, 5), '#e3dac6', s * 0.075, -0.05, -0.44, [-0.25, 0, -s * 0.35]); // colmillos
        b.ball(0.012, '#8a5a30', s * 0.092, 0.05, -0.235);
      }
    }, trunk({ line: [[0.06, 0.05, 0], [0, 0.2, 0.01], [-0.14, 0.18, 0], [-0.27, 0.12, -0.03], [-0.34, 0.03, -0.04]], wide: 0.8, base: '#3a2d24', back: '#241b16', belly: '#54433a', lumps: 0.08, seg: 16 })),
    legs: leg(0.38, 0.105, 0.036, '#30251e', '#1f1813', '#0f0c0a'),
    tailGeo: piece((b) => b.cyl(0.008, 0.014, 0.2, '#2a201a', 0, -0.09, 0.02, [-0.2, 0, 0], 5).ball(0.02, '#15100d', 0, -0.2, 0.04, [1, 1.6, 1])),
  }),
  pato: () => ({
    leg: 0, wings: true, hips: [[-0.1, 0], [0.1, 0]], neck: [0.13, -0.15], graze: 0.9,
    tints: ['#ffffff', '#d9c4a4', '#bda88c'],
    body: piece((b) => b.add(cone(0.05, 0.13, 6), '#2f2620', 0, 0.17, 0.27, [1.15, 0, 0], [1.4, 1, 0.5]), trunk({ line: [[0.27, 0.01, 0.15], [0.2, 0.08, 0.12], [0.04, 0.125, 0.09], [-0.12, 0.11, 0.08], [-0.21, 0.03, 0.11]], wide: 1.05, base: '#7d7468', back: '#5e4f41', belly: '#a89f92', seg: 14 })),
    head: piece((b) => {
      b.cyl(0.032, 0.05, 0.16, '#5b3a28', 0, 0.06, -0.01, [-0.15, 0, 0], 9).cyl(0.036, 0.038, 0.02, '#d8d2c4', 0, 0.125, -0.02, null, 9).ball(0.052, '#23402f', 0, 0.175, -0.035, [0.88, 0.95, 1.1]).ball(0.03, '#b98a3a', 0, 0.16, -0.105, [0.85, 0.35, 1.6]);
      eyes(b, 0.042, 0.188, -0.06, 0.008);
    }),
    legs: piece((b) => b.ball(0.11, '#6b5d4e', 0, 0, 0.04, [0.32, 0.72, 1.6]).ball(0.05, '#2f4a63', 0, 0.01, 0.11, [0.36, 0.7, 1.1])),
  }),
  oveja: () => ({
    leg: 0.36, hips: four(0.13, -0.24, 0.28), neck: [0.14, -0.34], graze: 1.25, tail: [0.12, 0.44],
    tints: ['#ffffff', '#efe6d6', '#ddd3c2', '#8d8078'],
    body: piece((b) => {
      for (let i = 0; i < 34; i++) { // vellones
        const a = hash(i, 1, 1) * Math.PI * 2;
        const z = -0.32 + hash(i, 2, 1) * 0.68;
        const r = 0.215 * (1 - Math.abs(z - 0.02) * 0.75);
        b.ball(0.075 + hash(i, 3, 1) * 0.035, i % 3 ? '#bfb5a2' : '#a89d8a', Math.sin(a) * r, 0.08 + Math.cos(a) * r, z, [1, 0.9, 1.1]);
      }
    }, trunk({ line: [[0.45, 0.03, 0.09], [0.36, 0.2, 0.08], [0.1, 0.275, 0.07], [-0.18, 0.265, 0.08], [-0.36, 0.17, 0.12], [-0.43, 0.03, 0.14]], base: '#c3b9a6', belly: '#94897a', lumps: 0.16 })),
    head: piece((b) => {
      b.ball(0.115, '#bfb5a2', 0, 0.05, -0.02, [1, 1, 0.9]).ball(0.088, '#3b322c', 0, 0.08, -0.12, [0.85, 0.95, 1.1]).cyl(0.045, 0.072, 0.16, '#3b322c', 0, 0.04, -0.21, [-1.15, 0, 0], 9).ball(0.06, '#b8ae9b', 0, 0.155, -0.08, [1, 0.6, 1]);
      for (const s of [-1, 1]) b.ball(0.05, '#332b26', s * 0.115, 0.09, -0.08, [1.5, 0.42, 0.7]);
      eyes(b, 0.068, 0.1, -0.17, 0.013);
    }),
    legs: leg(0.36, 0.085, 0.026, '#b0a693', '#332b26', '#171210'),
    tailGeo: piece((b) => b.ball(0.05, '#b5ab98', 0, -0.07, 0.02, [0.8, 1.9, 0.7])),
  }),
  vaca: () => ({
    leg: 0.68, hips: four(0.21, -0.5, 0.56), neck: [0.2, -0.62], graze: 1.5, tail: [0.3, 0.82],
    tints: ['#a88a72', '#ffffff', '#f1e4d6', '#cbbcae'], // la primera, Ventura, es la parda
    body: piece((b) => b.ball(0.13, '#c9998a', 0, -0.24, 0.42, [1.1, 0.75, 1.1]), trunk({
      line: [[0.84, 0.03, 0.18], [0.76, 0.27, 0.12], [0.46, 0.36, 0.06], [0.05, 0.385, 0], [-0.35, 0.36, 0.03], [-0.62, 0.28, 0.1], [-0.76, 0.1, 0.16]], wide: 0.8, base: '#cdbfae', belly: '#d6cabb', seg: 28,
      blot: (x, y, z) => (Math.sin(x * 5.2 + 1.4) + Math.sin(z * 4.6 + x * 3) + Math.sin(y * 5 + z * 2.2) > 0.35 ? '#4a2f20' : null),
    })),
    head: piece((b) => {
      b.ball(0.15, '#4a2f20', 0, 0.2, -0.34, [0.85, 0.9, 1.05]).cyl(0.085, 0.125, 0.3, '#cdbfae', 0, 0.11, -0.5, [-1.05, 0, 0], 11).ball(0.095, '#b98f82', 0, 0.045, -0.62, [1.05, 0.8, 0.75]);
      for (const s of [-1, 1]) {
        b.ball(0.075, '#4a2f20', s * 0.2, 0.24, -0.27, [1.5, 0.55, 0.45]).cyl(0.012, 0.03, 0.2, '#c9bfa8', s * 0.17, 0.38, -0.29, [0, 0, -s * 0.75], 7);
        b.ball(0.014, '#2a1c17', s * 0.045, 0.055, -0.695);
      }
      eyes(b, 0.118, 0.225, -0.42, 0.02);
    }, trunk({ line: [[0.12, 0.05, 0], [0.04, 0.27, 0.02], [-0.12, 0.2, 0.1], [-0.28, 0.14, 0.18], [-0.36, 0.05, 0.2]], wide: 0.68, base: '#4a2f20', belly: '#6b4c39', seg: 18 })),
    legs: leg(0.68, 0.16, 0.05, '#cdbfae', '#c0b19f', '#2a221c'),
    tailGeo: piece((b) => b.cyl(0.014, 0.024, 0.6, '#b8a996', 0, -0.3, 0.04, [-0.08, 0, 0], 6).ball(0.05, '#3a261b', 0, -0.63, 0.07, [0.8, 1.9, 0.8])),
  }),
  cerdo: () => ({
    leg: 0.27, hips: four(0.14, -0.27, 0.32), neck: [0.05, -0.37], graze: 0.65, tail: [0.12, 0.48],
    tints: ['#ffffff', '#ecd0c4', '#b9a49c', '#f4ded6'],
    body: piece(null, trunk({ line: [[0.52, 0.03, 0.05], [0.46, 0.19, 0.05], [0.2, 0.265, 0.02], [-0.12, 0.265, 0.02], [-0.36, 0.21, 0.05], [-0.47, 0.06, 0.06]], wide: 0.86, base: '#c08f80', back: '#b58374', belly: '#a5786b', blot: (x, y, z) => (Math.sin(z * 7 + 2) + Math.sin(x * 8 + y * 5) > 1.25 ? '#4b3a35' : null) })),
    head: piece((b) => {
      b.ball(0.165, '#c08f80', 0, 0.05, -0.09, [0.88, 0.92, 1]).cyl(0.068, 0.1, 0.15, '#c4958a', 0, 0.01, -0.25, [-1.5, 0, 0], 11).cyl(0.07, 0.07, 0.028, '#a8726a', 0, 0.004, -0.33, [-1.5, 0, 0], 12);
      for (const s of [-1, 1]) b.add(cone(0.07, 0.15, 5), '#b07c70', s * 0.105, 0.19, -0.13, [-0.9, 0, -s * 0.3], [1, 1, 0.4]).ball(0.013, '#4a2f2b', s * 0.025, 0.006, -0.342);
      eyes(b, 0.095, 0.1, -0.205, 0.013);
    }),
    legs: leg(0.27, 0.095, 0.04, '#bb8a7c', '#a87a6e', '#3a2a26'),
    tailGeo: piece((b) => b.add(new THREE.TorusGeometry(0.035, 0.011, 6, 12), '#b58374', 0, 0.03, 0.03, [0, 1.1, 0])),
  }),
  gallina: () => ({
    leg: 0.17, hips: [[-0.05, 0], [0.05, 0]], neck: [0.17, -0.13], graze: 1.75, peck: true,
    tints: ['#ffffff', '#e9dcc4', '#8f7462', '#d9b592', '#c9c2b6'],
    body: piece((b) => {
      b.add(cone(0.1, 0.24, 6), '#6f4a30', 0, 0.21, 0.2, [0.9, 0, 0]);
      for (const s of [-1, 1]) b.ball(0.1, '#7d5539', s * 0.12, 0.11, 0.03, [0.35, 0.75, 1.2]);
    }, trunk({ line: [[0.2, 0.02, 0.13], [0.13, 0.11, 0.1], [0, 0.135, 0.09], [-0.12, 0.1, 0.12], [-0.18, 0.02, 0.15]], base: '#a47650', back: '#8a5a34', belly: '#c2a07c', seg: 14 })),
    head: piece((b) => {
      b.cyl(0.045, 0.075, 0.17, '#a47650', 0, 0.05, -0.03, [-0.35, 0, 0], 8).ball(0.058, '#a47650', 0, 0.15, -0.07).add(cone(0.022, 0.07, 5), '#c79a45', 0, 0.145, -0.15, [-Math.PI / 2, 0, 0]).box(0.015, 0.05, 0.07, '#9c2f28', 0, 0.215, -0.06).ball(0.02, '#9c2f28', 0, 0.09, -0.125, [0.6, 1.3, 0.6]);
      eyes(b, 0.05, 0.165, -0.095, 0.009);
    }),
    legs: piece((b) => b.cyl(0.012, 0.011, 0.15, '#b0803a', 0, -0.085, 0, null, 5).box(0.06, 0.012, 0.08, '#b0803a', 0, -0.164, -0.02)),
  }),
  perro: () => ({
    leg: 0.36, hips: four(0.095, -0.24, 0.26), neck: [0.1, -0.29], graze: 1.1, tail: [0.12, 0.36], wag: true,
    tints: ['#ffffff', '#a8907a', '#5f5550'],
    body: piece(null, trunk({ line: [[0.39, 0.02, 0.09], [0.33, 0.105, 0.06], [0.14, 0.12, 0.03], [-0.14, 0.155, 0], [-0.31, 0.12, 0.05], [-0.39, 0.03, 0.09]], wide: 0.82, base: '#6e5138', back: '#3c2b20', belly: '#a58d70', lumps: 0.07 })),
    head: piece((b) => {
      b.ball(0.1, '#6e5138', 0, 0.2, -0.15, [0.92, 0.9, 1]).cyl(0.036, 0.062, 0.16, '#8a6c4e', 0, 0.165, -0.275, [-1.45, 0, 0], 9).ball(0.022, '#0f0c0b', 0, 0.185, -0.355, [1.1, 0.8, 0.8]).ball(0.05, '#a58d70', 0, 0.135, -0.24, [0.8, 0.5, 1.4]);
      for (const s of [-1, 1]) b.ball(0.05, '#33251c', s * 0.09, 0.22, -0.12, [0.45, 1.3, 0.8]);
      eyes(b, 0.056, 0.225, -0.225, 0.014);
    }, trunk({ line: [[0.04, 0.03, -0.03], [-0.01, 0.125, 0], [-0.1, 0.095, 0.12], [-0.16, 0.04, 0.2]], base: '#6e5138', back: '#3c2b20', belly: '#a58d70', seg: 14 })),
    legs: leg(0.36, 0.078, 0.024, '#5f4530', '#8a6c4e', '#2a1f18'),
    tailGeo: piece(null, trunk({ line: [[0, 0.028, 0], [0.12, 0.036, 0.09], [0.22, 0.034, 0.19], [0.27, 0.004, 0.28]], base: '#4a3526', belly: '#a58d70', seg: 10 })),
  }),
  gato: () => ({
    leg: 0.18, hips: four(0.05, -0.13, 0.14), neck: [0.05, -0.16], graze: 0.8, tail: [0.05, 0.2],
    tints: ['#ffffff', '#8b8f96', '#d3a06e'],
    body: piece(null, trunk({ line: [[0.22, 0.01, 0.04], [0.18, 0.066, 0.03], [0.02, 0.078, 0.005], [-0.13, 0.068, 0.02], [-0.2, 0.02, 0.05]], wide: 0.85, base: '#8d8c8a', back: '#5d5c5c', belly: '#b9b5ae', seg: 14, blot: (x, y, z) => (Math.sin(z * 62) > 0.62 && y > 0 ? '#4d4c4c' : null) })),
    head: piece((b) => {
      b.ball(0.062, '#8d8c8a', 0, 0.09, -0.06, [1, 0.9, 0.95]).ball(0.028, '#c4c0b8', 0, 0.072, -0.112, [1, 0.7, 0.8]).ball(0.008, '#a06a62', 0, 0.082, -0.134);
      for (const s of [-1, 1]) b.add(cone(0.026, 0.055, 4), '#6d6c6b', s * 0.036, 0.158, -0.05, [0, 0, -s * 0.2], [1, 1, 0.5]).ball(0.0095, '#a8a24a', s * 0.026, 0.1, -0.112).ball(0.005, '#0d0b0a', s * 0.026, 0.1, -0.12);
      b.cyl(0.04, 0.056, 0.1, '#8d8c8a', 0, 0.03, -0.015, [-0.5, 0, 0], 9);
    }),
    legs: leg(0.18, 0.04, 0.015, '#7c7b7a', '#8d8c8a', '#b9b5ae'),
    tailGeo: piece(null, trunk({ line: [[0, 0.018, 0], [0.09, 0.019, 0.08], [0.12, 0.018, 0.19], [0.1, 0.003, 0.28]], base: '#6d6c6b', seg: 8 })),
  }),
};
