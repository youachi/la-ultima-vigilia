// Los animales en 3D (sim/wildlife.js). Cada pieza de cada especie es UNA malla repetida (InstancedMesh): veinte ovejas cuestan lo
// que una. Aquí se decide la postura de cada animal y se colocan sus piezas; la forma está en wildlife-models.js.

import * as THREE from 'three';
import { MODELS } from './wildlife-models.js';
import { WILDLIFE_VIEW } from '../sim/wildlife.js';
import { ANIMAL_TYPES, ANIMALS, HEADS } from '../sim/wildlife-data.js';
import { shortestAngle } from '../sim/player.js';

const SMALL = 0.45;        // los que miden menos de esto...
const SMALL_VIEW = 60;     // ...dejan de dibujarse antes
const HEARD = 34;          // metros a los que se oye a un animal
const AHEAD = 0.12;        // en línea llegan 10 veces por segundo: entre una y otra se sigue la marcha

export function createWildlifeView(scene) {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const kinds = {};
  for (const type of ANIMAL_TYPES) {
    const m = MODELS[type]();
    const count = HEADS.filter((h) => h.type === type).length;
    const make = (geo, per = 1) => {
      if (!geo) return null;
      const mesh = new THREE.InstancedMesh(geo, paint, count * per);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < count * per; i++) mesh.setColorAt(i, new THREE.Color('#ffffff'));
      mesh.frustumCulled = false; // están por todas partes
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.count = 0;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    };
    kinds[type] = { m, n: 0, horned: 0, tints: m.tints.map((c) => new THREE.Color(c)), body: make(m.body), head: make(m.head), horns: make(m.horns), tail: make(m.tailGeo), legs: make(m.legs, m.hips.length) };
  }
  const place = new Map(); // lugar que ocupa cada uno en su especie: decide el tono y los cuernos
  const seen = {};
  HEADS.forEach((h, i) => { seen[h.type] = (seen[h.type] ?? -1) + 1; place.set(i, seen[h.type]); });

  const looks = new Map(); // postura de cada animal que se ve
  const root = new THREE.Matrix4();
  const body = new THREE.Matrix4();
  const part = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const size = new THREE.Vector3();
  const set = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = one) => m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s);
  const ease = (from, to, dt, rate) => from + (to - from) * (1 - Math.exp(-dt * rate));
  let callT = 4;
  const heard = { type: null, vol: 0 };

  function pose(dt, a, L) {
    const { mode } = a;
    // dónde está de verdad: lo último que se sabe, más lo que habrá andado desde entonces
    if (a.pos.x !== L.lastX || a.pos.z !== L.lastZ) { L.age = 0; L.lastX = a.pos.x; L.lastZ = a.pos.z; } else L.age += dt;
    const go = Math.min(L.age, AHEAD) * a.speed;
    const x = a.pos.x - Math.sin(a.facing) * go;
    const z = a.pos.z - Math.cos(a.facing) * go;
    if (Math.hypot(L.x - x, L.z - z) > 6) { L.x = x; L.y = a.pos.y; L.z = z; L.yaw = a.facing; }
    L.x = ease(L.x, x, dt, 13);
    L.y = ease(L.y, a.pos.y, dt, 13);
    L.z = ease(L.z, z, dt, 13);
    L.yaw += shortestAngle(L.yaw, a.facing) * (1 - Math.exp(-dt * 9));
    L.speed = ease(L.speed, mode === 'cae' ? 0 : a.speed, dt, 8);
    L.dead = mode === 'cae' ? Math.min(1, L.dead + dt * 3.2) : 0;
    L.down = ease(L.down, mode === 'echado' ? 1 : 0, dt, 3);
    L.graze = ease(L.graze, mode === 'pasta' && L.speed < 0.2 && Math.sin(L.t * 0.35 + L.seed) > -0.45 ? 1 : 0, dt, 4);
    L.charge = ease(L.charge, mode === 'rasca' || mode === 'embiste' ? 1 : 0, dt, 9);
    L.petted = ease(L.petted, mode === 'quieto' ? 1 : 0, dt, 5);
    L.alert = ease(L.alert, mode === 'alerta' || mode === 'viene' ? 1 : 0, dt, 6);
  }

  function draw(dt, a, L) {
    const k = kinds[a.type];
    const { m } = k;
    const { height } = ANIMALS[a.type];
    const i = k.n++;
    L.t += dt;
    const run = L.speed > 3;
    L.step += dt * (L.speed > 0.05 ? (2.2 + L.speed * 2.4 / Math.max(0.35, height)) * (m.hop ? 0.55 : 0.8) : 0);
    const walk = Math.min(1, L.speed / 0.5);
    const swing = Math.min(0.85, 0.28 + L.speed * 0.08) * walk;
    const s = L.size;
    size.setScalar(s);
    const bob = m.wings ? Math.sin(L.t * 1.7 + L.seed) * 0.012 : m.hop || run ? Math.abs(Math.sin(L.step)) * height * (m.hop ? 0.55 : 0.13) * walk : Math.abs(Math.sin(L.step)) * height * 0.025 * walk;
    // muerto: de lado, en el suelo
    const roll = L.dead * (Math.PI / 2) * 0.96;
    set(root, L.x, L.y + L.dead * height * 0.16 * s, L.z, 0, L.yaw, roll, size);
    const legH = m.leg * (1 - L.down * 0.72);
    const gallop = run && !m.wings ? Math.sin(L.step * 2) * 0.1 : 0;
    const breath = Math.sin(L.t * 1.9 + L.seed) * 0.004;
    set(part, 0, legH + (L.dead ? 0 : bob) + breath, 0, gallop - L.graze * 0.05 - L.charge * 0.1, 0, L.petted * Math.sin(L.t * 3) * 0.03);
    body.multiplyMatrices(root, part);
    k.body.setMatrixAt(i, body);
    // cabeza: come, vigila, embiste o se deja rascar
    const chew = m.peck ? Math.sin(L.t * 11) * 0.28 : Math.sin(L.t * 2.6) * 0.06;
    const nod = -L.graze * (m.graze + chew) - L.charge * 0.55 + L.alert * 0.14 + L.petted * 0.16 - L.down * 0.25 + (walk && !run ? Math.sin(L.step * 2) * 0.05 : 0) - L.dead * 0.2;
    const look = (1 - L.graze) * (1 - L.charge) * (1 - L.alert) * Math.sin(L.t * 0.7 + L.seed) * 0.4 + L.petted * Math.sin(L.t * 2.2) * 0.12;
    set(part, 0, m.neck[0], m.neck[1], nod, look, 0);
    out.multiplyMatrices(body, part);
    k.head.setMatrixAt(i, out);
    if (k.horns && place.get(a.id) % m.male === 0) k.horns.setMatrixAt(k.horned++, out);
    if (k.tail) {
      const happy = m.wag ? (a.mode === 'sigue' || a.mode === 'quieto' ? 1 : 0.25) : 0.15;
      set(part, 0, m.tail[0], m.tail[1], a.mode === 'huye' ? 0.5 : 0, Math.sin(L.t * (m.wag ? 13 : 2.1) + L.seed) * 0.6 * happy, 0);
      out.multiplyMatrices(body, part);
      k.tail.setMatrixAt(i, out);
    }
    const n = m.hips.length;
    for (let j = 0; j < n; j++) {
      const [hx, hz] = m.hips[j];
      if (m.wings) { // el pato no enseña las patas: son las alas, plegadas o batiendo
        const fly = a.mode === 'huye' ? 1 : 0;
        L.fly = ease(L.fly, fly, dt, 8);
        set(part, hx, 0.13, hz, 0, 0, Math.sign(hx) * L.fly * (1.35 + Math.sin(L.t * 27) * 0.75));
        out.multiplyMatrices(body, part);
      } else {
        const phase = m.hop ? (hz < 0 ? 0 : Math.PI * 0.75) : run ? (hz < 0 ? 0 : Math.PI * 0.85) + (hx > 0 ? 0.35 : 0) : n === 2 ? j * Math.PI : j === 0 || j === 3 ? 0 : Math.PI;
        let turn = Math.sin(L.step + phase) * swing + L.down * (hz < 0 ? 1.35 : -1.35) * (n === 2 ? 0 : 1);
        if (a.mode === 'rasca' && j === 0) turn = 0.35 + Math.sin(L.t * 14) * 0.6;
        if (L.dead) turn = (hz < 0 ? 0.35 : -0.25) * L.dead;
        set(part, hx, legH + (L.dead ? 0 : bob * 0.7), hz, turn, 0, 0);
        out.multiplyMatrices(root, part);
      }
      k.legs.setMatrixAt(i * n + j, out);
    }
    const tint = k.tints[place.get(a.id) % k.tints.length];
    k.body.setColorAt(i, tint);
    k.head.setColorAt(i, tint);
    k.tail?.setColorAt(i, tint);
    for (let j = 0; j < n; j++) k.legs.setColorAt(i * n + j, tint);
  }

  function finish(k) {
    const n = k.m.hips.length;
    for (const [mesh, count] of [[k.body, k.n], [k.head, k.n], [k.horns, k.horned], [k.tail, k.n], [k.legs, k.n * n]]) {
      if (!mesh) continue;
      mesh.visible = count > 0;
      mesh.count = count;
      if (!count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    // Para preparar la gráfica (main.js): uno de cada, a la vista
    showAll() { for (const k of Object.values(kinds)) for (const mesh of [k.body, k.head, k.horns, k.tail, k.legs]) if (mesh) { mesh.count = 1; mesh.visible = true; } },
    // eye: desde dónde se mira. Devuelve qué animal se oye ahora, y cuánto
    update(dt, list, eye) {
      for (const k of Object.values(kinds)) k.n = k.horned = 0;
      let voice = null;
      let best = HEARD;
      for (const a of list ?? []) {
        const d = Math.hypot(a.pos.x - eye.x, a.pos.z - eye.z);
        if (!a.shown || d > (a.kind.height < SMALL ? SMALL_VIEW : WILDLIFE_VIEW)) { looks.delete(a.id); continue; }
        let L = looks.get(a.id);
        if (!L) {
          const seed = (a.id * 1.7) % 6.28;
          L = { x: a.pos.x, y: a.pos.y, z: a.pos.z, yaw: a.facing, speed: 0, dead: 0, down: a.mode === 'echado' ? 1 : 0, graze: 0, charge: 0, petted: 0, alert: 0, fly: 0, t: seed * 3, step: seed, seed, age: 0, size: 0.92 + ((a.id * 7) % 10) * 0.017 };
          looks.set(a.id, L);
        }
        pose(dt, a, L);
        draw(dt, a, L);
        const far = d * (0.6 + ((a.id * 5) % 7) * 0.12); // no siempre el más cercano
        if (a.mode !== 'cae' && a.mode !== 'echado' && far < best) { best = far; voice = a; }
      }
      for (const k of Object.values(kinds)) finish(k);
      heard.type = null;
      if ((callT -= dt) <= 0) {
        callT = 5 + Math.random() * 11;
        if (voice) { heard.type = voice.type; heard.vol = 0.7 / (1 + (best / 9) ** 2); }
      }
      return heard;
    },
  };
}
