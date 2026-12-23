// Los retos de la isla en 3D: campanas, losas de la torre, runas de las piedras, nenúfares,
// faroles y cofres. Se construye a partir de sim/challenges-data.js.

import * as THREE from 'three';
import { skipWhenHidden } from './asleep.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHALLENGES, challenge, baseY, solvedFlag, chestFlag, lampFlag } from '../sim/challenges-data.js';
import { terrainHeight } from '../sim/terrain.js';
import { pbrMaterial } from '../assets.js';
import { createChest } from './chest-model.js';

const FAR = 260; // más lejos no se dibujan

// Un trazo distinto para cada piedra: lista de segmentos [x0, y0, x1, y1] en un cuadro de -1 a 1
const RUNES = [
  [[-0.7, -0.6, 0, 0.1], [0, 0.1, 0.7, -0.6], [-0.7, 0.1, 0, 0.8], [0, 0.8, 0.7, 0.1]],
  [[0, -0.9, 0, 0.9], [0, 0.9, 0.7, 0.35], [0, 0.25, 0.7, -0.3]],
  [[-0.7, 0.7, 0.7, 0.7], [0.7, 0.7, 0, -0.1], [0, -0.1, -0.7, 0.7], [0, -0.1, 0, -0.9]],
  [[0, 0.9, 0.7, 0], [0.7, 0, 0, -0.9], [0, -0.9, -0.7, 0], [-0.7, 0, 0, 0.9]],
  [[-0.7, -0.8, 0.7, -0.8], [-0.7, 0.8, 0.7, 0.8], [0, -0.8, 0, 0.8], [-0.4, 0, 0.4, 0]],
  [[-0.7, 0.5, 0, 0.9], [0, 0.9, 0.7, 0.5], [0, 0.9, 0, -0.9], [-0.45, -0.4, 0.45, -0.4]],
  [[-0.7, 0.8, -0.7, -0.3], [0.7, 0.8, 0.7, -0.3], [-0.7, -0.3, 0, -0.9], [0.7, -0.3, 0, -0.9], [0, 0.7, 0, -0.1]],
  [[-0.7, 0, 0.7, 0], [-0.5, 0.75, 0.5, -0.75], [0.5, 0.75, -0.5, -0.75]],
];
const RUNE_COLORS = ['#ff7a5c', '#ffab4a', '#ffe066', '#a8e85c', '#5ce8b0', '#5cc8ff', '#8c8cff', '#e07cff'];

export function createChallengeView(scene, sets) {
  const root = new THREE.Group();
  scene.add(root);
  const groups = CHALLENGES.map((c) => {
    const g = skipWhenHidden(new THREE.Group());
    root.add(g);
    return { c, g };
  });
  const groupOf = (id) => groups.find((q) => q.c.id === id).g;
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const stone = pbrMaterial(sets.stone, { color: '#c4bdb0', repeat: [2, 0.5], normalScale: 1.4 });
  const stoneTop = pbrMaterial(sets.stone, { color: '#cfc8ba', repeat: [0.8, 0.8], normalScale: 1.4 });
  const wood = pbrMaterial(sets.wood, { color: '#a98a68', repeat: [0.8, 0.8] });
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a25a', metalness: 0.8, roughness: 0.35 });
  const glowing = (color, emissive = color) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0, roughness: 0.35 });
  const updates = []; // lo que se mueve o brilla: (dt, time, sesión, elReto) => ...

  // ---------------- Cofres, con su sello ----------------
  const sealMat = new THREE.MeshStandardMaterial({ color: '#8fe3ff', emissive: '#3fb8e8', emissiveIntensity: 1.6, transparent: true, opacity: 0.8, roughness: 0.2 });
  for (const { c, g } of groups) {
    const chest = createChest(wood, brass);
    chest.g.position.set(c.chest.x, baseY(c.chest), c.chest.z);
    chest.g.rotation.y = c.chest.facing;
    g.add(chest.g);
    const seal = new THREE.Group();
    seal.position.copy(chest.g.position);
    seal.position.y += 0.45;
    for (let i = 0; i < 3; i++) {
      const ring = add(new THREE.TorusGeometry(0.78, 0.022, 6, 40), sealMat, 0, 0, 0, seal);
      ring.rotation.set(i * 1.05, i * 2.1, 0);
      ring.castShadow = false;
    }
    g.add(seal);
    updates.push([c, (dt, time, s) => {
      chest.update(dt, s.flags.has(chestFlag(c)));
      seal.visible = !c.chest.open && !s.flags.has(solvedFlag(c));
      seal.rotation.set(Math.sin(time * 0.5) * 0.4, time * 0.8, 0);
    }]);
  }

  // ---------------- Templo: campanas ----------------
  {
    const c = challenge('templo');
    const g = groupOf('templo');
    const profile = [[0, 0.34], [0.09, 0.33], [0.15, 0.24], [0.17, 0.05], [0.21, -0.14], [0.3, -0.26], [0.32, -0.3], [0.28, -0.3]].map(([x, y]) => new THREE.Vector2(x, y));
    const bellGeo = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(22), 26);
    c.bells.forEach((b, i) => {
      const y = baseY(b);
      const frame = new THREE.Group();
      frame.position.set(b.x, y, b.z);
      frame.rotation.y = Math.atan2(c.area.x - b.x, c.area.z - b.z); // la campana cuelga hacia el centro
      add(new THREE.CylinderGeometry(0.1, 0.15, 2.9, 9), wood, 0, 1.05, 0, frame);
      add(new THREE.BoxGeometry(0.12, 0.13, 0.95), wood, 0, 2.38, 0.3, frame);
      const brace = add(new THREE.BoxGeometry(0.08, 0.08, 0.62), wood, 0, 2.12, 0.22, frame);
      brace.rotation.x = -0.8;
      add(new THREE.CylinderGeometry(0.24, 0.3, 0.2, 10), stone, 0, 0.02, 0, frame);
      const swing = new THREE.Group();
      swing.position.set(0, 2.3, 0.55);
      const mat = new THREE.MeshStandardMaterial({ color: '#d8a84e', metalness: 0.75, roughness: 0.3, emissive: '#ffb648', emissiveIntensity: 0, side: THREE.DoubleSide });
      add(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), brass, 0, -0.16, 0, swing);
      add(bellGeo, mat, 0, -0.66, 0, swing);
      add(new THREE.SphereGeometry(0.07, 10, 8), brass, 0, -0.98, 0, swing);
      frame.add(swing);
      g.add(frame);
      let ringing = 0;
      let before = 0;
      updates.push([c, (dt, time, s) => {
        const t = s.challenges.bells[i];
        const done = s.flags.has(solvedFlag(c));
        if (t > before + 0.5) ringing = 1;
        before = t;
        ringing *= Math.exp(-dt * 0.9);
        swing.rotation.x = Math.sin(time * 9) * ringing * 0.55 + Math.sin(time * 1.3 + i) * 0.03;
        // al final parpadea: queda poco
        const last = t > 0 && t < 3 ? 0.55 + 0.45 * Math.sin(time * 16) : 1;
        mat.emissiveIntensity = done ? 0.7 : t > 0 ? (0.6 + 1.8 * (t / c.bellTime)) * last : 0;
      }]);
    });
  }

  // ---------------- Torre: losas y banderín ----------------
  {
    const c = challenge('torre');
    const g = groupOf('torre');
    const sides = [];
    const tops = [];
    for (const s of c.slabs) {
      const y = baseY(s);
      sides.push(new THREE.CylinderGeometry(s.r, s.r * 0.86, s.h, 18, 1, true).translate(s.x, y - s.h / 2, s.z));
      tops.push(new THREE.CircleGeometry(s.r, 18).rotateX(-Math.PI / 2).translate(s.x, y, s.z));
      tops.push(new THREE.CircleGeometry(s.r * 0.86, 18).rotateX(Math.PI / 2).translate(s.x, y - s.h, s.z));
      // ménsula: la piedra que la sujeta a la torre
      const a = Math.atan2(s.x - c.area.x, s.z - c.area.z);
      sides.push(new THREE.CylinderGeometry(0.34, 0.12, 0.7, 8, 1, true).rotateX(-0.5).rotateY(a).translate(s.x - Math.sin(a) * 0.45, y - s.h - 0.3, s.z - Math.cos(a) * 0.45));
    }
    add(mergeGeometries(sides), stone, 0, 0, 0, g);
    add(mergeGeometries(tops), stoneTop, 0, 0, 0, g);
    // almenas rotas en el borde y un banderín que se ve desde lejos: arriba hay algo
    const topY = baseY(c.chest);
    const pole = { x: c.area.x + 2.3, z: c.area.z + 1.6 };
    add(new THREE.CylinderGeometry(0.05, 0.07, 3.4, 8), wood, pole.x, topY + 1.6, pole.z, g);
    const flagGeo = new THREE.PlaneGeometry(1.5, 0.8, 10, 3).translate(0.75, 0, 0);
    const rest = flagGeo.attributes.position.array.slice();
    const flag = add(flagGeo, new THREE.MeshStandardMaterial({ color: '#d9713f', roughness: 0.9, side: THREE.DoubleSide }), pole.x, topY + 2.8, pole.z, g);
    updates.push([c, (dt, time) => {
      const p = flagGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = rest[i * 3];
        p.setZ(i, Math.sin(x * 4 - time * 6) * 0.13 * x);
        p.setY(i, rest[i * 3 + 1] * (1 - x * 0.35) - x * x * 0.05);
      }
      p.needsUpdate = true;
      flag.rotation.y = 0.5 + Math.sin(time * 0.4) * 0.3;
    }]);
  }

  // ---------------- Círculo: runas y cristal del altar ----------------
  {
    const c = challenge('circulo');
    const g = groupOf('circulo');
    c.stones.forEach((s, i) => {
      const mat = glowing('#4a4640', RUNE_COLORS[i]);
      const y = baseY(s) + Math.min(1.5, s.h * 0.55);
      const size = Math.min(0.42, s.h * 0.3);
      const strokes = RUNES[i].map(([x0, y0, x1, y1]) => {
        const len = Math.hypot(x1 - x0, y1 - y0) * size;
        return new THREE.BoxGeometry(0.065, len + 0.05, 0.035).rotateZ(Math.atan2(-(x1 - x0), y1 - y0)).translate(((x0 + x1) / 2) * size, ((y0 + y1) / 2) * size, 0);
      });
      const glyph = mergeGeometries(strokes);
      // en la cara que mira al altar y en la de fuera
      const alongX = Math.abs(s.x - c.altar.x) * s.d > Math.abs(s.z - c.altar.z) * s.w;
      for (const side of [-1, 1]) {
        const m = add(glyph, mat, s.x + (alongX ? side * (s.w / 2 + 0.012) : 0), y, s.z + (alongX ? 0 : side * (s.d / 2 + 0.012)), g);
        m.rotation.y = alongX ? (side * Math.PI) / 2 : side < 0 ? Math.PI : 0;
        m.castShadow = false;
      }
      let power = 0;
      updates.push([c, (dt, time, st) => {
        const on = st.challenges.lit === i;
        const idle = st.flags.has(solvedFlag(c)) ? 1.1 : 0.5;
        const target = on ? 7 : st.challenges.phase === 'escucha' ? 0.12 : idle + Math.sin(time * 1.5 + i) * 0.12;
        power += (target - power) * (1 - Math.exp(-dt * (on ? 40 : 7)));
        mat.emissiveIntensity = power;
      }]);
    });
    const crystalMat = glowing('#cfeaff', '#7fd0ff');
    const crystal = add(new THREE.OctahedronGeometry(0.26, 0).scale(0.7, 1.35, 0.7), crystalMat, c.altar.x, 0, c.altar.z - 0.32, g);
    updates.push([c, (dt, time, s) => {
      const singing = s.challenges.phase !== 'calla';
      crystal.position.y = baseY(c.altar) + 1.5 + Math.sin(time * 1.4) * 0.07;
      crystal.rotation.y = time * (singing ? 2.6 : 0.7);
      crystalMat.emissiveIntensity = singing ? 2.4 : 1.1;
    }]);
  }

  // ---------------- Lago: nenúfares, islote y faroles ----------------
  {
    const c = challenge('lago');
    const g = groupOf('lago');
    const leaves = [];
    const petals = [];
    const hearts = [];
    const tint = (geo, inner, outer) => {
      const p = geo.attributes.position;
      const a = new THREE.Color(inner);
      const b = new THREE.Color(outer);
      const col = new THREE.Color();
      const out = new Float32Array(p.count * 3);
      let max = 0.01;
      for (let i = 0; i < p.count; i++) max = Math.max(max, Math.hypot(p.getX(i), p.getZ(i)));
      for (let i = 0; i < p.count; i++) {
        col.copy(a).lerp(b, (Math.hypot(p.getX(i), p.getZ(i)) / max) ** 2);
        // nervios de la hoja
        if (Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 9)) < 0.18) col.multiplyScalar(1.18);
        out.set([col.r, col.g, col.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
      return geo;
    };
    c.pads.forEach((p, i) => {
      const turn = i * 2.4;
      // hoja con un corte en cuña y el borde levantado
      const cut = 0.28;
      const profile = [[0, -0.05], [p.r * 0.55, -0.03], [p.r * 0.9, 0], [p.r * 0.98, 0.06], [p.r, 0.16], [p.r * 1.02, 0.12], [p.r * 0.99, -0.08], [p.r * 0.95, -0.34], [p.r * 0.6, -0.42], [0, -0.42]].map(([x, y]) => new THREE.Vector2(x, y));
      leaves.push(tint(new THREE.LatheGeometry(profile, 54, cut / 2, Math.PI * 2 - cut), '#7fae4a', '#3f7a38').rotateY(turn).translate(p.x, p.abs, p.z));
      if (i % 2 === 1 || c.lamps.some((l) => l.pad === i)) return;
      // flor en la orilla de la hoja
      const side = turn + 1.1; // al lado del corte
      const fx = p.x + Math.sin(side) * p.r * 0.86;
      const fz = p.z + Math.cos(side) * p.r * 0.86;
      for (let ring = 0; ring < 2; ring++) {
        for (let k = 0; k < 8; k++) {
          const a = ((k + ring * 0.5) / 8) * Math.PI * 2;
          petals.push(new THREE.SphereGeometry(0.17, 8, 6).scale(0.5, 0.16, 1).translate(0, 0, 0.16).rotateX(ring ? -1.05 : -0.45).rotateY(a).translate(fx, p.abs + 0.1, fz));
        }
      }
      hearts.push(new THREE.SphereGeometry(0.07, 8, 6).translate(fx, p.abs + 0.17, fz));
    });
    add(mergeGeometries(leaves), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), 0, 0, 0, g);
    add(mergeGeometries(petals), new THREE.MeshStandardMaterial({ color: '#f3c6d4', roughness: 0.6 }), 0, 0, 0, g);
    add(mergeGeometries(hearts), new THREE.MeshStandardMaterial({ color: '#ffcd4f', roughness: 0.6 }), 0, 0, 0, g);

    const I = c.islet;
    const deep = terrainHeight(I.x, I.z) - 1;
    add(new THREE.CylinderGeometry(I.r, I.r * 1.15, I.abs - deep, 30, 1, true), pbrMaterial(sets.stone, { color: '#b5ae9f', repeat: [5, 1.4], normalScale: 1.4 }), I.x, (I.abs + deep) / 2, I.z, g);
    add(new THREE.CircleGeometry(I.r, 30).rotateX(-Math.PI / 2), pbrMaterial(sets.stone, { color: '#cfc8ba', repeat: [2.4, 2.4], normalScale: 1.4 }), I.x, I.abs, I.z, g);

    c.lamps.forEach((l, i) => {
      const y = c.pads[l.pad].abs;
      const post = new THREE.Group();
      post.position.set(l.x, y, l.z);
      add(new THREE.CylinderGeometry(0.05, 0.08, 1.9, 8), wood, 0, 0.7, 0, post);
      const paper = glowing('#d9cba8', '#ffb35a');
      add(new THREE.CylinderGeometry(0.2, 0.16, 0.46, 6), paper, 0, 1.75, 0, post);
      add(new THREE.ConeGeometry(0.32, 0.22, 6), brass, 0, 2.09, 0, post);
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 6), brass, 0, 1.5, 0, post);
      g.add(post);
      updates.push([c, (dt, time, s) => {
        const target = s.flags.has(lampFlag(i)) ? 3.2 + Math.sin(time * 7 + i * 2) * 0.25 : 0;
        paper.emissiveIntensity += (target - paper.emissiveIntensity) * (1 - Math.exp(-dt * 5));
      }]);
    });
  }

  const visible = new Set();
  return {
    // Todo a la vista: para preparar la tarjeta gráfica antes de empezar
    showAll() { for (const { g } of groups) g.visible = true; },
    update(dt, time, s, p) {
      visible.clear();
      for (const { c, g } of groups) {
        g.visible = Math.hypot(p.x - c.area.x, p.z - c.area.z) < FAR;
        if (g.visible) visible.add(c);
      }
      for (const [c, fn] of updates) if (visible.has(c)) fn(dt, time, s);
    },
  };
}
