// El manto de niebla que envuelve a algunos enemigos (sim/mantle.js): jirones blandos que giran a su
// alrededor y suben. Cada golpe se lleva parte. Un manto entero es una sola llamada de dibujo, y el
// movimiento lo calcula la tarjeta gráfica.

import * as THREE from 'three';
import { SHREDS } from '../sim/mantle.js';

const PUFFS = 30;
const SHAPE = { crab: [0.95, 0.9], lobo: [1, 1.15], ahogado: [0.72, 1.9] }; // radio y altura, en metros

const shared = { uTime: { value: 0 }, uLight: { value: new THREE.Color(0.6, 0.6, 0.6) } };
// night: de 0 (de día) a 1
export function updateMantles(time, night) {
  const day = 1 - night;
  shared.uTime.value = time;
  shared.uLight.value.setRGB(0.17 + 0.2 * day, 0.22 + 0.19 * day, 0.27 + 0.17 * day);
}

let geometry = null;
function puffs() {
  if (geometry) return geometry;
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('uv', quad.attributes.uv);
  const seed = new Float32Array(PUFFS * 4);
  for (let i = 0; i < PUFFS; i++) seed.set([i / PUFFS, (i * 0.618) % 1, (i * 0.381) % 1, (i * 0.733) % 1], i * 4);
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  geometry.instanceCount = PUFFS;
  return geometry;
}

export class Mantle {
  constructor(root, type) {
    const [r, h] = SHAPE[type] ?? [0.9, 1.2];
    this.left = SHREDS;
    this.density = { value: 0 };
    this.mesh = new THREE.Mesh(puffs(), new THREE.ShaderMaterial({
      uniforms: { ...shared, uDensity: this.density, uShape: { value: new THREE.Vector2(r, h) } },
      transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec4 seed; uniform float uTime; uniform vec2 uShape;
        varying vec2 vUv; varying float vFade; varying float vDark; varying float vSeed;
        void main() {
          float life = fract(uTime * 0.22 + seed.x);
          float a = seed.y * 6.283 + uTime * (0.5 + seed.z * 0.7);
          float r = uShape.x * (0.7 + 0.35 * seed.w) * (1.0 - 0.3 * life);
          vec4 mv = modelViewMatrix * vec4(cos(a) * r, uShape.y * (0.05 + life * 1.05), sin(a) * r, 1.0);
          float turn = (seed.w - 0.5) * 1.5 + sin(uTime * 0.7 + seed.y * 20.0) * 0.35;
          vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy;
          mv.xy += q * vec2(0.75, 1.45) * (0.6 + 0.5 * life) * (0.7 + 0.5 * uShape.x);
          vUv = uv * 2.0 - 1.0;
          vFade = smoothstep(0.0, 0.2, life) * smoothstep(1.0, 0.55, life);
          vDark = 0.7 + 0.45 * life;
          vSeed = seed.w * 40.0 + life * 3.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uLight; uniform float uDensity; varying vec2 vUv; varying float vFade; varying float vDark; varying float vSeed;
        void main() {
          float d = 1.0 - dot(vUv, vUv);
          if (d <= 0.0) discard;
          // hebras: rayas onduladas que lo deshilachan
          float strand = 0.5 + 0.5 * sin(vUv.x * 7.0 + sin(vUv.y * 3.5 + vSeed) * 2.2 + vSeed);
          d *= 0.35 + 0.65 * strand;
          gl_FragColor = vec4(uLight * vDark, d * vFade * uDensity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    root.add(this.mesh);
  }

  // left: jirones que le quedan. Devuelve false cuando ya se ha deshecho del todo
  update(dt, left) {
    const target = (left / SHREDS) * 0.5;
    this.density.value += (target - this.density.value) * (1 - Math.exp(-dt * 7));
    this.mesh.visible = this.density.value > 0.01;
    return left > 0 || this.mesh.visible;
  }

  remove() { // la geometría es de todos: se queda
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}
