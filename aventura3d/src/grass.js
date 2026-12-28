// Campos de hierba densos (cientos de miles de briznas) y flores, calculados en la GPU.
//
// Truco del "campo infinito": solo existen las briznas de un cuadrado alrededor de la cámara.
// Cada brizna tiene una posición fija dentro de ese cuadrado; cuando la cámara avanza, las que
// quedan atrás "saltan" al otro lado (posición = la suya + un múltiplo del tamaño del campo).
// Así parece que el mundo entero está cubierto de hierba.
// Para cada brizna el shader lee la altura del suelo (heightTex) y cuánta hierba debe haber
// ahí (groundTex). Las ráfagas de viento son ruido que se desplaza por el campo, y la hierba
// se aparta alrededor de Maren.

import * as THREE from 'three';
import { GRID_WORLD } from './terrain-grid.js';
import { terrainHeight } from './sim/terrain.js';
import { still } from './views/asleep.js';

const NOISE_GLSL = `
  float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y);
  }`;

// Uniformes compartidos por hierba y flores (los actualiza update())
const shared = {
  uTime: { value: 0 },
  uPlayer: { value: new THREE.Vector3() },
  uWind: { value: new THREE.Vector2(0.8, 0.6).normalize() },
  uSunView: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color(1, 0.95, 0.85) },
  uCorners: { value: 1 }, // cuánto le afecta la sombra de rincones (1 si la calidad no la lleva)
};

// Brizna: tramos que se estrechan hasta la punta (x: -0.5..0.5 a lo ancho, y: 0..1 alto).
// levels: [altura, anchura] de cada tramo
function bladeGeometry(levels) {
  const pos = [];
  for (const [y, w] of levels) pos.push(-0.5 * w, y, 0, 0.5 * w, y, 0);
  pos.push(0, 1, 0);
  const idx = [];
  for (let i = 0; i < levels.length; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2);
    if (i < levels.length - 1) idx.push(a + 1, a + 3, a + 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

// Flor: tallo fino + corola (n = 12: 6 pétalos con sus entrantes; n = 6: redonda, para lejos) (aPart: 0 tallo, 1 pétalo, 2 centro)
function flowerGeometry(n) {
  const pos = [];
  const part = [];
  const idx = [];
  // tallo (dos planos cruzados)
  for (const r of [0, Math.PI / 2]) {
    const b = pos.length / 3;
    const cx = Math.cos(r) * 0.012;
    const cz = Math.sin(r) * 0.012;
    pos.push(-cx, 0, -cz, cx, 0, cz, cx, 0.9, cz, -cx, 0.9, -cz);
    part.push(0, 0, 0, 0);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // corola: abanico de pétalos alrededor de un centro
  const c = pos.length / 3;
  pos.push(0, 0.93, 0);
  part.push(2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = n < 12 ? 0.8 : i % 2 === 0 ? 1 : 0.45; // puntas y entrantes: forma de flor
    pos.push(Math.cos(a) * r, 0.9 + (i % 2) * 0.02, Math.sin(a) * r);
    part.push(1);
  }
  for (let i = 0; i < n; i++) idx.push(c, c + 1 + i, c + 1 + ((i + 1) % n));
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx);
  return g;
}

function seeds(count, salt) {
  const a = new Float32Array(count * 4);
  let s = salt;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < a.length; i++) a[i] = rnd();
  return a;
}

function makeMaterial(grid, kind, field) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  const uniforms = {
    ...shared,
    uField: { value: field },
    uShare: { value: 1 }, // parte de las briznas que se dibuja con esta calidad
    tHeight: { value: grid.heightTex },
    tGround: { value: grid.groundTex },
    uMapWorld: { value: GRID_WORLD },
  };
  mat.userData.uniforms = uniforms;
  const flower = kind === 'flower';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aSeed;
        attribute float aRank;
        ${flower ? 'attribute float aPart;' : ''}
        uniform float uTime, uField, uMapWorld, uShare;
        uniform vec3 uPlayer;
        uniform vec2 uWind;
        uniform sampler2D tHeight, tGround;
        varying vec3 vGrassCol;
        varying float vTip;
        vec3 gTransformed;
        ${NOISE_GLSL}`)
      // Todo el cálculo de la brizna va aquí (antes de las normales) y luego se reutiliza
      .replace('#include <beginnormal_vertex>', `
        vec2 gBase = (aSeed.xy - 0.5) * uField;
        vec2 gCam = cameraPosition.xz;
        vec2 wp = gBase + uField * floor((gCam - gBase) / uField + 0.5);
        vec2 muv = wp / uMapWorld + 0.5;
        float ground = texture2D(tHeight, muv).r;
        vec4 gt = texture2D(tGround, muv);
        float dens = ${flower ? 'gt.g' : 'gt.r'};
        float fade = 1.0 - smoothstep(uField * 0.34, uField * 0.5, length(wp - gCam));
        // de lejos hay menos briznas, y más anchas: las que sobran encogen poco a poco
        float part = mix(1.0, 0.38, smoothstep(10.0, 38.0, length(wp - gCam)));
        float keep = step(aSeed.w, dens) * fade * clamp((part - aRank / uShare) * 14.0, 0.0, 1.0);
        float ang = fract(aSeed.z * 7.31 + aSeed.x * 3.1) * 6.2831;
        vec2 bd = vec2(cos(ang), sin(ang));
        float yy = position.y;
        ${flower ? `
          float hgt = (0.28 + 0.22 * aSeed.z) * keep;
          float s = 0.07 * keep;
          vec3 gp = vec3(position.x * s, yy * hgt, position.z * s);
          if (aPart < 0.5) gp.xz = position.xz * keep;
        ` : `
          float hgt = (0.2 + 0.44 * aSeed.z * aSeed.z + 0.1 * aSeed.z) * (0.6 + 0.55 * dens) * keep * (0.7 + 0.6 * gNoise(wp * 0.09));
          // cerca, briznas finas; lejos, algo más anchas para que el campo siga tupido
          float wid = mix(0.034, 0.1, smoothstep(3.0, 26.0, length(wp - gCam))) * (1.0 + (1.0 / part - 1.0) * 0.6) * (0.7 + 0.6 * fract(aSeed.z * 13.7)) * keep;
          vec3 gp = vec3(bd.x * position.x * wid, yy * hgt, bd.y * position.x * wid);
        `}
        // viento: ráfagas (ruido que viaja por el campo) + temblor de cada brizna
        float gust = gNoise(wp * 0.035 - uWind * uTime * 0.9);
        float bend = (0.12 + 0.88 * gust * gust) * ${flower ? '0.45' : '0.85'} + 0.06 * sin(uTime * 5.0 + aSeed.x * 60.0);
        vec2 push = uWind * bend;
        // la hierba se aparta alrededor de Maren
        vec2 away = wp - uPlayer.xz;
        float pd = length(away);
        float pp = (1.0 - smoothstep(0.25, 1.25, pd)) * (1.0 - smoothstep(1.0, 2.5, abs(uPlayer.y - ground)));
        push += away / max(pd, 0.001) * pp * 1.8;
        float kb = yy * yy;
        gp.xz += push * kb * hgt;
        gp.y -= min(length(push), 1.2) * kb * hgt * 0.4;
        gTransformed = vec3(wp.x, ground - 0.03, wp.y) + gp;
        vTip = yy;
        ${flower ? `
          vec3 petals[4];
          petals[0] = vec3(0.95, 0.95, 0.9); petals[1] = vec3(1.0, 0.82, 0.2);
          petals[2] = vec3(0.55, 0.45, 0.95); petals[3] = vec3(0.95, 0.35, 0.4);
          int pi = int(floor(fract(aSeed.z * 31.7 + floor(wp.x * 0.05) * 0.37) * 4.0));
          vec3 pc = petals[pi];
          vGrassCol = aPart < 0.5 ? vec3(0.12, 0.25, 0.05) : (aPart > 1.5 ? vec3(1.0, 0.8, 0.2) : pc);
        ` : `
          vec3 lush = mix(vec3(0.13, 0.30, 0.05), vec3(0.28, 0.46, 0.09), gNoise(wp * 0.05));
          vec3 tipc = mix(lush, vec3(0.52, 0.48, 0.2), gt.b * 0.85);
          vGrassCol = mix(tipc * 0.42, tipc * 1.12, yy);
        `}
        vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) + vec3(bd.y, 0.0, -bd.x) * 0.3);
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(1.0, 0.0, 0.0);
        #endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = gTransformed;');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uSunView, uSunColor;
        uniform float uCorners;
        varying vec3 vGrassCol;
        varying float vTip;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vGrassCol;')
      // luz que atraviesa las briznas cuando se mira hacia el sol (contraluz)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float back = pow(max(dot(normalize(-vViewPosition), uSunView), 0.0), 3.0);
        totalEmissiveRadiance += vGrassCol * uSunColor * back * vTip * 0.45;`)
      // marca para la sombra de rincones: en la hierba casi no se aplica (ver postfx.js)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = uCorners;');
  };
  mat.customProgramCacheKey = () => `grass-${kind}`;
  return mat;
}

const QUALITY = {
  alta: { blades: 700000, field: 88, flowers: 30000 },
  media: { blades: 360000, field: 70, flowers: 16000 },
  baja: { blades: 140000, field: 52, flowers: 7000 },
};

// ---------------- Solo la hierba que se ve ----------------
// El cuadrado se reparte en CELLS x CELLS trozos y solo se dibujan los que tiene delante la cámara.
// Además, cuanto más lejos, menos briznas (algo más anchas, ver uShare y aRank en el shader) y más
// sencillas. Así se dibuja una séptima parte de los triángulos con el mismo aspecto.
const CELLS = 8;
const FLOWER_CELLS = 4; // son pocas: en trozos más grandes, la cuarta parte de dibujos
const SIMPLE = 15;  // a partir de estos metros, briznas y flores de pocas piezas
const THIN = [10, 38, 0.38]; // entre 10 y 38 m se va quedando en el 38 % (lo mismo que el shader)

const share = (d) => {
  const t = Math.min(1, Math.max(0, (d - THIN[0]) / (THIN[1] - THIN[0])));
  return 1 + (THIN[2] - 1) * t * t * (3 - 2 * t);
};

function createField(parent, count, salt, near, far, material, CELLS) {
  const all = seeds(count, salt);
  const cells = Array.from({ length: CELLS * CELLS }, () => []);
  for (let i = 0; i < count; i++) cells[Math.floor(all[i * 4 + 1] * CELLS) * CELLS + Math.floor(all[i * 4] * CELLS)].push(i);
  const tiles = cells.map((list, c) => {
    const seed = new Float32Array(list.length * 4);
    const rank = new Float32Array(list.length);
    list.forEach((from, i) => { seed.set(all.subarray(from * 4, from * 4 + 4), i * 4); rank[i] = i / list.length; });
    const aSeed = new THREE.InstancedBufferAttribute(seed, 4);
    const aRank = new THREE.InstancedBufferAttribute(rank, 1);
    const [nearGeo, farGeo] = [near, far].map((g) => {
      const geo = new THREE.InstancedBufferGeometry();
      for (const k in g.attributes) geo.setAttribute(k, g.attributes[k]);
      geo.setIndex(g.index);
      geo.setAttribute('aSeed', aSeed);
      geo.setAttribute('aRank', aRank);
      return geo;
    });
    const mesh = new THREE.Mesh(nearGeo, material);
    mesh.frustumCulled = false; // se colocan en el shader: Three.js no conoce su posición real
    mesh.receiveShadow = true;
    parent.add(still(mesh));
    return { mesh, nearGeo, farGeo, n: list.length, u: ((c % CELLS) + 0.5) / CELLS - 0.5, v: (Math.floor(c / CELLS) + 0.5) / CELLS - 0.5, x: NaN, z: NaN, box: new THREE.Box3() };
  });
  const uniforms = material.userData.uniforms;
  return {
    set(field, part) { uniforms.uField.value = field; uniforms.uShare.value = part; for (const t of tiles) t.x = NaN; },
    update(camera, frustum) {
      const field = uniforms.uField.value;
      const half = field / CELLS / 2;
      const c = camera.position;
      for (const t of tiles) {
        // el mismo salto que hace el shader: la copia de este trozo más cercana a la cámara
        const x = t.u * field + field * Math.round((c.x - t.u * field) / field);
        const z = t.v * field + field * Math.round((c.z - t.v * field) / field);
        if (x !== t.x || z !== t.z) {
          t.x = x; t.z = z;
          let lo = Infinity; let hi = -Infinity;
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const h = terrainHeight(x + i * half, z + j * half); lo = Math.min(lo, h); hi = Math.max(hi, h); }
          t.box.min.set(x - half - 1, lo - 2, z - half - 1);
          t.box.max.set(x + half + 1, hi + 3, z + half + 1);
        }
        const d = Math.hypot(Math.max(0, Math.abs(c.x - x) - half), Math.max(0, Math.abs(c.z - z) - half));
        t.mesh.visible = d < field / 2 && frustum.intersectsBox(t.box);
        if (!t.mesh.visible) continue;
        const geo = d > SIMPLE ? t.farGeo : t.nearGeo;
        geo.instanceCount = Math.ceil(t.n * share(d) * uniforms.uShare.value);
        t.mesh.geometry = geo;
      }
    },
  };
}

export function createGrass(scene, grid) {
  const max = QUALITY.alta;
  const blades = createField(scene, max.blades, 12345, bladeGeometry([[0, 1], [0.35, 0.82], [0.68, 0.5]]), bladeGeometry([[0, 1], [0.5, 0.7]]), makeMaterial(grid, 'blade', max.field), CELLS);
  const flowers = createField(scene, max.flowers, 777, flowerGeometry(12), flowerGeometry(6), makeMaterial(grid, 'flower', max.field * 0.85), FLOWER_CELLS);

  const sunView = new THREE.Vector3();
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  return {
    setQuality(q) {
      const c = QUALITY[q];
      shared.uCorners.value = q === 'alta' ? 0.12 : 1;
      blades.set(c.field, c.blades / max.blades);
      flowers.set(c.field * 0.85, c.flowers / max.flowers);
    },
    // camera: para el contraluz; sunDir/sunColor: del cielo; player: posición de Maren
    update(time, player, camera, sunDir, sunColor) {
      shared.uTime.value = time;
      shared.uPlayer.value.set(player.x, player.y, player.z);
      sunView.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      shared.uSunView.value.copy(sunView);
      if (sunColor) shared.uSunColor.value.copy(sunColor);
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      blades.update(camera, frustum);
      flowers.update(camera, frustum);
    },
  };
}
