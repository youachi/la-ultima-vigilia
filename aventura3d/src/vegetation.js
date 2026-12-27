// Árboles y rocas. (La hierba y las flores están en grass.js.)
//
// Las copas no son bolas: están hechas de "tarjetas" (planos) con una textura de hojas con
// transparencia, la técnica que usan los videojuegos.
//   - Sus normales apuntan hacia fuera de la copa: la luz las ilumina como un volumen frondoso.
//   - Por dentro son más oscuras (oclusión): parecen densas y con profundidad.
//   - A contraluz dejan pasar la luz del sol (translucidez), como las hojas reales.
//   - Se mecen con el viento (calculado en la GPU).
// Las rocas llevan musgo en la parte de arriba.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './sim/world-gen.js';
import { pbrMaterial } from './assets.js';
import { getTextures } from './textures.js';
import { still } from './views/asleep.js';

// Reloj y luz compartidos por todo lo que se mueve con el viento (los actualiza world.js)
export const windTime = { value: 0 };
export const foliageLight = {
  uSunView: { value: new THREE.Vector3(0, 1, 0) }, // dirección del sol vista desde la cámara
  uSunColor: { value: new THREE.Color(1, 0.95, 0.85) },
};

// Distancia de la cámara al jugador (la actualiza world.js)
export const cameraGap = { value: 6 };

// Lo que queda entre la cámara y el jugador se dibuja "agujereado" (tramado): se ve a través
const SEE_THROUGH = `
  {
    float side = length(vViewPosition.xy);
    float keepIt = max(smoothstep(0.8, 1.7, side), smoothstep(uCamGap - 1.0, uCamGap - 0.3, vViewPosition.z));
    keepIt *= smoothstep(2.0, 6.5, length(vViewPosition)); // y las ramas pegadas a la cámara, también
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (keepIt < dither) discard;
  }`;
function seeThrough(shader) {
  shader.uniforms.uCamGap = cameraGap;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uCamGap;')
    .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n${SEE_THROUGH}`);
}

// Añade viento (y translucidez) a un material de hojas.
//  amount: balanceo general   flutter: temblor rápido de las hojas   base: altura extra
function foliageMaterial(material, { amount, flutter, base = 0, name }) {
  material.onBeforeCompile = (shader) => {
    seeThrough(shader);
    shader.uniforms.uTime = windTime;
    Object.assign(shader.uniforms, foliageLight);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 wp = vec3(0.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix[3].xyz;
        #endif
        float sway = sin(uTime * 1.3 + wp.x * 0.21 + wp.z * 0.17) + 0.45 * sin(uTime * 2.9 + wp.x * 0.5 + wp.z * 0.3);
        float flick = sin(uTime * 7.5 + position.x * 6.0 + position.z * 5.0 + wp.x) * 0.3;
        float hgt = max(0.0, position.y + ${base.toFixed(2)});
        transformed.x += (sway * ${amount.toFixed(3)} + flick * ${flutter.toFixed(3)}) * hgt;
        transformed.z += (sway * ${(amount * 0.6).toFixed(3)} + flick * ${(flutter * 0.7).toFixed(3)}) * hgt;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunView, uSunColor;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float back = pow(max(dot(normalize(-vViewPosition), uSunView), 0.0), 4.0);
        totalEmissiveRadiance += diffuseColor.rgb * uSunColor * back * 0.55;`);
  };
  // cada material de hojas tiene su propio shader (con sus números de viento)
  material.customProgramCacheKey = () => `foliage-${name}`;
  return material;
}

// "Oclusión" de la copa: los vértices cerca del centro, más oscuros
function addCanopyShading(geo, center, radius, minShade = 0.45) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(center);
    const r = Math.min(1, v.length() / radius);
    const up = v.y / radius * 0.15;
    const s = Math.min(1, minShade + (1 - minShade) * r * r + up);
    colors.set([s, s, s], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Copa de árbol de hoja ancha: ~36 tarjetas repartidas dentro de una esfera de radio 1
function oakCanopyGeometry() {
  const rand = rng(5);
  const parts = [];
  for (let i = 0; i < 36; i++) {
    const g = new THREE.PlaneGeometry(1.3, 1.3);
    g.rotateX(rand() * Math.PI);
    g.rotateY(rand() * Math.PI);
    const a = rand() * Math.PI * 2;
    const r = Math.cbrt(rand()) * 0.66;
    const y = (rand() * 2 - 1) * 0.5;
    g.translate(Math.cos(a) * r, y, Math.sin(a) * r);
    parts.push(g);
  }
  const geo = mergeGeometries(parts);
  // normales "esféricas": la copa se ilumina como una bola de hojas, no como planos sueltos
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.25, pos.getZ(i)).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  addCanopyShading(geo, new THREE.Vector3(0, -0.1, 0), 1.0);
  return geo;
}

// Copa de abeto: pisos de ramas que caen y levantan la punta (altura 1, radio 1). Cada rama son dos
// tramos doblados, y los pisos no están a la misma altura ni miden lo mismo: así la silueta sale
// irregular, con huecos por los que se ve el tronco.
function pineCanopyGeometry() {
  const rand = rng(9);
  const parts = [];
  const tiers = 15;
  for (let k = 0; k < tiers; k++) {
    const t = 1 - (1 - k / (tiers - 1)) ** 1.35; // altura del piso: más juntos cuanto más arriba
    const radius = (1 - t) ** 0.85 * 1.02 + 0.04;
    const branches = 9 - Math.floor(t * 4);
    for (let j = 0; j < branches; j++) {
      const len = radius * (0.72 + rand() * 0.42);
      const g = new THREE.PlaneGeometry(0.1 + radius * 0.62, len, 1, 2);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0, -len / 2);
      const p = g.attributes.position;
      const fall = 0.3 + rand() * 0.22 - t * 0.35; // abajo cuelgan; arriba, casi rectas
      for (let i = 0; i < p.count; i++) {
        const d = -p.getZ(i) / len; // 0 en el tronco, 1 en la punta
        p.setY(i, (-fall * d + 0.16 * d * d) * len - Math.abs(p.getX(i)) * 0.22);
      }
      g.rotateY((j / branches) * Math.PI * 2 + k * 0.7 + rand() * 0.4);
      g.translate(0, 0.05 + t * 0.9 + (rand() - 0.5) * 0.05, 0);
      parts.push(g);
    }
  }
  // guía: el brote vertical del extremo (dos tarjetas cruzadas y estrechas)
  for (const r of [0, Math.PI / 2]) parts.push(new THREE.PlaneGeometry(0.1, 0.13).rotateY(r).translate(0, 0.98, 0));
  const geo = mergeGeometries(parts);
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), 0.7, pos.getZ(i)).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  // más oscuro cerca del tronco y abajo
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i)) / Math.max(0.15, 1 - pos.getY(i) * 0.88);
    const s = Math.min(1, 0.45 + 0.55 * Math.min(1, r) + pos.getY(i) * 0.15);
    colors.set([s, s, s], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// Repartimos los objetos en trozos de 160 x 160 m: así la cámara (y el mapa de sombras) solo
// dibujan los trozos que tienen delante, en vez de toda la isla de golpe.
function byChunk(items, size = 160) {
  const chunks = new Map();
  for (const it of items) {
    const k = `${Math.floor(it.x / size)},${Math.floor(it.z / size)}`;
    if (!chunks.has(k)) chunks.set(k, []);
    chunks.get(k).push(it);
  }
  return [...chunks.values()];
}

export function addTrees(scene, sets, trees) {
  const shared = treeResources(sets);
  const meshes = [];
  for (const chunk of byChunk(trees)) meshes.push(...addTreeChunk(scene, shared, chunk));
  return meshes;
}

// Geometrías y materiales compartidos por todos los trozos de bosque
function treeResources(sets) {
  const tex = getTextures();

  // tronco con raíces: más ancho abajo
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.28, 1, 12, 4).translate(0, 0.5, 0);
  const tp = trunkGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i);
    const flare = 1 + Math.max(0, 0.12 - y) * 5; // ensanche de las raíces
    tp.setXYZ(i, tp.getX(i) * flare, y, tp.getZ(i) * flare);
  }
  trunkGeo.computeVertexNormals();
  const trunkMat = pbrMaterial(sets.bark, { repeat: [1, 3], normalScale: 1.4 });
  trunkMat.onBeforeCompile = seeThrough;
  trunkMat.customProgramCacheKey = () => 'trunk';

  const leafMat = foliageMaterial(new THREE.MeshStandardMaterial({
    map: tex.leaves, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, vertexColors: true,
  }), { amount: 0.025, flutter: 0.035, base: 1, name: 'oak' });
  const needleMat = foliageMaterial(new THREE.MeshStandardMaterial({
    map: tex.needles, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true,
  }), { amount: 0.025, flutter: 0.015, name: 'pine' });
  return { trunkGeo, trunkMat, leafMat, needleMat, oakGeo: oakCanopyGeometry(), pineGeo: pineCanopyGeometry() };
}

// Un trozo de bosque: tres InstancedMesh (troncos, copas de hoja ancha, copas de pino)
function addTreeChunk(scene, R, trees) {
  const rand = rng(Math.floor(trees[0].x * 13 + trees[0].z * 7) >>> 0 || 99);
  const oaks = trees.filter((t) => t.kind === 'oak');
  const pines = trees.filter((t) => t.kind === 'pine');
  const trunks = new THREE.InstancedMesh(R.trunkGeo, R.trunkMat, trees.length);
  const oakCanopy = new THREE.InstancedMesh(R.oakGeo, R.leafMat, Math.max(1, oaks.length * 5));
  const pineCanopy = new THREE.InstancedMesh(R.pineGeo, R.needleMat, Math.max(1, pines.length));
  oakCanopy.count = oaks.length * 5;
  pineCanopy.count = pines.length;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let ti = 0, oi = 0, pi = 0;

  for (const t of trees) {
    const isOak = t.kind === 'oak';
    const trunkH = isOak ? t.height * 0.55 : t.height * 0.74; // el del pino acaba dentro de la copa
    const girth = 0.8 + t.height * 0.1;
    dummy.position.set(t.x, t.y - 0.3, t.z);
    dummy.rotation.set(0, t.rotation, 0);
    dummy.scale.set(girth, trunkH + 0.3, girth);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti++, dummy.matrix);

    if (isOak) {
      // 5 masas de hojas: una grande arriba y cuatro alrededor
      const r = t.height * 0.32;
      for (let k = 0; k < 5; k++) {
        const a = t.rotation + k * 1.6;
        const off = k === 0 ? 0 : r * (0.5 + rand() * 0.2);
        dummy.position.set(t.x + Math.cos(a) * off, t.y + trunkH + r * (k === 0 ? 0.8 : 0.15 + rand() * 0.4), t.z + Math.sin(a) * off);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(r * (k === 0 ? 1.15 : 0.75 + rand() * 0.25));
        dummy.updateMatrix();
        oakCanopy.setMatrixAt(oi, dummy.matrix);
        oakCanopy.setColorAt(oi++, color.setHSL(0.17 + rand() * 0.07, 0.25 + rand() * 0.2, 0.62 + rand() * 0.2));
      }
    } else {
      const canopyH = t.height * 0.84;
      dummy.position.set(t.x, t.y + t.height * 0.18, t.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(t.height * 0.28, canopyH, t.height * 0.28);
      dummy.updateMatrix();
      pineCanopy.setMatrixAt(pi, dummy.matrix);
      pineCanopy.setColorAt(pi++, color.setHSL(0.3 + rand() * 0.06, 0.25 + rand() * 0.15, 0.66 + rand() * 0.2));
    }
  }
  // un trozo sin robles o sin pinos no lleva esa malla: vacía también se dibuja, y al no tener colores
  // obliga a Three.js a rehacer el material en cada imagen
  const meshes = [trunks, oakCanopy, pineCanopy].filter((m) => m.count > 0);
  for (const m of meshes) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.computeBoundingSphere();
    scene.add(still(m));
  }
  return meshes;
}

// Deforma los vértices según su posición: las rocas dejan de ser formas perfectas
function jitter(geo, amount) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k1 = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    const k2 = Math.sin(x * 3.1 + y * 5.7 + z * 2.3) * 0.5;
    const k = 1 + (k1 - Math.floor(k1) - 0.5) * amount + k2 * amount * 0.6;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function addRocks(scene, sets, rocks) {
  const geo = jitter(new THREE.IcosahedronGeometry(1, 2), 0.28);
  const mat = pbrMaterial(sets.cliff, { repeat: [2, 2], normalScale: 1.6 });
  // la foto es rojiza: la pasamos casi a gris piedra y le ponemos musgo encima
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockUp;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          vRockUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vRockUp = normalize(mat3(modelMatrix) * objectNormal);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockUp;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 0.25);
        float moss = smoothstep(0.55, 0.85, vRockUp.y + (diffuseColor.r - 0.35) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.26, 0.07) * (0.7 + diffuseColor.r), moss * 0.85);`);
  };
  mat.customProgramCacheKey = () => 'rock-moss';
  const dummy = new THREE.Object3D();
  for (const chunk of byChunk(rocks)) {
    const mesh = new THREE.InstancedMesh(geo, mat, chunk.length);
    chunk.forEach((r, i) => {
      dummy.position.set(r.x, r.y + r.size * (r.size > 2 ? -0.3 : 0.05), r.z); // las grandes, medio enterradas
      dummy.rotation.set(r.rotation * 0.3, r.rotation, r.rotation * 0.2);
      dummy.scale.set(r.size * 1.15, r.size * 0.72, r.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(still(mesh));
  }
}
