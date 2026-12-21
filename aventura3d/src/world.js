// Construye la isla en 3D: cielo con día y noche, bruma atmosférica, terreno con texturas
// fotográficas, agua con reflejos, hierba densa, árboles, rocas, ruinas, faro, aldea e islas
// lejanas. Devuelve la física (con todos los sólidos) y lo que hay que actualizar cada fotograma.

import * as THREE from 'three';
import { WORLD } from './world-data.js';
import { terrainHeight, fbm } from './terrain.js';
import { MAP_SIZE } from './config.js';
import { generateTrees, generateRocks, buildSolids, ruinSpan } from './world-gen.js';
import { Physics } from './physics.js';
import { pbrMaterial, worldBoxUVs } from './assets.js';
import { buildTerrainGrid } from './terrain-grid.js';
import { createSky } from './sky.js';
import { createAtmosphere } from './atmosphere.js';
import { createTerrainMaterial } from './terrain-material.js';
import { createWater } from './water.js';
import { createGrass } from './grass.js';
import { addTrees, addRocks, windTime, foliageLight } from './vegetation.js';
import { addHorizon } from './horizon.js';
import { addVillage } from './village.js';

export function buildWorld(scene, renderer, assets) {
  const { sets } = assets;
  const grid = buildTerrainGrid();
  const sky = createSky(scene, renderer);
  const atmosphere = createAtmosphere(grid);
  addTerrain(scene, sets, atmosphere.shadeTex);
  const water = createWater(scene, grid);
  const grass = createGrass(scene, grid);

  const trees = generateTrees();
  const rocks = generateRocks();
  addTrees(scene, sets, trees);
  addRocks(scene, sets, rocks);
  addHorizon(scene);
  const village = addVillage(scene, sets);
  const cameraColliders = [...addRuinsAndLighthouse(scene, sets), ...village.colliders];

  const phys = new Physics(buildSolids(trees, rocks));
  const ahead = new THREE.Vector3();

  return {
    phys,
    cameraColliders,
    sky,
    sun: sky.sun,
    grass,
    atmosphere,
    // La luz del sol (o de la luna) y su zona de sombras siguen a Tavi
    follow(target, camera) {
      camera.getWorldDirection(ahead);
      sky.follow(target, ahead);
    },
    // Animaciones del entorno: cielo, agua, viento, hierba y farolas
    update(time, dt, player, camera) {
      sky.update(dt);
      atmosphere.update(sky.state);
      water.update(time);
      windTime.value = time;
      grass.update(time, player, camera, sky.state.lightDir, sky.state.lightColor);
      foliageLight.uSunView.value.copy(sky.state.lightDir).transformDirection(camera.matrixWorldInverse);
      foliageLight.uSunColor.value.copy(sky.state.lightColor).multiplyScalar(sky.state.daylight * 0.9 + 0.1);
      village.setNight(sky.state.night);
    },
  };
}

// ---------------- Terreno ----------------
// Malla de 1400 x 1400 m con un vértice cada ~2,2 m. Cada vértice lleva la altura del relieve
// y unos "pesos" que dicen cuánto hay de pradera, bosque, arena y nieve en ese punto.
function addTerrain(scene, sets, shadeTex) {
  const SIZE = MAP_SIZE;
  const SEG = 640;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const splat = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);
    const forestNoise = fbm(x / 60 + 50, z / 60 + 50);
    let forest = Math.min(1, Math.max(0, (forestNoise - 0.02) * 5));
    for (const f of WORLD.forests) {
      const d = Math.hypot(x - f.x, z - f.z);
      forest = Math.max(forest, Math.min(1, Math.max(0, (f.r - d) / 15)) * 0.9);
    }
    const sand = Math.min(1, Math.max(0, (1.6 - y) / 1.0));
    const snow = Math.min(1, Math.max(0, (y - 75 - fbm(x / 40, z / 40) * 15) / 10));
    const meadow = 1;
    splat.set([meadow * (1 - forest), forest, sand * 3, snow * 4], i * 4);
  }
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, createTerrainMaterial(sets, shadeTex));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// ---------------- Ruinas y faro ----------------
function addRuinsAndLighthouse(scene, sets) {
  const colliders = [];
  const stone = (rx, ry) => pbrMaterial(sets.stone, { repeat: [rx, ry], normalScale: 1.4 });
  const wallStone = stone(1, 1); // con UV en metros (worldBoxUVs)
  wallStone.map.repeat.set(0.4, 0.4);
  wallStone.normalMap.repeat.set(0.4, 0.4);
  wallStone.roughnessMap.repeat.set(0.4, 0.4);

  for (const p of WORLD.ruins) {
    const { y0, y1 } = ruinSpan(p);
    const h = y1 - y0;
    let mesh;
    if (p.type === 'column') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.12, h, 20), stone(1.2 * p.r * 2, h / 2.5));
    } else {
      mesh = new THREE.Mesh(worldBoxUVs(new THREE.BoxGeometry(p.w, h, p.d), p.w, h, p.d), wallStone);
    }
    mesh.position.set(p.x, y0 + h / 2, p.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    colliders.push(mesh);
  }

  // Faro: torre de piedra con franjas rojas, galería y linterna apagada
  const L = WORLD.lighthouse;
  const base = terrainHeight(L.x, L.z) - 0.5;
  const tower = new THREE.Group();
  tower.position.set(L.x, base, L.z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(L.r * 0.8, L.r, L.h + 0.5, 32), stone(6, 6));
  body.position.y = (L.h + 0.5) / 2;
  tower.add(body);
  const paint = pbrMaterial(sets.plaster, { repeat: [4, 1], color: '#b8453f', roughness: 0.9 });
  for (const hf of [0.33, 0.66]) {
    const r = L.r - L.r * 0.2 * hf;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.05, 1.5, 32, 1, true), paint);
    stripe.position.y = (L.h + 0.5) * hf;
    tower.add(stripe);
  }
  const top = L.h + 0.5;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(L.r * 1.08, L.r * 1.02, 0.3, 32), stone(6, 0.3));
  gallery.position.y = top;
  const iron = new THREE.MeshStandardMaterial({ color: '#2a2f3a', roughness: 0.45, metalness: 0.8 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), iron);
    post.position.set(Math.cos(a) * L.r * 1.02, top + 0.6, Math.sin(a) * L.r * 1.02);
    tower.add(post);
  }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(L.r * 1.02, 0.035, 6, 40), iron);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = top + 1.05;
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(L.r * 0.5, L.r * 0.5, 1.8, 16),
    new THREE.MeshPhysicalMaterial({ color: '#9fb4c8', roughness: 0.05, metalness: 0, transmission: 0.6, thickness: 0.2, transparent: true, opacity: 0.7 }),
  );
  lantern.position.y = top + 1.05;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(L.r * 0.72, 1.5, 24), iron);
  roof.position.y = top + 2.7;
  tower.add(gallery, rail, lantern, roof);
  tower.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(tower);
  colliders.push(body);
  return colliders;
}
