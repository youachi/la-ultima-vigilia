// Atmósfera aplicada a TODOS los materiales de la escena:
//   1) Bruma de altura con dispersión del sol: el aire acumula luz con la distancia, sobre todo
//      en lo bajo; las montañas lejanas se vuelven azuladas y hacia el sol la bruma brilla.
//      (Es la "perspectiva aérea" que da sensación de enormidad a los paisajes.)
//   2) Sombras de las montañas: un trabajador en segundo plano calcula qué zonas quedan tapadas
//      del sol por el relieve y el shader oscurece ahí la luz directa. Así, al atardecer, las
//      cumbres proyectan sombras de cientos de metros sobre los valles.
// Se hace modificando los trozos de shader de Three.js que comparten todos sus materiales.

import * as THREE from 'three';

const SHADE_RES = 512;

export function createAtmosphere(grid) {
  // ---- textura de sombras del relieve (R) y oclusión ambiental (G) ----
  const shadeData = new Uint8Array(SHADE_RES * SHADE_RES * 4).fill(255);
  const shadeTex = new THREE.DataTexture(shadeData, SHADE_RES, SHADE_RES, THREE.RGBAFormat);
  shadeTex.minFilter = shadeTex.magFilter = THREE.LinearFilter;
  shadeTex.needsUpdate = true;

  const uniforms = {
    tTerrainShade: { value: shadeTex },
    uShadeWorld: { value: grid.world },
    uFogSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uFogSunColor: { value: new THREE.Color() },
    uFogHorizon: { value: new THREE.Color() },
    // densidad, caída con la altura, altura base, distancia a la que todo es bruma
    uFogParams: { value: new THREE.Vector4(0.0007, 0.010, 0, 6500) },
  };

  // Mapa de alturas reducido a 512x512 para el trabajador
  const step = grid.heightRes / SHADE_RES;
  const small = new Float32Array(SHADE_RES * SHADE_RES);
  for (let y = 0; y < SHADE_RES; y++) {
    for (let x = 0; x < SHADE_RES; x++) small[y * SHADE_RES + x] = grid.heights[Math.floor((y + 0.5) * step) * grid.heightRes + Math.floor((x + 0.5) * step)];
  }
  let worker = null;
  try {
    worker = new Worker(new URL('./shadow-worker.js', import.meta.url), { type: 'module' });
    worker.postMessage({ type: 'init', heights: small, res: SHADE_RES, world: grid.world });
  } catch {
    worker = null; // sin trabajadores (pruebas automáticas): sin sombras de montañas
  }
  let busy = false;
  let requestId = 0;
  const lastDir = new THREE.Vector3(0, -1, 0);
  if (worker) {
    worker.onmessage = (e) => {
      shadeTex.image.data.set(e.data.data);
      shadeTex.needsUpdate = true;
      busy = false;
    };
  }

  // ---- parche para los materiales ----
  const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= atmoSunVisibility();',
  );
  const FOG = `
    #ifdef USE_FOG
      vec3 aRay = vAtmoWorld - cameraPosition;
      float aDist = length(aRay);
      vec3 aDir = aRay / max(aDist, 0.001);
      float aH = cameraPosition.y - uFogParams.z;
      float aT = aDir.y * uFogParams.y * aDist;
      float aInt = uFogParams.x * exp(-aH * uFogParams.y) * aDist * (abs(aT) > 0.0001 ? (1.0 - exp(-aT)) / aT : 1.0);
      float aFog = 1.0 - exp(-aInt);
      aFog = max(aFog, smoothstep(uFogParams.w * 0.55, uFogParams.w, aDist));
      float aSun = pow(max(dot(aDir, uFogSunDir), 0.0), 8.0);
      vec3 aCol = mix(uFogHorizon, uFogSunColor, aSun * 0.75);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, aCol, aFog);
    #endif`;

  function patch(material) {
    if (!material || material.userData.atmo) return;
    if (!(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial || material.isMeshBasicMaterial)) return;
    material.userData.atmo = true;
    const orig = material.onBeforeCompile;
    const origKey = material.customProgramCacheKey.call(material);
    material.onBeforeCompile = (shader, renderer) => {
      orig?.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAtmoWorld;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvAtmoWorld = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vAtmoWorld;
          uniform sampler2D tTerrainShade;
          uniform float uShadeWorld;
          uniform vec3 uFogSunDir, uFogSunColor, uFogHorizon;
          uniform vec4 uFogParams;
          float atmoSunVisibility() {
            vec2 uv = vAtmoWorld.xz / uShadeWorld + 0.5;
            if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
            return texture2D(tTerrainShade, uv).r;
          }`)
        .replace('#include <lights_fragment_begin>', LIGHTS)
        .replace('#include <fog_fragment>', FOG);
    };
    material.customProgramCacheKey = () => `${origKey}|atmo`;
    material.needsUpdate = true;
  }

  function patchObject(o) {
    if (!o.material) return;
    if (Array.isArray(o.material)) o.material.forEach(patch);
    else patch(o.material);
  }
  const patchScene = (scene) => scene.traverse(patchObject);

  // Cada fotograma: colores y dirección del sol para la bruma; y, si el sol se ha movido,
  // pedimos al trabajador nuevas sombras de montaña
  function update(skyState) {
    uniforms.uFogSunDir.value.copy(skyState.sunDir);
    uniforms.uFogHorizon.value.copy(skyState.fogColor);
    uniforms.uFogSunColor.value.copy(skyState.lightColor).multiplyScalar(0.9 * skyState.daylight).lerp(skyState.fogColor, 0.35);
    if (worker && !busy && lastDir.angleTo(skyState.lightDir) > 0.012) {
      busy = true;
      lastDir.copy(skyState.lightDir);
      worker.postMessage({ type: 'sun', dir: [lastDir.x, lastDir.y, lastDir.z], id: ++requestId });
    }
  }

  return { uniforms, patch, patchObject, patchScene, update, shadeTex };
}
