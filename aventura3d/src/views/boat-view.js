// Un pesquero pequeño, con un farol que se balancea. createBoat() lo construye: lo usan la apertura y el
// fondo del menú (aquí) y el que vuelve a Halmar durante la partida (ship-view.js).

import * as THREE from 'three';
import { Batch } from '../batch.js';
import { WATER_LEVEL } from '../sim/config.js';

const LONG = 7.4;   // eslora
const RINGS = 14;   // secciones del casco

// Casco: secciones en U que se cierran hacia la proa y suben en las puntas
function hullGeometry(shrink = 0) {
  const pos = [];
  const idx = [];
  const SIDE = 9;
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS;                                    // 0 = popa, 1 = proa
    const wide = (1.15 - shrink) * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.75;
    const rim = 0.75 + 0.75 * t ** 3 + 0.18 * (1 - t) ** 4; // la borda sube hacia las puntas
    const keel = -0.55 + shrink + 0.5 * t ** 5;
    for (let j = 0; j <= SIDE; j++) {
      const a = (j / SIDE) * Math.PI;
      pos.push((t - 0.5) * (LONG - shrink * 2), rim - (rim - keel) * Math.sin(a) ** 0.7, -Math.cos(a) * wide);
    }
  }
  const row = SIDE + 1;
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDE; j++) { const a = i * row + j; idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); }
  for (let j = 1; j < SIDE; j++) idx.push(0, j + 1, j); // la popa, cerrada
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Banco de niebla: un muro redondo alrededor de la escena, macizo abajo y deshecho por arriba, que se
// come el horizonte. Su color es el de la bruma de ese momento
function fogBank(color) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uColor: { value: color }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = vec2(vUv.x * 40.0 + uTime * 0.05, vUv.y * 5.0);
        float n = noise(p) * 0.6 + noise(p * 2.3 + 5.0) * 0.4;
        gl_FragColor = vec4(uColor, smoothstep(1.0, 0.12, vUv.y + (n - 0.5) * 0.45));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(110, 110, 62, 48, 1, true).translate(0, 29, 0), mat);
  m.frustumCulled = false;
  return m;
}

// Devuelve { root, lamp, light(fuerza), canvas(desplegada) }. Con sail, además de la vela recogida lleva una desplegada
export function createBoat({ sail = false, hull = ['#3b2a20', '#5a4230'] } = {}) {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const b = new Batch(paint);
  b.add(hullGeometry(), hull[0]).add(hullGeometry(0.09), hull[1]);
  b.box(LONG * 0.8, 0.05, 1.7, '#4a3626', -0.2, 0.22, 0);                      // cubierta
  for (const x of [-2, -0.6, 1.5]) b.box(0.3, 0.07, 2, '#6b4e36', x, 0.62, 0); // bancos
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(1.05, 0.07, 0.07, '#7a5a3e', -2.4 + i * 1.05, 0.86, s * [1.02, 1.12, 1.14, 1.1, 0.94][i], [0, 0, 0]);
  b.cyl(0.05, 0.085, 5.4, '#4d3828', 0.7, 2.9, 0);                             // mástil
  b.cyl(0.04, 0.04, 3.8, '#4d3828', -0.95, 1.95, 0, [0, 0, Math.PI / 2 - 0.06]); // botavara
  const root = new THREE.Group();
  const furled = new Batch(paint);
  for (let i = 0; i < 8; i++) furled.ball(0.19, i % 2 ? '#8b8371' : '#9a917d', 0.35 - i * 0.42, 2.12 - i * 0.025, 0, [1.5, 0.85, 0.8]); // vela recogida
  for (const [x, y] of [[-LONG / 2 + 0.2, 1], [LONG / 2 - 0.15, 1.45]]) { // jarcia, de la punta del mástil a proa y popa
    const dx = x - 0.7, dy = y - 5.5;
    b.cyl(0.012, 0.012, Math.hypot(dx, dy), '#2a241d', 0.7 + dx / 2, 5.5 + dy / 2, 0, [0, 0, Math.atan2(-dx, dy)], 5);
  }
  b.box(0.5, 0.35, 0.6, '#5d4632', -1.3, 0.45, 0.4).cyl(0.22, 0.24, 0.4, '#5a4632', 2.1, 0.45, -0.3);
  const rolled = furled.build();
  root.add(b.build(), rolled);
  const cloth = sail ? new THREE.Mesh(sailGeometry(), new THREE.MeshStandardMaterial({ color: '#a89d86', roughness: 1, side: THREE.DoubleSide })) : null;
  if (cloth) { cloth.castShadow = true; root.add(cloth); }

  // farol colgado del mástil
  const lamp = new THREE.Group();
  lamp.position.set(0.95, 2.75, 0);
  const iron = new THREE.MeshStandardMaterial({ color: '#20242b', roughness: 0.5, metalness: 0.7 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.6, 1.5) });
  for (const [geo, mat, y] of [[new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), iron, -0.15], [new THREE.ConeGeometry(0.15, 0.12, 8), iron, -0.33], [new THREE.CylinderGeometry(0.085, 0.085, 0.2, 8), glow, -0.48], [new THREE.CylinderGeometry(0.12, 0.12, 0.04, 8), iron, -0.6]]) {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    lamp.add(m);
  }
  root.add(lamp);
  return {
    root,
    lamp,
    flame: lamp.children[2],
    light(k) { glow.color.setRGB(9 * k, 4.6 * k, 1.5 * k); },
    canvas(open) { rolled.visible = !open; if (cloth) cloth.visible = open; },
  };
}

// Vela de cuchillo, entre el palo y la botavara, un poco hinchada
function sailGeometry() {
  const N = 8;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const up = i / N;
    const back = (j / N) * (1 - up);
    pos.push(0.62 - back * 3.3, 2.1 + up * 3.1, Math.sin(Math.PI * Math.min(1, back * 1.2)) * (1 - up) * 0.42);
    if (i < N && j < N) { const a = i * (N + 1) + j; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// fogColor: el color de la bruma (cambia con la hora)
export function createBoatView(scene, hearth, fogColor) {
  const { root, lamp, flame, light } = createBoat();
  const bank = fogBank(fogColor);
  root.visible = bank.visible = false;
  scene.add(root, bank);

  return {
    // at: { x, z, turn, drift: [metros por segundo en x, en z] } o null; t: segundos desde que empezó el plano
    update(time, at, t) {
      root.visible = bank.visible = !!at;
      if (!at) return;
      bank.position.set(at.x, WATER_LEVEL, at.z);
      bank.material.uniforms.uTime.value = time;
      root.position.set(at.x + at.drift[0] * t, WATER_LEVEL + 0.02 + Math.sin(time * 0.9) * 0.1, at.z + at.drift[1] * t);
      const roll = at.roll ?? 1;
      root.rotation.set(Math.sin(time * 0.75 + 1) * 0.085 * roll, at.turn + Math.sin(time * 0.31) * 0.05, Math.sin(time * 0.62) * 0.04 * roll);
      lamp.rotation.set(Math.sin(time * 1.35) * 0.32, 0, Math.sin(time * 1.1 + 2) * 0.16);
      const flick = (0.9 + 0.1 * Math.sin(time * 13) * Math.sin(time * 7.3)) * (at.lamp?.(t) ?? 1);
      light(flick);
      // la única luz suelta de la isla (la de las casas y hogueras) se presta al farol
      root.updateMatrixWorld(true);
      flame.getWorldPosition(hearth.position);
      hearth.distance = 14;
      hearth.intensity = 16 * flick;
    },
  };
}
