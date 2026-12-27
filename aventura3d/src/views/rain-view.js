// La lluvia dibujada: gotas alrededor de la cámara y salpicaduras en el suelo y en el agua. Las mueve la tarjeta
// gráfica a partir de la hora, en dos dibujos. Bajo un techo de la aldea no llueve. Cuándo llueve: sim/weather.js.

import * as THREE from 'three';
import { HOUSES } from '../sim/village-data.js';
import { HAMLETS } from '../sim/hamlets-data.js';
import { houseBase, awningPosts } from '../sim/village.js';
import { DROPS } from '../sim/weather.js';

const COUNT = { alta: [3200, 700], media: [2000, 400], baja: [1100, 0] }; // gotas y salpicaduras según la calidad
const BOX = [30, 18, 30]; // caja de gotas alrededor de la cámara (m)
const SPLASH = 22;        // lado del cuadrado con salpicaduras
const SOAK = 25;          // segundos que tarda el suelo en mojarse...
const DRAIN = 80;         // ...y en secarse

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Techos: [x0, z0, x1, z1] y su altura
// town: los de ese caserío; sin él, los de Halmar
function roofs(town) {
  const rects = [];
  const tops = [];
  const add = (x0, z0, x1, z1, top) => { rects.push(new THREE.Vector4(x0, z0, x1, z1)); tops.push(top); };
  for (const h of HOUSES.filter((q) => q.town === town)) {
    const [x, z, y] = [h.w / 2, h.d / 2, houseBase(h)];
    add(h.x - x - 0.3, h.z - z - 0.3, h.x + x + 0.3, h.z + z + 0.3, y + h.h + 0.3);
    if (h.porch) add(h.x + x, h.z - 1.85, h.x + x + 1.35, h.z + 1.85, y + 2.5); // su puerta da al este
    if (h.awning) { const [p, q] = awningPosts(h); add(p.x - 0.35, h.z + z, q.x + 0.35, p.z + 0.3, y + 2.5); }
  }
  return { rects, tops };
}

function instanced(count) {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  return geo;
}

export function createRain(scene, grid) {
  // La tarjeta gráfica solo mira los techos del sitio en el que estás. Todas las listas miden lo mismo
  const sets = [{ x: 0, z: 30, ...roofs() }, ...HAMLETS.map((t) => ({ x: t.x, z: t.z, ...roofs(t.id) }))];
  const most = Math.max(...sets.map((s) => s.rects.length));
  for (const s of sets) while (s.rects.length < most) { s.rects.push(new THREE.Vector4()); s.tops.push(-1000); }
  const { rects, tops } = sets[0];
  const uniforms = {
    uTime: { value: 0 }, uPower: { value: 0 }, uLight: { value: new THREE.Color() },
    uRoofs: { value: rects }, uTops: { value: tops },
    tHeight: { value: grid.heightTex }, uWorld: { value: grid.world },
  };
  const common = `
    attribute vec4 seed; uniform float uTime, uPower;
    uniform vec4 uRoofs[${rects.length}]; uniform float uTops[${rects.length}];
    varying vec2 vUv; varying float vFade;
    float covered(vec3 p) {
      for (int i = 0; i < ${rects.length}; i++) if (p.x > uRoofs[i].x && p.z > uRoofs[i].y && p.x < uRoofs[i].z && p.z < uRoofs[i].w && p.y < uTops[i]) return 1.0;
      return 0.0;
    }`;
  const end = `
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`;
  const layer = (geo, vertexShader, fragmentShader) => {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader, fragmentShader }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3; // por delante del agua
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };

  const drops = layer(instanced(COUNT.alta[0]), `${common}
    const vec3 BOX = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')});
    void main() {
      vec3 fall = vec3(1.6, -13.0 - 4.0 * seed.w, 0.9);
      // cada gota cae por el mundo, no con la cámara: al salir de la caja vuelve a entrar por el otro lado
      vec3 p = cameraPosition + mod(seed.xyz * BOX + fall * uTime - cameraPosition, BOX) - BOX * 0.5;
      vec3 dir = normalize(fall);
      vec3 eye = p - cameraPosition;
      float d = length(eye);
      vec3 side = normalize(cross(dir, eye));
      vec3 at = p + dir * position.y * (0.45 + 0.3 * seed.w) + side * position.x * max(0.006, d * 0.0014);
      vUv = uv;
      vFade = smoothstep(0.6, 2.5, d) * smoothstep(BOX.x * 0.5, BOX.x * 0.3, d);
      gl_Position = covered(p) > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`, `
    uniform vec3 uLight; uniform float uPower; varying vec2 vUv; varying float vFade;
    void main() {
      gl_FragColor = vec4(uLight, vFade * uPower * 0.42 * smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.7, vUv.y));${end}
    }`);

  const splashes = layer(instanced(COUNT.alta[1]), `${common}
    uniform sampler2D tHeight; uniform float uWorld; varying float vRing;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      float t = uTime * (2.2 + seed.w) + seed.z * 7.0;
      float turn = mod(floor(t), 512.0);
      float life = fract(t);
      vec2 cell = vec2(hash(vec2(turn, seed.x)), hash(vec2(seed.y, turn))) * ${SPLASH.toFixed(1)};
      vec2 xz = cameraPosition.xz + mod(cell - cameraPosition.xz, ${SPLASH.toFixed(1)}) - ${(SPLASH / 2).toFixed(1)};
      float ground = texture2D(tHeight, xz / uWorld + 0.5).r;
      vRing = step(ground, 0.0); // en el agua, un cerco; en tierra, una salpicadura
      vec3 p = vec3(xz.x, max(ground, 0.0) + 0.02, xz.y);
      vec4 mv = viewMatrix * vec4(p, 1.0);
      if (vRing > 0.5) mv = viewMatrix * vec4(p + vec3(position.x, 0.0, position.y) * (0.05 + life * 0.35), 1.0);
      else mv.xy += vec2(position.x, (position.y + 0.5) * 0.7) * (0.025 + life * 0.05);
      vUv = uv * 2.0 - 1.0;
      vFade = (1.0 - life) * smoothstep(${(SPLASH / 2).toFixed(1)}, 5.0, distance(p.xz, cameraPosition.xz));
      gl_Position = covered(p) > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
    }`, `
    uniform vec3 uLight; uniform float uPower; varying vec2 vUv; varying float vFade, vRing;
    void main() {
      float r = length(vUv);
      float shape = vRing > 0.5 ? smoothstep(0.65, 0.85, r) * smoothstep(1.0, 0.9, r) : smoothstep(1.0, 0.2, r) * 0.7;
      gl_FragColor = vec4(uLight, shape * vFade * uPower * 0.6);${end}
    }`);

  let quality = 'alta';
  const soaked = { value: 0 }; // cuánta agua tiene el suelo (la usa terrain-material.js)
  return {
    soaked,
    setQuality(q) { quality = q; },
    // level: el de sim/weather.js. sky: estado del cielo, para el color de las gotas
    update(time, dt, level, sky, me) {
      const power = smooth(DROPS, 1, level);
      soaked.value = Math.max(0, Math.min(1, soaked.value + (power > soaked.value ? dt / SOAK : power < soaked.value ? -dt / DRAIN : 0)));
      drops.visible = power > 0;
      splashes.visible = power > 0 && COUNT[quality][1] > 0;
      if (!drops.visible) return;
      if (me) {
        const d = (s) => Math.hypot(me.x - s.x, me.z - s.z);
        const here = sets.reduce((a, b) => (d(b) < d(a) ? b : a));
        uniforms.uRoofs.value = here.rects;
        uniforms.uTops.value = here.tops;
      }
      drops.geometry.instanceCount = Math.ceil(COUNT[quality][0] * (0.25 + 0.75 * power));
      splashes.geometry.instanceCount = Math.ceil(COUNT[quality][1] * power);
      uniforms.uTime.value = time % 3600;
      uniforms.uPower.value = 0.4 + 0.6 * power;
      uniforms.uLight.value.copy(sky.fogColor).multiplyScalar(1.5).addScalar(0.03 + 0.11 * sky.night); // de noche las alumbran las farolas y la luna tapada
    },
    showAll() { drops.visible = splashes.visible = true; drops.geometry.instanceCount = splashes.geometry.instanceCount = 1; },
  };
}
