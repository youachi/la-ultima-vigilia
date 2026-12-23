// Los lugares pequeños de la isla en 3D: campamentos, cuevas, naufragios, tumbas, granjas y
// atalayas. Se construyen con las piezas de sim/places-data.js, juntando en una sola malla todas
// las del mismo material: cada lugar cuesta muy poco de dibujar.

import * as THREE from 'three';
import { skipWhenHidden } from './asleep.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLACES, KINDS, placeChestFlag } from '../sim/places-data.js';
import { placeY, chestSpot, noteSpot } from '../sim/places.js';
import { ISLAND_NOTES, noteFlag } from '../sim/notes-data.js';
import { pbrMaterial, worldBoxUVs } from '../assets.js';
import { createChest } from './chest-model.js';
import { lumpy } from './enemy-parts.js';

const FAR = 240;      // más lejos no se dibujan: la niebla ya los tapa
const SMALL = 70;     // cofres y notas, solo de cerca

// Una pieza como geometría, ya en su sitio. Las UV van en metros
const SHAPES = {
  box: (q) => worldBoxUVs(new THREE.BoxGeometry(q.w, q.h, q.d), q.w, q.h, q.d).translate(0, q.rx || q.rz ? 0 : q.h / 2, 0),
  cyl: (q) => {
    const g = new THREE.CylinderGeometry(q.r * 0.9, q.r, q.h, q.r > 0.5 ? 18 : 9);
    scaleUV(g, q.r * 6, q.h);
    return q.rx || q.rz ? g : g.translate(0, q.h / 2, 0);
  },
  // roca: esfera abollada, distinta según dónde esté
  rock: (q) => {
    const g = new THREE.IcosahedronGeometry(q.r, q.r > 1 ? 4 : 2);
    g.rotateY(q.x * 2.3 + q.z);
    lumpy(g, 0.2, 2.6 / q.r);
    lumpy(g, 0.07, 7 / q.r);
    scaleUV(g, q.r * 5, q.r * 3);
    return g.scale(1, q.sy ?? 0.8, 1).translate(0, q.r * (q.sy ?? 0.8) * 0.55, 0);
  },
  // lona a dos aguas, abierta por delante y algo hundida en el centro
  tent: (q) => {
    const g = new THREE.PlaneGeometry(2, q.d, 12, 6).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i); // -1..1: de un lado al otro
      const v = p.getZ(i) / q.d;
      const sag = Math.sin((v + 0.5) * Math.PI) * 0.14 * q.h;
      p.setXYZ(i, u * (q.w / 2) * (1 - 0.12 * Math.sin(Math.abs(u) * Math.PI)), (1 - Math.abs(u)) * q.h - sag * (1 - Math.abs(u)) + 0.02, p.getZ(i));
    }
    g.computeVertexNormals();
    return g;
  },
  // costilla de barco: medio aro grueso que sale de la quilla por los dos lados
  rib: (q) => {
    const parts = [-1, 1].map((s) => new THREE.TorusGeometry(q.r, 0.1 + q.r * 0.018, 6, 12, (Math.PI / 2) * (s < 0 ? q.cut : 1 - (1 - q.cut) * 0.3))
      .rotateZ(-Math.PI / 2).scale(1, 1, 1).translate(0, q.r, 0).rotateY(s * (Math.PI / 2)));
    const g = mergeGeometries(parts);
    scaleUV(g, 3, 0.6);
    return g;
  },
};
function scaleUV(g, u, v) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
}

function pieceGeometry(q) {
  let g = SHAPES[q.s](q);
  if (g.index) g = g.toNonIndexed(); // para poder juntarlas todas
  if (q.rz) g.rotateZ(q.rz);
  if (q.rx) g.rotateX(q.rx);
  if (q.ry) g.rotateY(q.ry);
  return g.translate(q.x, q.y, q.z);
}

export function createPlacesView(scene, sets) {
  const tex = (set, color, scale, extra = {}) => pbrMaterial(set, { color, repeat: [scale, scale], normalScale: 1.4, ...extra });
  const M = {
    wood: tex(sets.wood, '#d2c4b0', 0.7),
    char: tex(sets.wood, '#4a4542', 0.7),
    stone: tex(sets.stone, '#cfcac0', 0.45),
    rock: tex(sets.stone, '#b4b6b4', 0.3),
    cloth: tex(sets.plaster, '#77705e', 0.8, { side: THREE.DoubleSide }),
    iron: new THREE.MeshStandardMaterial({ color: '#34302e', roughness: 0.7, metalness: 0.5 }),
    ash: new THREE.MeshStandardMaterial({ color: '#2a2724', roughness: 1 }),
  };
  const chestWood = pbrMaterial(sets.wood, { color: '#c2a27c', repeat: [0.8, 0.8] });
  const chestIron = new THREE.MeshStandardMaterial({ color: '#6d6353', metalness: 0.7, roughness: 0.5 });
  const ink = new THREE.MeshStandardMaterial({ color: '#3a3026', roughness: 1 });

  // Las piezas de cada tipo de lugar se hacen una vez y se reutilizan en todos los de ese tipo
  const kinds = Object.fromEntries(Object.entries(KINDS).map(([kind, k]) => {
    const byMat = {};
    for (const q of k.pieces) if (!q.ghost) (byMat[q.m] ??= []).push(pieceGeometry(q));
    return [kind, Object.entries(byMat).map(([m, list]) => [M[m], mergeGeometries(list)])];
  }));

  const root = new THREE.Group();
  scene.add(root);
  const mesh = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const views = PLACES.map((p) => {
    const g = skipWhenHidden(new THREE.Group());
    g.position.set(p.x, placeY(p), p.z);
    g.rotation.y = (p.turn * Math.PI) / 2;
    for (const [mat, geo] of kinds[p.kind]) mesh(geo, mat, 0, 0, 0, g);
    root.add(g);

    const small = skipWhenHidden(new THREE.Group());
    root.add(small);
    const c = chestSpot(p);
    const chest = createChest(chestWood, chestIron);
    chest.g.position.set(c.x, c.y, c.z);
    chest.g.rotation.y = g.rotation.y + Math.PI;
    small.add(chest.g);
    // nota: un papel clavado en un poste con una tabla
    const n = ISLAND_NOTES.find((q) => q.place === p.id);
    let paper = null;
    if (n) {
      const s = noteSpot(n);
      const post = new THREE.Group();
      post.position.set(s.x, s.y, s.z);
      post.rotation.y = g.rotation.y;
      mesh(new THREE.BoxGeometry(0.12, 1.05, 0.12), M.wood, 0, 0.45, 0, post);
      const board = mesh(new THREE.BoxGeometry(0.56, 0.5, 0.05), M.wood, 0, 0.98, 0.07, post);
      board.rotation.x = -0.5;
      paper = new THREE.MeshStandardMaterial({ color: '#cdbf9c', roughness: 0.95, emissive: '#c9a25a', emissiveIntensity: 0.12 });
      mesh(new THREE.BoxGeometry(0.34, 0.4, 0.008), paper, 0, 0, 0.032, board);
      for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(i === 5 ? 0.12 : 0.22 + (i % 2) * 0.03, 0.012, 0.002), ink, i === 5 ? -0.05 : 0, 0.13 - i * 0.05, 0.038, board);
      small.add(post);
    }
    return { p, g, small, chest, n, paper };
  });

  return {
    update(dt, s, pos) {
      for (const v of views) {
        const d = Math.hypot(v.p.x - pos.x, v.p.z - pos.z);
        v.g.visible = d < FAR;
        v.small.visible = d < SMALL;
        if (!v.small.visible) continue;
        v.chest.update(dt, s.flags.has(placeChestFlag(v.p)));
        if (v.paper) v.paper.emissiveIntensity = s.flags.has(noteFlag(v.n.id)) ? 0 : 0.12;
      }
    },
    showAll() { for (const v of views) { v.g.visible = true; v.small.visible = true; } },
  };
}
