// Una casa por fuera: paredes con el hueco de la puerta, ventanas, entramado, tejado, chimenea y los
// detalles que la hacen distinta (porche, cobertizo, redes, veleta...). Los datos: sim/village-data.js

import * as THREE from 'three';
import { WALL, DOOR, DOOR_HEIGHT, FLOOR, porchPosts, awningPosts } from './sim/village.js';

const FACES = { n: [0, -1, Math.PI], s: [0, 1, 0], e: [1, 0, Math.PI / 2], w: [-1, 0, -Math.PI / 2] };

// Prisma triangular (hastial): base "width", altura "height", grosor "length" en Z. UV en metros
function gable(width, height, length) {
  const shape = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, height)]);
  return new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2);
}

// b: piezas de fuera; bi: piezas de dentro (solo se dibujan de cerca); W, R: materiales de pared y tejado
export function buildHouse(b, bi, h, M, W, R, baseY) {
  const loft = h.loft ?? 0;
  const tall = h.h + loft;
  for (const [side, [nx, nz, turn]] of Object.entries(FACES)) {
    const len = nx ? h.d : h.w;
    const place = (batch) => batch.at(h.x + nx * (h.w / 2), baseY, h.z + nz * (h.d / 2), turn);
    place(b); place(bi);
    // --- pared --- (z = 0 es la cara de fuera)
    const wall = (x, w, y0, y1) => b.box(w, y1 - y0, WALL, W, x, (y0 + y1) / 2, -WALL / 2);
    if (side === h.door) {
      const rest = (len - DOOR) / 2;
      for (const s of [-1, 1]) {
        wall(s * (DOOR + rest) / 2, rest, 0, tall);
        b.box(rest, 0.6, 0.1, M.stone, s * (DOOR + rest) / 2, 0.24, 0.04);
        b.box(0.12, DOOR_HEIGHT, WALL + 0.1, M.darkWood, s * (DOOR / 2 + 0.03), DOOR_HEIGHT / 2, -WALL / 2);
      }
      wall(0, DOOR, DOOR_HEIGHT, tall);
      b.box(DOOR + 0.35, 0.16, WALL + 0.12, M.darkWood, 0, DOOR_HEIGHT + 0.05, -WALL / 2);
      b.box(DOOR + 0.3, 0.14, 0.7, M.stone, 0, 0.03, 0.3);
    } else {
      wall(0, len, 0, tall);
      b.box(len + 0.1, 0.6, 0.1, M.stone, 0, 0.24, 0.04);
    }

    // --- entramado de madera ---
    const beam = (w, hh, x, y, rz = 0) => b.box(w, hh, 0.09, M.darkWood, x, y, 0.02, [0, 0, rz]);
    if (h.beams !== 'vigas') for (const s of [-1, 1]) beam(0.2, tall, s * (len / 2 - 0.08), tall / 2);
    beam(len + 0.1, 0.18, 0, tall - 0.09);
    if (loft) beam(len + 0.1, 0.22, 0, h.h);
    if (h.beams === 'cruz') {
      for (const s of [-1, 1]) {
        const x = s * (len / 2 - 0.62);
        beam(0.12, Math.hypot(0.9, 1.4), x, h.h - 0.95, s * -0.57);
        beam(0.13, tall, s * (len / 2 - 1.12), tall / 2);
      }
    }
    if (h.beams === 'vigas') for (let x = -len / 2 + 0.5; x < len / 2; x += 0.95) b.box(0.13, 0.13, 0.34, M.darkWood, x, tall - 0.2, 0.08);

    // --- ventanas ---
    const windowAt = (x, y, w, hh, inner) => {
      b.box(w + 0.2, hh + 0.2, 0.08, M.darkWood, x, y, 0.03);
      b.box(w, hh, 0.06, M.glass, x, y, 0.07);
      b.box(0.05, hh, 0.1, M.darkWood, x, y, 0.09);
      b.box(w, 0.05, 0.1, M.darkWood, x, y, 0.09);
      b.box(w + 0.3, 0.07, 0.24, M.darkWood, x, y - hh / 2 - 0.12, 0.1);
      if (!inner) return;
      for (const s of [-1, 1]) b.box(w * 0.42, hh + 0.14, 0.05, h.doorColor, x + s * (w * 0.72 + 0.06), y, 0.04); // contraventanas
      bi.box(w + 0.16, hh + 0.16, 0.05, M.darkWood, x, y, -WALL - 0.01);
      bi.box(w, hh, 0.04, M.pane, x, y, -WALL - 0.03);
      bi.box(0.04, hh, 0.05, M.darkWood, x, y, -WALL - 0.05);
      bi.box(w, 0.04, 0.05, M.darkWood, x, y, -WALL - 0.05);
    };
    // en los datos, la posición va de oeste a este (o de norte a sur); vista de frente puede ir al revés
    const flip = side === 'n' || side === 'e' ? -1 : 1;
    for (const x of h.windows[side] ?? []) windowAt(x * flip, 1.6, 0.8, 0.8, true);
    if (loft) for (const x of len > 6 ? [-1.5, 1.5] : [0]) windowAt(x, h.h + loft / 2 - 0.05, 0.6, 0.75, false);
  }

  // --- suelo y techo ---
  b.at(h.x, baseY, h.z);
  b.box(h.w - 0.02, 0.3, h.d - 0.02, M.floor, 0, FLOOR - 0.15, 0);
  b.box(h.w - WALL, 0.08, h.d - WALL, M.wood, 0, h.h + 0.02, 0);
  const across = h.w >= h.d;
  for (let k = -2; k <= 2; k++) {
    if (across) bi.at(h.x, baseY, h.z).box(0.16, 0.2, h.d - WALL * 2, M.darkWood, (k * h.w) / 5.6, h.h - 0.11, 0);
    else bi.at(h.x, baseY, h.z).box(h.w - WALL * 2, 0.2, 0.16, M.darkWood, 0, h.h - 0.11, (k * h.d) / 5.6);
  }

  // --- tejado --- (cumbrera a lo largo del lado más largo; se construye a lo largo de Z y se gira)
  const span = across ? h.d : h.w;
  const length = across ? h.w : h.d;
  b.at(h.x, baseY + tall, h.z, across ? Math.PI / 2 : 0);
  const thick = h.roof[0] === 'paja' ? 0.3 : 0.12;
  const eave = 0.45;
  const slope = Math.atan2(h.rise, span / 2);
  const run = (span / 2 + eave) / Math.cos(slope);
  for (const s of [-1, 1]) {
    const mid = (span / 2 + eave) / 2;
    b.box(run, thick, length + 0.9, R, s * mid, h.rise - Math.tan(slope) * mid + thick / 2 / Math.cos(slope), 0, [0, 0, -s * slope]);
    for (const e of [-1, 1]) b.box(run, 0.16, 0.07, M.darkWood, s * mid, h.rise - Math.tan(slope) * mid - 0.03, e * (length / 2 + 0.43), [0, 0, -s * slope]);
  }
  for (const e of [-1, 1]) b.add(gable(span, h.rise, WALL), W, 0, 0, e * (length / 2 - WALL / 2));
  if (h.roof[0] === 'paja') b.cyl(0.24, 0.24, length + 0.95, R, 0, h.rise + thick * 1.1, 0, [Math.PI / 2, 0, 0], 10);
  else b.box(0.24, 0.12, length + 0.95, M.darkWood, 0, h.rise + thick + 0.05, 0);
  if (!h.windows.none) for (const e of [-1, 1]) b.box(0.5, 0.5, 0.06, M.darkWood, 0, h.rise * 0.42, e * (length / 2 + 0.02), [0, 0, Math.PI / 4]);

  // --- chimenea --- sale justo encima del fuego
  const smoke = [];
  if (h.chimney) {
    const [, fx, fz] = h.inside.find(([t]) => t === 'hogar' || t === 'fragua');
    const w = h.bigChimney ? 1.15 : 0.7;
    const top = tall + h.rise + 0.7;
    b.at(h.x + fx, baseY, h.z + fz);
    b.box(w, top - h.h, w, M.stone, 0, (top + h.h) / 2, 0);
    b.box(w + 0.2, 0.16, w + 0.2, M.stone, 0, top, 0);
    b.cyl(0.13, 0.16, 0.35, '#7a4a3a', 0, top + 0.22, 0);
    smoke.push({ x: h.x + fx, y: baseY + top + 0.4, z: h.z + fz, size: h.bigChimney ? 1.5 : 1 });
  }
  addExtras(b, h, M, R, baseY, tall);
  return smoke;
}

function addExtras(b, h, M, R, y, tall) {
  if (h.porch) {
    for (const p of porchPosts(h)) b.at(p.x, y, p.z).box(0.14, 2.4, 0.14, M.darkWood, 0, 1.2, 0);
    // tejadillo inclinado sobre la puerta (esta casa tiene la puerta al este)
    b.at(h.x + h.w / 2, y, h.z);
    b.box(1.5, 0.12, 3.7, R, 0.6, 2.56, 0, [0, 0, -0.2]).box(0.1, 0.12, 3.5, M.darkWood, 1, 2.41, 0);
    b.box(0.42, 0.07, 1.3, M.wood, 0.32, 0.5, 2.1); // banco junto a la pared
    for (const z of [1.6, 2.6]) b.box(0.34, 0.46, 0.08, M.darkWood, 0.32, 0.24, z);
    b.cyl(0.17, 0.13, 0.28, '#8a5a44', 0.35, 0.15, -1.25).ball(0.2, '#4c6640', 0.35, 0.42, -1.25, [1, 0.8, 1]);
  }
  if (h.awning) { // cobertizo donde Bram enseña lo que vende
    const [p, q] = awningPosts(h);
    for (const { x, z } of [p, q]) b.at(x, y, z).box(0.15, 2.3, 0.15, M.darkWood, 0, 1.15, 0);
    b.at((p.x + q.x) / 2, y, h.z + h.d / 2);
    b.box(q.x - p.x + 0.7, 0.09, 2.95, M.planks, 0, 2.62, 1.35, [0.17, 0, 0]).box(q.x - p.x + 0.3, 0.14, 0.12, M.darkWood, 0, 2.33, 2.5);
    for (let i = 0; i < 4; i++) b.box(0.05, 0.42, 0.05, M.iron, -1.2 + i * 0.5, 2.05, 2.5); // herramientas colgadas
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.11, 0.025, 6, 14, Math.PI * 1.5), M.iron, 1.0 + i * 0.32, 2.12, 2.52, [0, 0, 0.8]);
  }
  if (h.nets) { // redes, remos y boyas en la pared del sur
    b.at(h.x, y, h.z + h.d / 2);
    b.add(new THREE.PlaneGeometry(2.2, 1.5), M.net, -1.6, 1.6, 0.12);
    for (const x of [-0.25, 0.05]) b.box(0.06, 2.5, 0.04, M.wood, x, 1.3, 0.12, [0, 0, 0.05]).box(0.17, 0.6, 0.03, M.wood, x + 0.06, 0.35, 0.12, [0, 0, 0.05]);
    ['#8c3b2f', '#c9b48a', '#48616b', '#8c3b2f'].forEach((c, i) => b.ball(0.13, c, -2.5 + i * 0.55, 0.75 - (i % 2) * 0.12, 0.2));
  }
  if (h.vane) { // veleta con forma de flecha
    b.at(h.x - 2, y + tall + h.rise, h.z);
    b.cyl(0.025, 0.035, 1.5, M.iron, 0, 0.8, 0).box(1, 0.05, 0.03, M.iron, 0, 1.5, 0, [0, 0.6, 0]);
    b.add(new THREE.ConeGeometry(0.11, 0.26, 4), M.iron, Math.cos(0.6) * 0.55, 1.5, -Math.sin(0.6) * 0.55, [0, 0.6, -Math.PI / 2]);
    b.box(0.28, 0.24, 0.02, M.iron, -Math.cos(0.6) * 0.45, 1.5, Math.sin(0.6) * 0.45, [0, 0.6, 0]);
  }
  if (h.lantern) { // el farol que el farero veía desde lo alto
    b.at(h.x + h.w / 2, y, h.z);
    b.box(0.5, 0.05, 0.05, M.iron, 0.25, 2.25, -1.1).box(0.03, 0.2, 0.03, M.iron, 0.45, 2.13, -1.1);
    b.box(0.2, 0.26, 0.2, M.glow, 0.45, 1.9, -1.1).box(0.26, 0.05, 0.26, M.iron, 0.45, 2.05, -1.1).box(0.26, 0.04, 0.26, M.iron, 0.45, 1.76, -1.1);
  }
}
