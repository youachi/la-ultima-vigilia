// El fuego de las hogueras encendidas (sim/campfires.js): llama, brasas, humo y luz.
// Las piedras y los troncos son de cada campamento (places-view.js) y de la plaza (village-yard.js).

import * as THREE from 'three';
import { CAMPFIRES, isLit, fireY } from '../sim/campfires.js';
import { houseAt } from '../sim/village.js';
import { createSmoke } from '../smoke.js';

const FAR = 220;      // más lejos no se ve la llama (el humo, sí)
const CATCH = 1.6;    // segundos que tarda en prender

// La llama es un cartel que siempre mira a la cámara; su forma la dibuja la tarjeta gráfica
const VERTEX = `
  uniform float uSize; varying vec2 vUv;
  void main() {
    vUv = vec2(position.x * 2.0, position.y);
    vec4 at = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    at.xyz += right * position.x * 1.5 * uSize + vec3(0.0, position.y * 2.1 * uSize, 0.0);
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;
const FRAGMENT = `
  uniform float uTime, uSeed; varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float t = uTime + uSeed * 17.0;
    vec2 p = vUv;
    // el aire caliente la retuerce, más cuanto más arriba
    p.x += (noise(vec2(p.x * 1.5, p.y * 2.6 - t * 1.9)) - 0.5) * 0.9 * p.y;
    float n = noise(vec2(p.x * 3.5, p.y * 3.0 - t * 2.8)) * 0.65 + noise(vec2(p.x * 8.0, p.y * 6.0 - t * 4.6)) * 0.35;
    float width = 0.62 * (1.0 - p.y) * smoothstep(-0.05, 0.16, p.y) + 0.04;
    float body = 1.0 - abs(p.x) / width - p.y * 0.55 + (n - 0.5) * 1.5;
    float heat = smoothstep(0.0, 1.1, body);
    float alpha = smoothstep(0.02, 0.3, body) * smoothstep(1.0, 0.75, vUv.y);
    vec3 color = mix(vec3(1.5, 0.16, 0.02), vec3(2.4, 0.85, 0.12), smoothstep(0.1, 0.6, heat));
    color = mix(color, vec3(2.8, 1.9, 0.75), smoothstep(0.6, 1.0, heat));
    // chispas que se escapan
    for (int i = 0; i < 5; i++) {
      float s = float(i) * 0.37 + uSeed;
      float life = fract(t * (0.35 + 0.13 * fract(s * 7.0)) + s);
      vec2 at = vec2(sin(s * 40.0 + life * 5.0) * (0.12 + life * 0.45), life);
      float spark = smoothstep(0.022, 0.006, length((vUv - at) * vec2(0.36, 1.0))) * (1.0 - life);
      alpha = max(alpha, spark);
      color = mix(color, vec3(3.0, 1.2, 0.3), spark);
    }
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createFiresView(scene, hearth) {
  const plane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const coal = new THREE.CircleGeometry(0.42, 18).rotateX(-Math.PI / 2);
  const time = { value: 0 };
  const smoke = createSmoke(scene, CAMPFIRES.map((f) => ({ x: f.x, y: fireY(f) + 1.1, z: f.z, size: 0 })), { puffs: 34, rise: 13, drift: 1.6, density: 0.34, far: 420 });

  const views = CAMPFIRES.map((f, i) => {
    const size = { value: 0 };
    const flame = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: { uTime: time, uSeed: { value: i * 0.31 }, uSize: size }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false }));
    flame.position.set(f.x, fireY(f) + 0.08, f.z);
    flame.frustumCulled = false;
    flame.userData.noAO = true;
    const embers = new THREE.Mesh(coal, new THREE.MeshBasicMaterial({ color: '#000' }));
    embers.position.set(f.x, fireY(f) + 0.09, f.z);
    scene.add(flame, embers);
    return { f, i, size, flame, embers, lit: 0, first: true };
  });

  return {
    // hearth: la luz de los hogares de la aldea; cuando ninguna casa la necesita, es para la hoguera.
    // Devuelve a cuánto está el fuego encendido más cercano (para que se le oiga crepitar)
    update(dt, now, s, me, night) {
      time.value = now;
      let best = null;
      let bestD = Infinity;
      for (const v of views) {
        const on = isLit(v.f, s.flags);
        // al empezar la partida ya están encendidas; si la acabas de prender, crece
        v.lit = v.first ? (on ? 1 : 0) : on ? Math.min(1, v.lit + dt / CATCH) : 0;
        v.first = false;
        const d = Math.hypot(v.f.x - me.x, v.f.z - me.z);
        v.flame.visible = v.embers.visible = v.lit > 0 && d < FAR;
        v.size.value = v.lit * (2 - v.lit);
        const glow = v.lit * (0.8 + 0.2 * Math.sin(now * 5 + v.i));
        v.embers.material.color.setRGB(1.5 * glow, 0.3 * glow, 0.03 * glow);
        smoke.setSize(v.i, v.lit * 1.25);
        if (v.lit > 0 && d < bestD) { best = v; bestD = d; }
      }
      smoke.update(now, 1 - night);
      if (best && !houseAt(me.x, me.z) && bestD < (best.f.always ? 10 : 60)) {
        hearth.position.set(best.f.x, fireY(best.f) + 1.1, best.f.z);
        hearth.distance = 20;
        hearth.intensity = best.lit * (9 + night * 16) * (0.85 + 0.15 * Math.sin(now * 12) * Math.sin(now * 7.7 + 1));
      }
      return bestD;
    },
    // otra partida: que no parezca que se acaban de encender todas
    reset() { for (const v of views) v.first = true; },
  };
}
