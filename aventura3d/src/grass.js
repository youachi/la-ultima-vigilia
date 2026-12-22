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
};

// Brizna: 4 tramos que se estrechan hasta la punta (x: -0.5..0.5 a lo ancho, y: 0..1 alto)
function bladeGeometry() {
  const levels = [[0, 1], [0.35, 0.82], [0.68, 0.5]];
  const pos = [];
  for (const [y, w] of levels) pos.push(-0.5 * w, y, 0, 0.5 * w, y, 0);
  pos.push(0, 1, 0);
  const idx = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6];
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

// Flor: tallo fino + corola de 6 pétalos (aPart: 0 tallo, 1 pétalo, 2 centro)
function flowerGeometry() {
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
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = i % 2 === 0 ? 1 : 0.45; // puntas y entrantes: forma de flor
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
  return new THREE.InstancedBufferAttribute(a, 4);
}

function makeMaterial(grid, kind, field) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  const uniforms = {
    ...shared,
    uField: { value: field },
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
        ${flower ? 'attribute float aPart;' : ''}
        uniform float uTime, uField, uMapWorld;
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
        float keep = step(aSeed.w, dens) * fade;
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
          float wid = mix(0.034, 0.1, smoothstep(3.0, 26.0, length(wp - gCam))) * (0.7 + 0.6 * fract(aSeed.z * 13.7)) * keep;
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
        varying vec3 vGrassCol;
        varying float vTip;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vGrassCol;')
      // luz que atraviesa las briznas cuando se mira hacia el sol (contraluz)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float back = pow(max(dot(normalize(-vViewPosition), uSunView), 0.0), 3.0);
        totalEmissiveRadiance += vGrassCol * uSunColor * back * vTip * 0.45;`);
  };
  mat.customProgramCacheKey = () => `grass-${kind}`;
  return mat;
}

const QUALITY = {
  alta: { blades: 700000, field: 88, flowers: 30000 },
  media: { blades: 360000, field: 70, flowers: 16000 },
  baja: { blades: 140000, field: 52, flowers: 7000 },
};

export function createGrass(scene, grid) {
  const max = QUALITY.alta;
  const bladeGeo = bladeGeometry();
  bladeGeo.setAttribute('aSeed', seeds(max.blades, 12345));
  bladeGeo.instanceCount = max.blades;
  const blades = new THREE.Mesh(bladeGeo, makeMaterial(grid, 'blade', max.field));

  const flowerGeo = flowerGeometry();
  flowerGeo.setAttribute('aSeed', seeds(max.flowers, 777));
  flowerGeo.instanceCount = max.flowers;
  const flowers = new THREE.Mesh(flowerGeo, makeMaterial(grid, 'flower', max.field * 0.85));

  for (const m of [blades, flowers]) {
    m.frustumCulled = false; // se colocan en el shader: Three.js no conoce su posición real
    m.receiveShadow = true;
    m.userData.noAO = true;  // ver postfx.js
    scene.add(m);
  }

  const sunView = new THREE.Vector3();
  return {
    setQuality(q) {
      const c = QUALITY[q];
      bladeGeo.instanceCount = c.blades;
      flowerGeo.instanceCount = c.flowers;
      blades.material.userData.uniforms.uField.value = c.field;
      flowers.material.userData.uniforms.uField.value = c.field * 0.85;
    },
    // camera: para el contraluz; sunDir/sunColor: del cielo; player: posición de Maren
    update(time, player, camera, sunDir, sunColor) {
      shared.uTime.value = time;
      shared.uPlayer.value.set(player.x, player.y, player.z);
      sunView.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      shared.uSunView.value.copy(sunView);
      if (sunColor) shared.uSunColor.value.copy(sunColor);
    },
  };
}
