// Las dos criptas en 3D, construidas a partir de sim/dungeon-data.js: muros, suelo, techo,
// puertas, cofres, bloques, placas, fuego... y la escalera de entrada en las ruinas.
//
// Cuando estás dentro se esconde la isla entera (no se ve y ahorra mucho dibujo) y la luz pasa a
// ser la de las llamas.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DUNGEON as D, dungeonWalls, roomAt, inDungeon, cryptAt } from '../sim/dungeon-data.js';
import { terrainHeight } from '../sim/terrain.js';
import { pbrMaterial, worldBoxUVs } from '../assets.js';
import { createChest } from './chest-model.js';
import { NOTES, noteFlag } from '../sim/notes-data.js';
import { isBoss } from '../sim/elites-data.js';
import { MEMORIES, MEMORY_NEEDS, recalling } from '../sim/memory.js';
import { createPonienteView } from './poniente-view.js';
import { skipWhenHidden } from './asleep.js';

const F = D.floor;
const LIGHTS = 4; // siempre el mismo número: cambiarlo obligaría a recompilar los materiales

// Letras de trazo recto (E, D, A) hechas a arañazos, cada vez más torcidas y débiles hacia abajo
const STROKES = {
  E: [[0, 0, 0, 1], [0, 0, 0.6, 0], [0, 0.5, 0.5, 0.5], [0, 1, 0.6, 1]],
  D: [[0, 0, 0, 1], [0, 0, 0.6, 0.35], [0.6, 0.35, 0.6, 0.65], [0.6, 0.65, 0, 1]],
  A: [[0, 1, 0.32, 0], [0.32, 0, 0.64, 1], [0.12, 0.65, 0.52, 0.65]],
};
function scratches(n) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    ctx.lineCap = 'round';
    for (let k = 0; k < 34; k++) {
      const y = 30 + (k / 34) * 400 + rnd() * 20;
      const x = 30 + (rnd() + 0.5) * 270;
      const size = 26 + (rnd() + 0.5) * 26;
      const shake = 2 + (k / 34) * 9;
      ctx.strokeStyle = `rgba(226, 212, 188, ${1 - (k / 34) * 0.6})`;
      ctx.lineWidth = 3.6 + rnd() * 1.8;
      [...'EDDA'].forEach((c, i) => STROKES[c].forEach(([x0, y0, x1, y1]) => {
        ctx.beginPath();
        ctx.moveTo(x + (i * 0.85 + x0) * size + rnd() * shake, y + y0 * size + rnd() * shake);
        ctx.lineTo(x + (i * 0.85 + x1) * size + rnd() * shake, y + y1 * size + rnd() * shake);
        ctx.stroke();
      }));
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, emissive: '#d8c8a8', emissiveMap: map, emissiveIntensity: 0.4, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
  m.position.set(n.x, F + 1.45, n.z - 0.28);
  return m;
}

export function createDungeonView(scene, sets, outside) {
  const inside = new THREE.Group(); // todo lo de la cripta
  skipWhenHidden(inside).visible = false;
  scene.add(inside);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = inside) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const scaled = (mat, k) => {
    for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) t?.repeat.set(k, k);
    return mat;
  };

  // ---------------- Materiales ----------------
  const stone = scaled(pbrMaterial(sets.stone, { color: '#b9b3a8', normalScale: 1.5 }), 0.34);
  const floorMat = scaled(pbrMaterial(sets.stone, { color: '#8d8a86', normalScale: 1 }), 0.22);
  const dark = scaled(pbrMaterial(sets.stone, { color: '#5f5c60', normalScale: 1.2 }), 0.3);
  const wood = scaled(pbrMaterial(sets.wood, { color: '#a98a68' }), 0.8);
  const iron = new THREE.MeshStandardMaterial({ color: '#3a3f4a', metalness: 0.75, roughness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a25a', metalness: 0.8, roughness: 0.35 });
  const box = (w, h, d) => worldBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d);

  // ---------------- Muros, suelo y techo (en una sola malla cada uno) ----------------
  const walls = dungeonWalls().map((b) => box(b.w, b.h, b.d).translate(b.x, F + b.y + b.h / 2, b.z));
  // zócalo que asoma un poco: rompe la pared lisa y tapa la junta con el suelo
  const skirts = dungeonWalls().filter((b) => b.y === 0).map((b) => box(b.w + 0.16, 0.45, b.d + 0.16).translate(b.x, F + 0.225, b.z));
  add(mergeGeometries(walls), stone);
  add(mergeGeometries(skirts), dark);
  const floors = D.rooms.map((r) => box(r.x1 - r.x0, 0.4, r.z1 - r.z0).translate((r.x0 + r.x1) / 2, F - 0.2, (r.z0 + r.z1) / 2));
  add(mergeGeometries(floors), floorMat);
  const ceilings = D.rooms.map((r) => box(r.x1 - r.x0, 0.4, r.z1 - r.z0).translate((r.x0 + r.x1) / 2, F + r.h + 0.2, (r.z0 + r.z1) / 2));
  // vigas de piedra bajo el techo
  for (const r of D.rooms) for (let x = r.x0 + 5; x < r.x1; x += 5) ceilings.push(box(0.7, 0.5, r.z1 - r.z0).translate(x, F + r.h - 0.25, (r.z0 + r.z1) / 2));
  add(mergeGeometries(ceilings), dark);
  const pillars = [];
  for (const p of D.pillars) {
    pillars.push(new THREE.CylinderGeometry(p.r, p.r * 1.08, p.h, 18).translate(p.x, F + p.h / 2, p.z));
    pillars.push(new THREE.CylinderGeometry(p.r * 1.35, p.r * 1.45, 0.5, 18).translate(p.x, F + 0.25, p.z));
    pillars.push(new THREE.CylinderGeometry(p.r * 1.45, p.r * 1.15, 0.5, 18).translate(p.x, F + p.h - 0.25, p.z));
  }
  const pillarMat = pbrMaterial(sets.stone, { color: '#b9b3a8', repeat: [2.5, 3], normalScale: 1.4 });
  add(mergeGeometries(pillars), pillarMat);

  // ---------------- Puertas ----------------
  const doors = D.doors.filter((d) => d.flag).map((d) => {
    const g = new THREE.Group();
    g.position.set(d.x, F, d.z);
    if (d.dir === 'ew') g.rotation.y = Math.PI / 2;
    const w = D.doorWidth;
    const h = D.doorHeight;
    if (d.key) {
      // puerta de madera con herrajes y cerradura
      add(box(w, h, 0.35), wood, 0, h / 2, 0, g);
      for (const y of [0.6, h - 0.6]) add(new THREE.BoxGeometry(w, 0.18, 0.42), iron, 0, y, 0, g);
      const big = d.id === 'jefe';
      for (const z of [-0.24, 0.24]) {
        const plate = add(new THREE.CylinderGeometry(big ? 0.42 : 0.24, big ? 0.42 : 0.24, 0.06, 6), big ? brass : iron, 0, 1.5, z, g);
        plate.rotation.x = Math.PI / 2;
        const hole = add(new THREE.BoxGeometry(0.06, 0.18, 0.02), new THREE.MeshBasicMaterial({ color: '#0a0a0a' }), 0, 1.48, z * 1.16, g);
        hole.castShadow = false;
      }
    } else {
      // reja de hierro
      for (let i = -3; i <= 3; i++) add(new THREE.CylinderGeometry(0.05, 0.05, h, 8), iron, i * 0.44, h / 2, 0, g);
      for (const y of [0.7, 1.9, 3.1]) add(new THREE.BoxGeometry(w, 0.1, 0.1), iron, 0, y, 0, g);
    }
    inside.add(g);
    return { g, flag: d.flag };
  });

  // Muro agrietado
  const w = D.crackedWall;
  const cracked = new THREE.Group();
  cracked.position.set(w.x, F, w.z);
  const crackMat = new THREE.MeshBasicMaterial({ color: '#0b0a0c' });
  add(box(w.w * 0.9, w.h, w.d), dark, 0, w.h / 2, 0, cracked);
  let py = 0.3;
  let pz = -0.4;
  for (let i = 0; i < 6; i++) { // la grieta: segmentos en zigzag por los dos lados
    const nz = pz + (i % 2 ? -0.55 : 0.7);
    const ny = py + 0.5;
    for (const s of [-1, 1]) {
      const seg = add(new THREE.BoxGeometry(0.02, Math.hypot(nz - pz, ny - py), 0.09), crackMat, s * 0.455, (py + ny) / 2, (pz + nz) / 2, cracked);
      seg.rotation.x = Math.atan2(nz - pz, ny - py);
    }
    py = ny;
    pz = nz;
  }
  inside.add(cracked);
  const rubble = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const s = 0.18 + ((i * 37) % 10) / 28;
    const m = add(new THREE.DodecahedronGeometry(s, 0), dark, w.x + ((i * 53) % 17) / 10 - 0.8, F + s * 0.5, w.z + ((i * 29) % 30) / 10 - 1.5, rubble);
    m.rotation.set(i, i * 2, i * 3);
  }
  inside.add(rubble);

  // ---------------- Cofres ----------------
  const chests = D.chests.map((c) => {
    const model = createChest(wood, brass);
    model.g.position.set(c.x, F, c.z);
    model.g.rotation.y = c.facing;
    inside.add(model.g);
    return { ...model, c };
  });

  // ---------------- Notas ----------------
  // Un atril de piedra con el papel encima y, al lado, el farol apagado de quien lo escribió.
  // El papel sin leer brilla muy poco, lo justo para verlo en la penumbra.
  const notes = NOTES.filter((n) => !n.wall).map((n) => {
    const g = new THREE.Group();
    g.position.set(n.x, F, n.z);
    g.rotation.y = n.facing;
    add(box(0.42, 0.8, 0.36), dark, 0, 0.4, 0, g);
    const top = add(box(0.62, 0.07, 0.48), stone, 0, 0.84, 0, g);
    const paper = new THREE.MeshStandardMaterial({ color: '#d8c9a3', roughness: 0.95, emissive: '#c9a25a', emissiveIntensity: 0 });
    const ink = new THREE.MeshStandardMaterial({ color: '#3a3026', roughness: 1 });
    const sheet = add(new THREE.BoxGeometry(0.3, 0.008, 0.38), paper, -0.08, 0.045, 0, top);
    sheet.rotation.y = 0.2;
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(i === 5 ? 0.1 : 0.2 + (i % 2) * 0.03, 0.002, 0.012), ink, i === 5 ? -0.05 : 0, 0.006, -0.13 + i * 0.05, sheet);
    add(new THREE.CylinderGeometry(0.055, 0.065, 0.03, 10), iron, 0.21, 0.05, 0.05, top);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 10), new THREE.MeshStandardMaterial({ color: '#2a2c2e', roughness: 0.25 }), 0.21, 0.13, 0.05, top);
    add(new THREE.ConeGeometry(0.065, 0.06, 10), iron, 0.21, 0.225, 0.05, top);
    inside.add(g);
    return { n, paper };
  });
  // La que está grabada en la pared: el mismo nombre arañado muchas veces
  for (const n of NOTES.filter((q) => q.wall)) inside.add(scratches(n));

  // ---------------- Bloques, placas y palanca ----------------
  const blockMat = scaled(pbrMaterial(sets.stone, { color: '#c9b48c', normalScale: 1.6 }), 0.55);
  const blocks = D.blocks.map((b) => {
    const g = new THREE.Group();
    add(box(D.blockSize, 1.7, D.blockSize), blockMat, 0, 0.85, 0, g);
    for (const y of [0.08, 1.62]) add(new THREE.BoxGeometry(D.blockSize + 0.06, 0.12, D.blockSize + 0.06), brass, 0, y, 0, g);
    g.position.set(b.x, F, b.z);
    inside.add(g);
    return g;
  });
  const plateMats = D.plates.map((p) => {
    const m = new THREE.MeshStandardMaterial({ color: '#c9a25a', metalness: 0.6, roughness: 0.4, emissive: '#ffb347', emissiveIntensity: 0 });
    add(new THREE.BoxGeometry(1.8, 0.08, 1.8), m, p.x, F + 0.04, p.z);
    add(new THREE.TorusGeometry(0.55, 0.05, 6, 4).rotateX(Math.PI / 2), iron, p.x, F + 0.09, p.z);
    return m;
  });
  const lever = new THREE.Group();
  lever.position.set(D.lever.x, F + 1, D.lever.z);
  add(new THREE.BoxGeometry(0.2, 0.5, 0.35), iron, 0.3, 0, 0, lever);
  const stick = add(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8).translate(0, 0.35, 0), wood, 0.2, 0, 0, lever);
  stick.rotation.z = 0.7;
  add(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: '#b13e53', roughness: 0.4 }), 0, 0.7, 0, stick);
  inside.add(lever);
  let leverT = 0;

  // ---------------- Ojo de cristal ----------------
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#7fd8e8', emissive: '#2fb6d8', emissiveIntensity: 2.2, roughness: 0.1 });
  const eyeball = add(new THREE.IcosahedronGeometry(0.42, 1), eyeMat, D.eye.x, F + D.eye.y, D.eye.z);
  const ring = add(new THREE.TorusGeometry(0.6, 0.12, 8, 24), brass, D.eye.x - 0.3, F + D.eye.y, D.eye.z);
  ring.rotation.y = Math.PI / 2;

  // ---------------- Fuego ----------------
  const flameMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying float vSeed;
      void main() { vUv = uv; vSeed = modelMatrix[3].x * 3.1 + modelMatrix[3].z;
        // cartel que siempre mira a la cámara girando solo sobre su eje vertical
        vec3 c = modelMatrix[3].xyz;
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - c));
        float sx = length(modelMatrix[0].xyz); float sy = length(modelMatrix[1].xyz);
        vec3 p = c + right * position.x * sx + vec3(0.0, position.y * sy, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vSeed; uniform float uTime;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main() {
        float y = vUv.y;
        float wob = (n(vec2(vUv.x * 3.0 + vSeed, y * 3.0 - uTime * 2.6)) - 0.5) * 0.5 * y;
        float d = abs(vUv.x - 0.5 + wob) * 2.0;
        float shape = smoothstep(0.75 * (1.0 - y) + 0.02, 0.0, d) * smoothstep(0.0, 0.08, y);
        shape *= 0.75 + 0.5 * n(vec2(vUv.x * 5.0, y * 5.0 - uTime * 4.0));
        vec3 col = mix(vec3(1.0, 0.25, 0.04), vec3(1.0, 0.85, 0.4), shape);
        gl_FragColor = vec4(col * shape * 2.6, shape);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const flameGeo = new THREE.PlaneGeometry(1, 1.5).translate(0, 0.62, 0);
  const flames = [];
  const flame = (x, y, z, size, group = inside) => {
    const m = new THREE.Mesh(flameGeo, flameMat);
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    group.add(m);
    const f = { m, x, y: y + size * 0.6, z, size };
    flames.push(f);
    return f;
  };
  const bowl = (x, z, r, h) => {
    add(new THREE.CylinderGeometry(r, r * 0.45, h * 0.4, 14), iron, x, F + h * 0.8, z);
    add(new THREE.CylinderGeometry(r * 0.28, r * 0.6, h * 0.6, 10), iron, x, F + h * 0.3, z);
  };
  bowl(D.brazier.x, D.brazier.z, 0.7, 1.1);
  flame(D.brazier.x, F + 0.95, D.brazier.z, 1.5);
  const torches = D.torches.map((t) => {
    bowl(t.x, t.z, 0.35, 1.5);
    return flame(t.x, F + 1.42, t.z, 0.75);
  });
  // braseros de las cámaras de los jefes
  for (const [x, z] of D.fires) {
    bowl(x, z, 0.55, 1.2);
    flame(x, F + 1.05, z, 1.2);
  }
  // la vela de los recuerdos (sim/memory.js), en su pie de hierro. No alumbra: las luces son pocas
  const wax = new THREE.MeshStandardMaterial({ color: '#c9b78c', roughness: 0.7, emissive: '#ff9a4a', emissiveIntensity: 0.12 });
  const candles = Object.entries(MEMORIES).map(([id, m]) => {
    const g = new THREE.Group();
    g.position.set(m.x, F, m.z);
    add(new THREE.CylinderGeometry(0.2, 0.26, 0.08, 14), iron, 0, 0.04, 0, g);
    add(new THREE.CylinderGeometry(0.045, 0.06, 0.8, 10), iron, 0, 0.46, 0, g);
    add(new THREE.CylinderGeometry(0.2, 0.09, 0.09, 14), iron, 0, 0.89, 0, g);
    add(new THREE.CylinderGeometry(0.075, 0.095, 0.3, 12), wax, 0, 1.08, 0, g);
    add(new THREE.SphereGeometry(0.13, 12, 6).scale(1, 0.3, 1), wax, 0, 0.95, 0, g); // la cera que ha ido cayendo
    inside.add(g);
    const f = flame(m.x, F + 1.2, m.z, 0.3);
    f.outside = true;
    return { f, crypt: D.crypts.find((c) => c.boss.type === id) };
  });
  // antorchas de pared, solo decoración: dos por sala
  for (const r of D.rooms) {
    const zs = [r.z0 + (r.z1 - r.z0) * 0.25, r.z0 + (r.z1 - r.z0) * 0.75];
    for (const [x, dir] of [[r.x0 + 0.62, 1], [r.x1 - 0.62, -1]]) {
      const z = dir > 0 ? zs[0] : zs[1];
      const arm = add(new THREE.CylinderGeometry(0.05, 0.035, 0.6, 8), wood, x + dir * 0.12, F + 2.2, z);
      arm.rotation.z = -dir * 0.45;
      flame(x + dir * 0.26, F + 2.42, z, 0.55);
    }
  }

  // ---------------- Salida: escalera con luz del día ----------------
  const portals = D.crypts.map((c) => {
    const steps = [];
    for (let i = 0; i < 7; i++) steps.push(box(3, 0.3 * (i + 1), 0.42).translate(c.exit.x, F + 0.15 * (i + 1), c.exit.z + 1.6 - 0.42 * (6 - i) + 0.1));
    add(mergeGeometries(steps), dark);
    const daylight = add(new THREE.PlaneGeometry(2.6, 2.8), new THREE.MeshBasicMaterial({ color: '#dcebff' }), c.exit.x, F + 3.2, c.exit.z + 1.48);
    daylight.rotation.y = Math.PI;
    daylight.castShadow = false;
    // portal de salida tras vencer a su guardián
    const portal = add(new THREE.TorusGeometry(1.3, 0.07, 8, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffbe55', emissiveIntensity: 4 }), c.boss.x, F + 0.14, c.boss.z);
    return { portal, c };
  });
  const poniente = createPonienteView({ inside, outside, add, box, stone, dark, iron, brass, wood });

  const lights = Array.from({ length: LIGHTS }, () => {
    const l = new THREE.PointLight('#ffa35c', 0, 30, 1.35);
    inside.add(l);
    return l;
  });

  // ---------------- Entrada en las ruinas (en la isla) ----------------
  const E = D.entrance;
  const gy = terrainHeight(E.x, E.z);
  const entrance = new THREE.Group();
  entrance.position.set(E.x, gy, E.z);
  const slab = (ww, h, d, x, y, z) => add(box(ww, h, d), stone, x, y, z, entrance);
  slab(0.4, 0.45, 2.6, -1.3, 0.15, 0);
  slab(0.4, 0.45, 2.6, 1.3, 0.15, 0);
  slab(3, 0.45, 0.4, 0, 0.15, -1.3);
  const hole = add(new THREE.PlaneGeometry(2.3, 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#07060a' }), 0, 0.06, 0, entrance);
  hole.castShadow = false;
  for (let i = 0; i < 5; i++) { // peldaños que se pierden en la oscuridad
    const c = new THREE.Color('#8d8a86').multiplyScalar((1 - i / 5) ** 2);
    const st = add(new THREE.PlaneGeometry(2.2, 0.38).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), 0, 0.075, 1 - i * 0.44, entrance);
    st.castShadow = false;
  }
  outside.add(entrance);
  const glow = flame(0, 0.5, -1.3, 0.5, entrance);
  glow.outside = true;

  // ---------------- Cada fotograma ----------------
  const near = [];
  return {
    inside, entrance,
    pull() { leverT = 0.6; },
    // la foto de la galería que reflejan los espejos y el agua, con sus antorchas encendidas
    takeReflection(renderer, scene) {
      const room = D.rooms.find((r) => r.id === 'galeria');
      const lit = flames.filter((f) => !f.outside && f.x > room.x0 && f.x < room.x1 && f.z > room.z0 && f.z < room.z1);
      lights.forEach((l, i) => {
        l.intensity = lit[i] ? 42 : 0;
        if (lit[i]) l.position.set(lit[i].x, lit[i].y + 0.3, lit[i].z);
      });
      poniente.takeReflection(renderer, scene);
      for (const l of lights) { l.intensity = 0; l.userData.f = null; }
    },
    // s: la partida (LocalSession o NetSession); p: posición del jugador
    update(dt, time, s, p) {
      flameMat.uniforms.uTime.value = time;
      if (!inDungeon(p.x)) { poniente.updateOutside(dt, time, s); return; }
      poniente.update(dt, time, s, p);
      for (const d of doors) {
        // las puertas suben despacio al abrirse
        const target = s.flags.has(d.flag) ? D.doorHeight + 0.1 : 0;
        d.g.position.y += (F + target - d.g.position.y) * (1 - Math.exp(-dt * 2.5));
        d.g.visible = d.g.position.y < F + D.doorHeight - 0.05;
      }
      const broken = s.flags.has(D.crackedWall.flag);
      cracked.visible = !broken;
      rubble.visible = broken;
      for (const c of chests) {
        c.g.visible = !c.c.need || s.flags.has(c.c.need);
        c.update(dt, s.flags.has(`cofre:${c.c.id}`));
      }
      for (const { n, paper } of notes) paper.emissiveIntensity = s.flags.has(noteFlag(n.id)) || (n.need && !s.flags.has(n.need)) ? 0 : 0.35 + Math.sin(time * 1.8) * 0.12;
      s.dungeon.blocks.forEach((b, i) => {
        const g = blocks[i];
        const k = 1 - Math.exp(-dt * 20);
        g.position.x += (b.x - g.position.x) * k;
        g.position.z += (b.z - g.position.z) * k;
      });
      D.plates.forEach((pl, i) => { plateMats[i].emissiveIntensity = s.flags.has(D.platesFlag) || s.dungeon.platePressed(pl) ? 1.6 : 0; });
      if (leverT > 0) leverT -= dt;
      stick.rotation.z += ((leverT > 0 ? -0.7 : 0.7) - stick.rotation.z) * (1 - Math.exp(-dt * 12));
      const eyeOn = s.flags.has(D.eye.flag);
      eyeMat.emissiveIntensity = eyeOn ? 0.1 : 2 + Math.sin(time * 3) * 0.7;
      eyeball.rotation.y = time * 0.7;
      torches.forEach((t, i) => { t.m.visible = s.dungeon.lit[i]; });
      for (const { portal, c } of portals) portal.visible = s.flags.has(c.ember) && !recalling(s, c);
      for (const { f, crypt } of candles) {
        f.m.visible = s.flags.has(MEMORY_NEEDS);
        f.m.scale.setScalar(recalling(s, crypt) ? 0.55 : 0.3);
      }

      // las luces de verdad son pocas: se ponen en las llamas más cercanas (de esta sala primero)
      const room = roomAt(p.x, p.z);
      near.length = 0;
      for (const f of flames) {
        if (f.outside || !f.m.visible) continue;
        const same = room && f.x > room.x0 && f.x < room.x1 && f.z > room.z0 && f.z < room.z1;
        near.push([Math.hypot(f.x - p.x, f.z - p.z) + (same ? 0 : 14), f]);
      }
      near.sort((a, b) => a[0] - b[0]);
      // el jefe lleva dentro el ascua: también alumbra
      const boss = s.enemies.find((e) => isBoss(e.type) && e.mode !== 'blink' && cryptAt(e.pos.z).boss.room === room?.id);
      if (boss) near.unshift([0, { boss, x: boss.pos.x, y: boss.pos.y + (boss.type === 'sira' ? 2.6 : 3.4), z: boss.pos.z, size: 1.1 }]);
      lights.forEach((l, i) => {
        const f = near[i]?.[1];
        if (!f) { l.intensity = 0; return; }
        const key = f.boss ?? f;
        const moved = l.userData.f !== key;
        l.userData.f = key;
        l.position.set(f.x, f.y + 0.3, f.z);
        const flick = 1 + Math.sin(time * 11 + f.x) * 0.07 + Math.sin(time * 23 + f.z) * 0.05;
        const target = (f.boss ? 46 : f.size > 1 ? 70 : 42) * flick;
        l.intensity = moved ? target * 0.2 : l.intensity + (target - l.intensity) * (1 - Math.exp(-dt * 5));
      });
    },
  };
}
