// El sereno en 3D (sim/sereno.js): una capa con capucha, casi sombra, y un farol en lo alto de una vara,
// para que se vea por encima de la hierba y de las cuestas.
// Y los faroles que va dejando donde encontró algo: arden cada noche.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skipWhenHidden } from './asleep.js';
import { lumpy } from './enemy-parts.js';
import { ROUNDS, SERENO_VIEW } from '../sim/sereno.js';
import { terrainHeight } from '../sim/terrain.js';
import { houseAt } from '../sim/village.js';

const HAND = { x: 0.4, y: 1.12, z: -0.4 }; // por dónde agarra la vara
const ARM = 0.26;      // lo que sale el brazo de la vara, de donde cuelga el farol
const HUNG = 2.15;     // altura del farol
const HEARD = 150;     // metros a los que se deja de oír la campanilla
const REACH = 60;      // a esta distancia su luz alumbra el suelo de verdad
const LEFT_FAR = 190;  // los faroles que ha dejado, más lejos no se dibujan

// Halo: un cartel que mira a la cámara. De lejos no mengua del todo, para que se vea desde la aldea
export const halo = (map) => new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#ffb45c', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
export function haloTexture() {
  const N = 64;
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const d = Math.hypot((i % N) - N / 2 + 0.5, Math.floor(i / N) - N / 2 + 0.5) / (N / 2);
    const v = Math.max(0, 1 - d);
    data.set([255, 255, 255, 255 * Math.min(1, v ** 2.6 + Math.max(0, 1 - d * 7))], i * 4);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createSerenoView(scene, hearth) {
  const map = haloTexture();
  const iron = new THREE.MeshStandardMaterial({ color: '#2b2724', roughness: 0.6, metalness: 0.6 });
  const roof = new THREE.ConeGeometry(0.13, 0.11, 6).translate(0, 0.17, 0);
  const base = new THREE.CylinderGeometry(0.1, 0.12, 0.04, 6).translate(0, -0.13, 0);
  const ring = new THREE.TorusGeometry(0.05, 0.01, 4, 10).translate(0, 0.26, 0);
  const glass = new THREE.CylinderGeometry(0.075, 0.085, 0.22, 6);

  function lantern() {
    const g = new THREE.Group();
    const flame = new THREE.MeshBasicMaterial({ color: '#000' });
    const glow = halo(map);
    g.add(new THREE.Mesh(roof, iron), new THREE.Mesh(base, iron), new THREE.Mesh(ring, iron), new THREE.Mesh(glass, flame), glow);
    return {
      g,
      // power: 0 apagado, 1 encendido; d: metros hasta quien mira
      light(power, d, far) {
        flame.color.setRGB(0.05 + 3.2 * power, 0.04 + 1.6 * power, 0.03 + 0.5 * power);
        glow.visible = power > 0.01;
        glow.material.opacity = power * 0.85 * Math.max(0, 1 - (d / far) ** 2);
        glow.scale.setScalar(Math.max(1.7, d * 0.034));
      },
    };
  }

  // La vara: el farol cuelga de un brazo corto. El centro está debajo del farol
  const wood = new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 1 });
  const stick = mergeGeometries([
    new THREE.CylinderGeometry(0.02, 0.03, HUNG + 0.55, 6).translate(-ARM, (HUNG + 0.45) / 2, 0),
    new THREE.CylinderGeometry(0.014, 0.018, ARM + 0.08, 5).rotateZ(Math.PI / 2).translate(-ARM / 2, HUNG + 0.3, 0),
  ]);

  // ---- la figura: una capa hasta el suelo que se cierra en capucha ----
  const profile = [[0.4, 0], [0.36, 0.25], [0.29, 0.75], [0.27, 1.15], [0.25, 1.36], [0.13, 1.47], [0.16, 1.58], [0.15, 1.7], [0.08, 1.81], [0, 1.86]];
  const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20);
  lumpy(shape, 0.05, 3.2);
  shape.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 1, transparent: true, side: THREE.DoubleSide });
  const figure = skipWhenHidden(new THREE.Group());
  const body = new THREE.Mesh(shape, cloth);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.62, 8), cloth);
  arm.position.set(0.24, 1.2, -0.2);
  arm.lookAt(HAND.x, HAND.y, HAND.z);
  arm.rotateX(Math.PI / 2);
  const lamp = lantern();
  const staff = new THREE.Group(); // la vara con el farol: es lo que se queda al final
  lamp.g.position.y = HUNG;
  const pole = new THREE.Mesh(stick, wood);
  pole.castShadow = true;
  staff.add(pole, lamp.g);
  figure.add(body, arm, staff);
  figure.visible = false;
  scene.add(figure);

  // ---- los faroles que deja ----
  const left = ROUNDS.map((r) => {
    const l = lantern();
    skipWhenHidden(l.g).position.set(r.end.x, terrainHeight(r.end.x, r.end.z) + HUNG, r.end.z);
    const pole = new THREE.Mesh(stick, wood);
    pole.position.y = -HUNG;
    pole.castShadow = true;
    l.g.add(pole);
    l.g.visible = false;
    scene.add(l.g);
    return { r, l };
  });

  let shown = 0;     // 0..1: aparece y desaparece poco a poco
  let down = 0;      // 0..1: ha llegado y clava la vara
  let toll = 3;     // segundos hasta el próximo toque
  const at = new THREE.Vector3();

  return {
    // eye: desde dónde se mira · fire: metros a la hoguera más cercana (comparten la única luz)
    // Devuelve el volumen con que suena ahora la campanilla (0 = no toca)
    update(dt, now, s, eye, night, fire) {
      const o = s.sereno;
      const out = !!o && o.mode !== 'fuera';
      if (out) {
        const jump = shown <= 0 || Math.hypot(o.pos.x - at.x, o.pos.z - at.z) > 8;
        if (jump) at.set(o.pos.x, o.pos.y, o.pos.z);
        else at.lerp(o.pos, 1 - Math.exp(-dt * 12)); // en línea llega a 20 por segundo
      }
      shown = Math.max(0, Math.min(1, shown + (out ? dt / 1.5 : -dt / 0.5)));
      const d = Math.hypot(at.x - eye.x, at.z - eye.z);
      figure.visible = shown > 0 && d < SERENO_VIEW;

      // la luz real más cercana: la suya o la de un farol de los que dejó
      let best = null;
      let bestD = Math.min(REACH, fire);
      if (figure.visible) {
        const fear = o?.fear ?? 0;
        const settled = out && o.mode === 'posado';
        down = settled ? Math.min(1, down + dt / 1.6) : out ? 0 : down;
        const power = shown * (1 - fear * (0.55 + 0.35 * Math.sin(now * 31))) * (0.93 + 0.07 * Math.sin(now * 9));
        figure.position.copy(at);
        const turn = o.facing - figure.rotation.y;
        figure.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 5));
        const walk = o.mode === 'guia' || o.mode === 'ronda' ? 1 : 0.25;
        body.rotation.z = Math.sin(now * 2.6) * 0.035 * walk;
        body.position.y = Math.abs(Math.sin(now * 2.6)) * 0.04 * walk;
        // de cerca se deshace: nunca se le ve la cara. Al llegar, solo queda la vara
        cloth.opacity = shown * (1 - down) * Math.min(0.92, Math.max(0, (d - 2) / 5));
        body.visible = arm.visible = cloth.opacity > 0.02;
        staff.position.set((HAND.x + ARM) * (1 - down), 0.06 * walk * Math.max(0, Math.sin(now * 2.6)) * (1 - down), HAND.z * (1 - down));
        lamp.g.rotation.z = Math.sin(now * 2.6 + 0.6) * 0.16 * walk * (1 - down);
        lamp.light(power, d, SERENO_VIEW);
        if (d < bestD) { best = { x: at.x, y: at.y + HUNG - 0.3, z: at.z, power }; bestD = d; }
      }
      for (const { r, l } of left) {
        const p = l.g.position;
        const far = Math.hypot(p.x - eye.x, p.z - eye.z);
        l.g.visible = far < LEFT_FAR && s.flags.has(r.flag);
        if (!l.g.visible) continue;
        const power = night * (0.94 + 0.06 * Math.sin(now * 7 + p.x));
        l.light(power, far, LEFT_FAR);
        if (night > 0.1 && far < bestD) { best = { x: p.x, y: p.y, z: p.z, power: power * 0.7 }; bestD = far; }
      }
      if (best && !houseAt(eye.x, eye.z)) {
        hearth.position.set(best.x, best.y, best.z);
        hearth.distance = 16;
        hearth.intensity = best.power * 15;
      }

      toll -= dt * (1 + (o?.fear ?? 0) * 4);
      if (!out || o.mode === 'posado' || toll > 0) return 0;
      toll = o.mode === 'espera' ? 2.6 : 5.5;
      return d < HEARD ? 0.75 / (1 + (d / 38) ** 2) : 0;
    },
  };
}
