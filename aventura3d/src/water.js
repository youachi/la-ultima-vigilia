// Agua realista para el mar y los lagos:
//   - Refleja el cielo (material casi liso) y el brillo del sol.
//   - Dos capas de ondas (mapa de normales) que se desplazan en direcciones distintas.
//   - Color según la profundidad: turquesa transparente en la orilla, azul oscuro en lo hondo.
//     Para saber la profundidad, guardamos la altura del terreno en una textura ("mapa de alturas").
//   - Espuma suave en los últimos metros antes de la orilla: rompe en la costa y casi no se ve tierra adentro.

import * as THREE from 'three';
import { WATER_LEVEL } from './sim/config.js';

// Mapa de normales de olas, generado con código y "repetible" sin costuras
function makeWaterNormals(size = 256) {
  const h = new Float32Array(size * size);
  const waves = [];
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const k = 1 + Math.floor(Math.random() * 7); // números enteros de ondas -> sin costuras
    waves.push({ kx: Math.round(Math.cos(a) * k), ky: Math.round(Math.sin(a) * k), amp: 1 / (k + 1), ph: Math.random() * 6.28 });
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const w of waves) v += Math.sin(((w.kx * x + w.ky * y) / size) * Math.PI * 2 + w.ph) * w.amp;
      h[y * size + x] = v;
    }
  }
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 2.2;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// grid: mapa de alturas compartido (ver terrain-grid.js) para saber la profundidad
export function createWater(scene, grid) {
  const normals = makeWaterNormals();
  normals.repeat.set(9000 / 14, 9000 / 14); // una "baldosa" de olas cada 14 m
  const time = { value: 0 };

  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.04,
    metalness: 0,
    normalMap: normals,
    normalScale: new THREE.Vector2(0.55, 0.55),
    transparent: true,
    envMapIntensity: 1.15,
  });
  const uniforms = {
    time,
    tHeight: { value: grid.heightTex },
    hmapWorld: { value: grid.world },
    waterLevel: { value: WATER_LEVEL },
    shallowColor: { value: new THREE.Color('#3fa7a0') },
    deepColor: { value: new THREE.Color('#0b2f4a') },
  };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float time, hmapWorld, waterLevel;
        uniform sampler2D tHeight;
        uniform vec3 shallowColor, deepColor;
        varying vec3 vWaterPos;
        float gDepth;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 huv = vWaterPos.xz / hmapWorld + 0.5;
        float ground = texture2D(tHeight, huv).r;
        gDepth = max(0.0, waterLevel - ground);
        // manchas grandes y lentas: el agua no es toda del mismo color
        float patches = texture2D(normalMap, vWaterPos.xz * 0.0016 + time * 0.0009).x - 0.5;
        diffuseColor.rgb = mix(shallowColor, deepColor, smoothstep(0.0, 6.0, gDepth + patches * 2.0));
        diffuseColor.rgb *= 1.0 + patches * 0.5;
        diffuseColor.a = mix(0.15, 0.93, smoothstep(0.0, 2.8, gDepth));
        diffuseColor.a = mix(diffuseColor.a, 1.0, smoothstep(4.0, 7.5, gDepth)); // en alta mar no se ve el fondo
        // espuma en la orilla, que va y viene
        float wave = 0.5 + 0.5 * sin(time * 1.6 - gDepth * 9.0 + vWaterPos.x * 0.15);
        // la espuma se deshace en encaje, con el mismo mapa de olas
        float lace = texture2D(normalMap, vWaterPos.xz * 0.11 + vec2(time * 0.02, -time * 0.015)).y * texture2D(normalMap, vWaterPos.zx * 0.19 - time * 0.017).x * 4.0;
        // metros que faltan hasta la orilla: en una charca plana la profundidad sola llenaría todo de espuma
        vec2 e = vec2(1.5 / hmapWorld, 0.0);
        float bed = length(vec2(texture2D(tHeight, huv + e).r - texture2D(tHeight, huv - e).r, texture2D(tHeight, huv + e.yx).r - texture2D(tHeight, huv - e.yx).r)) / 3.0;
        float shore = gDepth / max(bed, 0.02);
        float open = smoothstep(430.0, 520.0, length(vWaterPos.xz)); // mar abierto = 1, tierra adentro = 0
        float foam = (1.0 - smoothstep(0.0, 0.5, gDepth)) * (0.55 + 0.45 * wave) * smoothstep(0.55, 1.15, lace);
        // segunda línea de espuma que llega desde dentro
        float surf = smoothstep(0.8, 1.0, sin(time * 0.7 + gDepth * 3.2)) * (1.0 - smoothstep(0.5, 1.8, gDepth)) * smoothstep(0.02, 0.3, gDepth);
        foam = max(foam, surf * smoothstep(0.75, 1.25, lace) * 0.8);
        foam *= (1.0 - smoothstep(mix(1.0, 3.0, open), mix(3.5, 8.0, open), shore)) * mix(0.45, 1.0, open);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.95), foam * 0.75);
        diffuseColor.a = max(diffuseColor.a, foam * 0.8);`)
      // dos capas de olas que se mueven en direcciones distintas
      .replace('#include <normal_fragment_maps>', `
        vec2 wuv = vNormalMapUv;
        vec3 w1 = texture2D(normalMap, wuv + vec2(time * 0.011, time * 0.007)).xyz * 2.0 - 1.0;
        vec3 w2 = texture2D(normalMap, wuv * 0.61 + vec2(-time * 0.008, time * 0.012)).xyz * 2.0 - 1.0;
        // oleaje largo: se nota de lejos, donde el rizo fino ya no se distingue
        vec3 w3 = texture2D(normalMap, wuv * 0.13 + vec2(time * 0.004, -time * 0.003)).xyz * 2.0 - 1.0;
        float farAway = smoothstep(20.0, 160.0, length(vViewPosition));
        vec2 slope = (w1.xy + w2.xy) * mix(1.0, 0.45, farAway) + w3.xy * mix(0.5, 1.1, farAway);
        vec3 mapN = normalize(vec3(slope * normalScale, w1.z * w2.z));
        normal = normalize(tbn * mapN);`);
  };

  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), material);
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_LEVEL;
  water.renderOrder = 1; // después del terreno (es transparente)
  scene.add(water);
  return { update: (t) => { time.value = t; } };
}
