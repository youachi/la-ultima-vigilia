// Carga de recursos descargados: texturas PBR de Poly Haven y personajes de Quaternius (CC0).
// Todo está en public/res/ (ver public/res/CREDITS.md).
//
// Cada textura PBR tiene 3 imágenes:
//   color.jpg  -> color de la superficie
//   normal.jpg -> relieve fino (cómo rebota la luz en grietas y bultos)
//   rough.jpg  -> rugosidad (zonas mates o brillantes)

import * as THREE from 'three';
import { loadHumans } from './humans.js';

const BASE = './res/';
export const TEXTURE_SETS = ['meadow', 'forest', 'leaves', 'cliff', 'sand', 'snow', 'dirt', 'bark', 'stone', 'plaster', 'wood', 'roof'];

export async function loadAssets(renderer, onProgress) {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => onProgress?.(loaded / total);
  const texLoader = new THREE.TextureLoader(manager);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const load = (path, srgb) => new Promise((resolve, reject) => {
    texLoader.load(BASE + path, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace; // los colores van en sRGB; normal y rugosidad no
      resolve(t);
    }, undefined, reject);
  });

  const sets = {};
  const jobs = [];
  for (const name of TEXTURE_SETS) {
    sets[name] = {};
    jobs.push(load(`textures/${name}/color.jpg`, true).then((t) => (sets[name].map = t)));
    jobs.push(load(`textures/${name}/normal.jpg`, false).then((t) => (sets[name].normalMap = t)));
    jobs.push(load(`textures/${name}/rough.jpg`, false).then((t) => (sets[name].roughnessMap = t)));
  }
  // Personajes con esqueleto y animaciones (Quaternius, CC0): ver humans.js
  await Promise.all([loadHumans(manager), ...jobs]);
  return { sets };
}

// Crea un material PBR con una textura, repetida cada "metersPerTile" metros
// (la geometría debe tener las UV en metros; ver worldBoxUVs) o "repeat" veces.
export function pbrMaterial(set, { repeat = [1, 1], color = '#ffffff', roughness = 1, normalScale = 1, ...rest } = {}) {
  const clone = (t) => {
    const c = t.clone();
    c.repeat.set(repeat[0], repeat[1]);
    c.needsUpdate = true;
    return c;
  };
  return new THREE.MeshStandardMaterial({
    map: clone(set.map),
    normalMap: clone(set.normalMap),
    roughnessMap: clone(set.roughnessMap),
    normalScale: new THREE.Vector2(normalScale, normalScale),
    color,
    roughness,
    ...rest,
  });
}

// Cambia las UV de una caja para que vayan en metros: así la textura mantiene su tamaño
// real en cualquier muro, sea largo o corto. (Orden de caras: +X, -X, +Y, -Y, +Z, -Z)
export function worldBoxUVs(geo, w, h, d, metersPerTile = 1) {
  const uv = geo.attributes.uv;
  const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let face = 0; face < 6; face++) {
    const [su, sv] = spans[face];
    for (let i = 0; i < 4; i++) {
      const k = face * 4 + i;
      uv.setXY(k, (uv.getX(k) * su) / metersPerTile, (uv.getY(k) * sv) / metersPerTile);
    }
  }
  return geo;
}
