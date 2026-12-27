// El Fogón por fuera y por dentro: el lago de lava, la columna de humo, las brasas que suben y el
// resplandor que se ve de noche desde la aldea. La forma del monte está en sim/volcano.js; la roca
// quemada y la luz de la lava en las paredes las pinta terrain-material.js con "lavaGlow".

import * as THREE from 'three';
import { VOLCANO as V, craterDistance } from '../sim/volcano.js';
import { still } from './asleep.js';

const NEAR = 260;       // más lejos no se ven las brasas
const PUFFS = 70;       // bolas de humo
const SPARKS = 90;
const RISE = 190;       // metros que sube el humo

// Cuánta luz da la lava ahora mismo (lo lee el terreno): x = fuerza
export const lavaGlow = { value: 0.3 };

const NOISE = `
  float vHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float vNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(vHash(i), vHash(i + vec2(1, 0)), f.x), mix(vHash(i + vec2(0, 1)), vHash(i + vec2(1, 1)), f.x), f.y);
  }`;
// La misma bruma que el resto de la isla (atmosphere.js), para lo que no usa materiales de Three.js
const HAZE = `
  uniform vec4 uFogParams;
  float haze(vec3 p) {
    vec3 ray = p - cameraPosition;
    float t = ray.y * uFogParams.y;
    float amount = uFogParams.x * exp(-(cameraPosition.y - uFogParams.z) * uFogParams.y) * length(ray) * (abs(t) > 0.0001 ? (1.0 - exp(-t)) / t : 1.0);
    return 1.0 - exp(-amount);
  }`;
const OUT = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

// Placas oscuras que se mueven despacio, con el fuego asomando por las grietas
function lavaMaterial(time) {
  const m = new THREE.MeshBasicMaterial();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLava;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLava = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime; varying vec2 vLava;\n${NOISE}`)
      .replace('#include <color_fragment>', `
        vec2 q = vLava * 0.34;
        q += vec2(vNoise(q * 0.8 + uTime * 0.05), vNoise(q * 0.8 + 9.0 - uTime * 0.04)) * 1.6;
        // grieta: donde el ruido pasa por la mitad
        float a = abs(vNoise(q + uTime * 0.03) - 0.5) * 2.0;
        float b = abs(vNoise(q * 2.3 - uTime * 0.05 + 4.0) - 0.5) * 2.0;
        float crack = pow(1.0 - min(a, b * 1.25 + 0.12), 7.0);
        float boil = smoothstep(0.62, 0.9, vNoise(vLava * 0.22 + vec2(uTime * 0.11, -uTime * 0.07)));
        float edge = smoothstep(${(V.lavaR - 3).toFixed(1)}, ${(V.lavaR + 0.4).toFixed(1)}, length(vLava));
        float heat = clamp(crack + boil * 0.5 + edge * 0.3, 0.0, 1.0) * (0.72 + 0.4 * vNoise(vLava * 2.6 + uTime * 0.12));
        diffuseColor.rgb = mix(vec3(0.05, 0.012, 0.008) * (0.5 + vNoise(vLava * 4.5) * 1.4), vec3(1.7, 0.17, 0.012), smoothstep(0.05, 0.5, heat));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(2.7, 0.78, 0.08), smoothstep(0.5, 1.0, heat));`);
  };
  return m;
}

// n carteles que miran a la cámara, cada uno con su semilla (hora de salida, tres números al azar)
function billboards(n, uniforms, vertexShader, fragmentShader, blending = THREE.NormalBlending) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) seed.set([i / n, Math.random(), Math.random(), Math.random()], i * 4);
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  geo.instanceCount = n;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending }));
  mesh.position.set(V.x, V.lava, V.z);
  mesh.frustumCulled = false;
  return mesh;
}

// hearth: la luz que comparten los fuegos de la isla (village.js) · fog: los datos de la bruma (atmosphere.js)
export function createVolcanoView(scene, hearth, fog) {
  const time = { value: 0 };
  const night = { value: 0 };
  const uniforms = { uTime: time, uNight: night, uFogParams: fog.uFogParams, uFogHorizon: fog.uFogHorizon };

  const lava = new THREE.Mesh(new THREE.CircleGeometry(V.lavaR + 1.2, 48).rotateX(-Math.PI / 2), lavaMaterial(time));
  lava.position.set(V.x, V.lava, V.z);

  const smoke = billboards(PUFFS, uniforms, `
    attribute vec4 seed; uniform float uTime; varying vec2 vUv; varying float vLife, vFade, vSeed, vHaze; ${HAZE}
    void main() {
      vLife = fract(uTime * 0.026 + seed.x);
      float angle = seed.y * 6.283;
      vec3 p = vec3(cos(angle), 0.0, sin(angle)) * seed.z * mix(9.0, 20.0, vLife);
      p.y = 4.0 + ${RISE.toFixed(1)} * pow(vLife, 0.8);
      p.xz += vec2(95.0, 50.0) * vLife * vLife; // se lo lleva el viento
      vec4 at = modelMatrix * vec4(p, 1.0);
      vHaze = haze(at.xyz);
      float turn = angle + vLife * (seed.w - 0.5) * 3.0;
      vec4 mv = viewMatrix * at;
      mv.xy += mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy * mix(13.0, 74.0, vLife) * (0.75 + seed.w * 0.5);
      vUv = position.xy * 2.0; vSeed = seed.w * 40.0;
      // desde dentro del cráter no hay que ver el cartel en la cara
      vFade = smoothstep(0.0, 0.06, vLife) * pow(1.0 - vLife, 1.4) * smoothstep(8.0, 45.0, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`, `
    uniform float uNight; uniform vec3 uFogHorizon; varying vec2 vUv; varying float vLife, vFade, vSeed, vHaze; ${NOISE}
    void main() {
      float ball = 1.0 - dot(vUv, vUv);
      if (ball <= 0.0) discard;
      float puff = vNoise(vUv * 2.2 + vSeed) * 0.65 + vNoise(vUv * 5.1 - vSeed) * 0.35;
      float alpha = smoothstep(0.0, 0.75, ball) * smoothstep(0.18, 0.72, puff + ball * 0.25) * vFade * 0.62;
      vec3 color = mix(vec3(0.13, 0.125, 0.13), vec3(0.012, 0.012, 0.017), uNight) * (0.7 + puff * 0.7 + vUv.y * 0.15);
      color += vec3(1.0, 0.24, 0.04) * pow(1.0 - vLife, 7.0) * (0.12 + 0.55 * uNight) * (0.5 + puff); // la lava la alumbra por debajo
      gl_FragColor = vec4(mix(color, uFogHorizon, vHaze), alpha);
      ${OUT}
    }`);

  const sparks = billboards(SPARKS, uniforms, `
    attribute vec4 seed; uniform float uTime; varying vec2 vUv; varying float vLife;
    void main() {
      vLife = fract(uTime * (0.09 + seed.w * 0.09) + seed.x);
      float angle = seed.y * 6.283;
      vec3 p = vec3(cos(angle), 0.0, sin(angle)) * sqrt(seed.z) * ${(V.lavaR - 1).toFixed(1)};
      p.y = vLife * (14.0 + seed.w * 34.0);
      p.xz += vec2(sin(uTime * 1.3 + seed.w * 30.0), cos(uTime * 1.1 + seed.y * 30.0)) * (0.4 + vLife * 2.5);
      vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
      mv.xy += position.xy * max(0.13 + seed.w * 0.12, -mv.z * 0.0022);
      vUv = position.xy * 2.0;
      gl_Position = projectionMatrix * mv;
    }`, `
    varying vec2 vUv; varying float vLife;
    void main() {
      float d = 1.0 - dot(vUv, vUv);
      if (d <= 0.0) discard;
      gl_FragColor = vec4(mix(vec3(3.2, 1.3, 0.3), vec3(1.6, 0.2, 0.02), vLife), d * (1.0 - vLife));
      ${OUT}
    }`, THREE.AdditiveBlending);

  // El resplandor sobre el cráter: solo de noche
  const halo = billboards(1, uniforms, `
    varying vec2 vUv; varying float vHaze; ${HAZE}
    void main() {
      vec4 at = modelMatrix * vec4(0.0, 48.0, 0.0, 1.0);
      vHaze = haze(at.xyz);
      at.xyz += normalize(at.xyz - cameraPosition) * 80.0; // detrás del monte: así no corta sus paredes
      vec4 mv = viewMatrix * at;
      mv.xy += position.xy * vec2(420.0, 330.0);
      vUv = position.xy * 2.0;
      gl_Position = projectionMatrix * mv;
    }`, `
    uniform float uNight, uTime; varying vec2 vUv; varying float vHaze;
    void main() {
      float d = max(0.0, 1.0 - length(vUv));
      float beat = 0.9 + 0.1 * sin(uTime * 0.9) * sin(uTime * 0.37 + 1.0);
      gl_FragColor = vec4(vec3(1.0, 0.22, 0.04) * d * d * d * d * 0.26 * uNight * beat * (1.0 - vHaze * 0.6), 1.0);
      ${OUT}
    }`, THREE.AdditiveBlending);

  smoke.renderOrder = 1;
  sparks.renderOrder = 2;
  for (const m of [lava, smoke, sparks, halo]) scene.add(still(m));

  return {
    // eye: desde dónde se mira. Devuelve cuánto se oye (de 0 a 1)
    update(now, eye, dark) {
      time.value = now;
      night.value = dark;
      const d = craterDistance(eye.x, eye.z);
      lava.visible = sparks.visible = d < NEAR * 3;
      sparks.visible &&= d < NEAR;
      halo.visible = dark > 0.02;
      const beat = 0.9 + 0.1 * Math.sin(now * 1.7) * Math.sin(now * 0.63 + 1);
      lavaGlow.value = (0.3 + 1.1 * dark) * beat;
      if (d < V.rim + 14) { // dentro, la luz compartida es la de la lava
        hearth.position.set(V.x, V.lava + 5, V.z);
        hearth.distance = 48;
        hearth.intensity = (60 + 60 * dark) * beat;
      }
      return Math.max(0, 1 - d / 110) ** 2;
    },
  };
}
