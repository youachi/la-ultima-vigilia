// Material del terreno: mezcla varias texturas fotográficas según dónde esté cada punto.
//   - pradera, suelo de bosque, arena y nieve: según pesos que calculamos por vértice
//     (altura, cercanía al agua, zonas de bosque) -> atributo "splat"
//   - roca: en las pendientes fuertes, proyectada desde 3 lados (triplanar) para que no se estire
//   - camino de tierra: se calcula en la GPU con la distancia a cada tramo de camino,
//     así los bordes salen nítidos aunque los vértices estén a 1,5 m
// Se basa en MeshStandardMaterial (luz, sombras, niebla y reflejos de Three.js) y solo
// sustituimos cómo se obtienen el color y el relieve.

import * as THREE from 'three';
import { WORLD } from './sim/world-data.js';
import { LANES } from './sim/hamlets-data.js';
import { VOLCANO as V } from './sim/volcano.js';
import { lavaGlow } from './views/volcano-view.js';

// Ojo: WebGL admite como mucho 16 texturas por material y este va casi al límite. Por eso la nieve
// comparte relieve con la arena, y las sombras de montaña (tTerrainShade) las pone atmosphere.js.
// soaked: { value } cuánta agua tiene el suelo, de 0 a 1 (views/rain-view.js): se oscurece y en los caminos hay charcos
// groundTex: qué crece en cada sitio (hierba, flores, sequedad), ver terrain-grid.js
export function createTerrainMaterial(sets, groundTex, soaked) {
  // segmentos de camino como vec4 (ax, az, bx, bz)
  const segs = [];
  for (const road of [...WORLD.roads, ...LANES]) {
    for (let i = 0; i < road.length - 1; i++) segs.push(new THREE.Vector4(road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  }
  const MAX_SEGS = segs.length;
  const trail = V.trail.map(([x, z]) => new THREE.Vector2(x, z));

  const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const uniforms = {
    tMeadow: { value: sets.meadow.map }, tMeadowN: { value: sets.meadow.normalMap },
    tForest: { value: sets.forest.map }, tForestN: { value: sets.forest.normalMap },
    tSand: { value: sets.sand.map }, tSandN: { value: sets.sand.normalMap },
    tSnow: { value: sets.snow.map },
    tCliff: { value: sets.cliff.map }, tCliffN: { value: sets.cliff.normalMap },
    tDirt: { value: sets.dirt.map },
    tGround: { value: groundTex },
    uSoaked: soaked,
    uShadeWorldT: { value: 1440 },
    roadSegs: { value: segs },
    trail: { value: trail },
    uLava: lavaGlow,
    roadHalf: { value: WORLD.roadWidth / 2 },
  };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 splat;
        varying vec4 vSplat;
        varying vec3 vTPos;
        varying vec3 vTNormal;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vSplat = splat;
        vTPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTNormal = normalize(mat3(modelMatrix) * objectNormal);`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tMeadow, tMeadowN, tForest, tForestN, tSand, tSandN, tSnow, tCliff, tCliffN, tDirt, tGround;
        uniform float uShadeWorldT, uSoaked;
        uniform vec4 roadSegs[${MAX_SEGS}];
        uniform float roadHalf, uLava;
        uniform vec2 trail[${trail.length}];
        const vec2 CRATER = vec2(${V.x.toFixed(1)}, ${V.z.toFixed(1)});
        varying vec4 vSplat;
        varying vec3 vTPos;
        varying vec3 vTNormal;
        float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(tHash(i), tHash(i + vec2(1, 0)), f.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), f.x), f.y);
        }
        float roadDist(vec2 p) {
          float d = 1e5;
          for (int i = 0; i < ${MAX_SEGS}; i++) {
            vec2 a = roadSegs[i].xy, b = roadSegs[i].zw, ab = b - a;
            float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
            d = min(d, length(p - (a + ab * t)));
          }
          return d;
        }
        float trailDist(vec2 p) { // el sendero del volcán
          float d = 1e5;
          for (int i = 1; i < ${trail.length}; i++) {
            vec2 a = trail[i - 1], ab = trail[i] - a;
            d = min(d, length(p - (a + ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0))));
          }
          return d;
        }
        vec3 unpackN(vec4 t) { return t.xyz * 2.0 - 1.0; }
        // pesos de cada capa (se calculan una vez y se usan para color y relieve)
        float gCliff, gDirt, gPuddle;
        vec4 gSplat;
        vec3 gBlend;`)
      // ---- color ----
      .replace('#include <map_fragment>', `
        vec3 tN = normalize(vTNormal);
        vec2 uv = vTPos.xz;
        float n1 = tNoise(uv * 0.05);
        float n2 = tNoise(uv * 0.37);
        gSplat = vSplat / max(vSplat.x + vSplat.y + vSplat.z + vSplat.w, 1e-3);
        gBlend = pow(abs(tN), vec3(4.0));
        gBlend /= gBlend.x + gBlend.y + gBlend.z;
        // roca en las pendientes, con el borde roto por ruido
        gCliff = smoothstep(0.30, 0.46, 1.0 - tN.y + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.05);
        // camino: bordes irregulares y una franja de hierba gastada
        float rd = roadDist(uv) + (n2 - 0.5) * 0.7 + (n1 - 0.5) * 0.5;
        gDirt = 1.0 - smoothstep(roadHalf - 0.35, roadHalf + 0.45, rd);
        float worn = 1.0 - smoothstep(roadHalf, roadHalf + 2.2, rd);

        // pradera a dos escalas mezcladas: evita que se note la repetición de la foto
        vec3 meadow = mix(texture2D(tMeadow, uv * 0.20).rgb, texture2D(tMeadow, uv * 0.047).rgb, 0.3 + 0.4 * n1);
        meadow *= (0.85 + 0.3 * n1) * vec3(0.96, 1.08, 0.82); // manchas y un verde algo más vivo
        vec3 col = meadow * gSplat.x
                 + texture2D(tForest, uv * 0.25).rgb * gSplat.y
                 + texture2D(tSand, uv * 0.30).rgb * gSplat.z
                 + texture2D(tSnow, uv * 0.18).rgb * gSplat.w;
        // Las briznas solo existen cerca de la cámara; más allá pintamos el suelo del mismo verde
        // para que el campo no parezca un desierto y no se note dónde acaban
        vec4 gt = texture2D(tGround, uv / uShadeWorldT + 0.5);
        float camD = distance(vTPos, cameraPosition);
        vec3 lush = mix(vec3(0.13, 0.30, 0.05), vec3(0.28, 0.46, 0.09), n1);
        vec3 grassCol = mix(lush, vec3(0.52, 0.48, 0.20), gt.b * 0.85) * 0.62;
        float detail = dot(col, vec3(0.3, 0.59, 0.11)) * 2.2 + 0.45;
        float cover = smoothstep(0.02, 0.45, gt.r) * mix(0.45, 0.92, smoothstep(14.0, 40.0, camD));
        col = mix(col, grassCol * detail, cover);
        col = mix(col, col * vec3(0.95, 0.88, 0.75), worn * 0.5);
        col = mix(col, texture2D(tDirt, uv * 0.33).rgb, gDirt);
        vec3 p = vTPos * 0.11;
        vec3 cliff = texture2D(tCliff, p.zy).rgb * gBlend.x + texture2D(tCliff, p.xz).rgb * gBlend.y + texture2D(tCliff, p.xy).rgb * gBlend.z;
        // la foto es rojiza: le quitamos casi todo el color para que parezca roca gris
        cliff = mix(vec3(dot(cliff, vec3(0.3, 0.59, 0.11))), cliff, 0.25) * vec3(0.95, 0.95, 0.97);
        col = mix(col, cliff, gCliff);
        // el volcán: roca quemada y ceniza, con el sendero más claro
        float crater = distance(uv, CRATER);
        if (crater < 170.0) { // el sendero empieza a 151 m
          float burnt = 1.0 - smoothstep(${(V.edge - 40).toFixed(1)}, ${V.edge.toFixed(1)}, crater + (n1 - 0.5) * 30.0);
          col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(0.40, 0.36, 0.35) * (0.75 + 0.5 * n2), burnt * 0.92);
          float path = 1.0 - smoothstep(0.9, 1.9, trailDist(uv) + (n2 - 0.5) * 0.9);
          col = mix(col, texture2D(tDirt, uv * 0.33).rgb * mix(vec3(1.0), vec3(0.62, 0.58, 0.56), burnt), path * 0.8);
        }
        gPuddle = uSoaked * gDirt * (1.0 - gCliff) * smoothstep(0.97, 0.995, tN.y) * smoothstep(1.62 - 0.32 * uSoaked, 1.72 - 0.32 * uSoaked, n2 + n1 + tNoise(uv * 1.1) * 0.35);
        col *= 1.0 - uSoaked * (0.28 + 0.3 * gPuddle);
        diffuseColor.rgb *= col;`)
      // ---- rugosidad: la nieve y la arena mojada brillan algo más ----
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = roughness - 0.25 * gSplat.w - 0.1 * gSplat.z * (1.0 - smoothstep(0.0, 1.2, vTPos.y));
        roughnessFactor = mix(roughnessFactor - 0.22 * uSoaked * (0.4 + gDirt), 0.06, gPuddle);`)
      // ---- la lava alumbra las paredes del cráter ----
      .replace('#include <emissivemap_fragment>', `
        float lavaD = distance(vTPos, vec3(CRATER.x, ${V.lava.toFixed(1)}, CRATER.y));
        if (lavaD < 100.0) {
          float open = 1.0 - smoothstep(${(V.rim - 1).toFixed(1)}, ${(V.rim + 5).toFixed(1)}, distance(vTPos.xz, CRATER));
          float shore = (1.0 - smoothstep(0.0, 0.55, abs(vTPos.y - ${V.lava.toFixed(1)}))) * step(crater, ${(V.lavaR + 3).toFixed(1)});
          totalEmissiveRadiance += vec3(1.0, 0.2, 0.03) * open * uLava * (diffuseColor.rgb * 9.0 + 0.03) * exp(-max(0.0, lavaD - ${V.lavaR.toFixed(1)}) / 26.0);
          totalEmissiveRadiance += vec3(1.3, 0.25, 0.03) * open * shore * (0.4 + 0.6 * n2);
        }`)
      // ---- relieve (normal map) ----
      .replace('#include <normal_fragment_maps>', `
        vec2 uvN = vTPos.xz;
        vec3 nb = unpackN(texture2D(tMeadowN, uvN * 0.20)) * gSplat.x
                + unpackN(texture2D(tForestN, uvN * 0.25)) * gSplat.y
                + unpackN(texture2D(tSandN, uvN * 0.30)) * (gSplat.z + gSplat.w);
        nb = mix(nb, unpackN(texture2D(tForestN, uvN * 0.33)), gDirt * 0.7);
        vec3 pn = vTPos * 0.11;
        vec3 nc = unpackN(texture2D(tCliffN, pn.zy)) * gBlend.x + unpackN(texture2D(tCliffN, pn.xz)) * gBlend.y + unpackN(texture2D(tCliffN, pn.xy)) * gBlend.z;
        nb = mix(nb, nc, gCliff);
        nb.xy *= 1.3 * (1.0 - gPuddle);
        nb = normalize(nb);
        vec3 wN = normalize(vTNormal);
        vec3 wT = normalize(vec3(1.0, 0.0, 0.0) - wN * wN.x);
        vec3 wB = normalize(cross(wT, wN));
        vec3 worldN = normalize(wT * nb.x + wB * nb.y + wN * nb.z);
        normal = normalize((viewMatrix * vec4(worldN, 0.0)).xyz);`)
      // oclusión del relieve: los valles y hondonadas reciben menos luz del cielo
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float tAO = texture2D(tTerrainShade, vTPos.xz / uShadeWorldT + 0.5).g;
        reflectedLight.indirectDiffuse *= mix(0.55, 1.0, tAO);
        reflectedLight.indirectSpecular *= mix(0.55, 1.0, tAO);`);
  };
  return material;
}
